import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_EXTENSION_API_VERSION,
  clearExtensionRegistryForTests,
  dispatchRegisteredEventHandlers,
  getExtensionApiInfo,
  getExtensionDeprecationWarnings,
  getPromptTemplates,
  getRegisteredPanels,
  getTimelineRenderers,
  negotiateExtensionCapabilities,
  registerEventHandler,
  registerPanel,
  registerPromptTemplate,
  registerTimelineRenderer,
  type TimelineRendererProps
} from "../../src/lib/extensions";

function ExamplePanel() {
  return <div>Example</div>;
}

describe("extension registry", () => {
  it("negotiates extension API capabilities fail-closed", () => {
    expect(getExtensionApiInfo()).toMatchObject({
      version: AGENTSCOPE_EXTENSION_API_VERSION,
      capabilities: expect.arrayContaining(["panels", "promptTemplates", "eventHandlers", "timelineRenderers"])
    });
    expect(negotiateExtensionCapabilities({
      id: "review-console",
      capabilities: ["panels", "timelineRenderers"]
    })).toEqual({
      ok: true,
      version: AGENTSCOPE_EXTENSION_API_VERSION,
      capabilities: ["panels", "timelineRenderers"],
      warnings: []
    });
    expect(negotiateExtensionCapabilities({ id: "default-capabilities" })).toEqual({
      ok: true,
      version: AGENTSCOPE_EXTENSION_API_VERSION,
      capabilities: ["panels", "promptTemplates", "eventHandlers", "timelineRenderers"],
      warnings: []
    });
    expect(negotiateExtensionCapabilities({
      id: "future",
      minApiVersion: AGENTSCOPE_EXTENSION_API_VERSION + 1
    })).toMatchObject({
      ok: false,
      unsupportedCapabilities: []
    });
    expect(negotiateExtensionCapabilities({
      id: "unknown",
      capabilities: ["remoteProcess"]
    })).toEqual({
      ok: false,
      error: "Extension 'unknown' requested unsupported capabilities.",
      unsupportedCapabilities: ["remoteProcess"]
    });
  });

  it("registers panels without touching ACP bridge code", () => {
    clearExtensionRegistryForTests();
    expect(registerPanel("example", "Example", ExamplePanel)).toMatchObject({ ok: true });

    expect(getRegisteredPanels()).toHaveLength(1);
    expect(getRegisteredPanels()[0]).toMatchObject({ id: "example", title: "Example" });
    expect(registerPanel("example", "Duplicate", ExamplePanel)).toEqual({
      ok: false,
      error: "Extension registration 'example' already exists.",
      conflict: { kind: "duplicate_id", id: "example" }
    });
  });

  it("registers prompt templates", () => {
    clearExtensionRegistryForTests();
    expect(registerPromptTemplate({
      id: "custom",
      label: "Custom",
      body: "Do useful work. Do not edit files.",
      readOnly: true
    })).toMatchObject({ ok: true });

    expect(getPromptTemplates().some((template) => template.id === "custom")).toBe(true);
    expect(registerPromptTemplate({
      id: "custom",
      label: "Duplicate",
      body: "No-op.",
      readOnly: true
    })).toMatchObject({ ok: false });
  });

  it("dispatches event handlers by type", () => {
    clearExtensionRegistryForTests();
    const handler = vi.fn();
    const wildcard = vi.fn();
    registerEventHandler("agent_message_chunk", handler);
    const unregisterWildcard = registerEventHandler("*", wildcard);
    dispatchRegisteredEventHandlers({
      id: "1",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "hello"
    });

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ text: "hello" }));
    expect(wildcard).toHaveBeenCalledWith(expect.objectContaining({ text: "hello" }));

    unregisterWildcard();
    dispatchRegisteredEventHandlers({
      id: "2",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "again"
    });
    expect(wildcard).toHaveBeenCalledTimes(1);
  });

  it("registers timeline renderers and reports deprecations", () => {
    clearExtensionRegistryForTests();
    function Renderer(_props: TimelineRendererProps) {
      return <div>timeline</div>;
    }

    expect(registerPanel("legacy-panel", "Legacy", ExamplePanel, {
      reason: "Panel moved",
      replacement: "modern-panel"
    })).toMatchObject({ ok: true });
    expect(registerTimelineRenderer({
      id: "messages",
      eventType: "agent_message_chunk",
      component: Renderer,
      priority: 10,
      deprecated: {
        reason: "Use the richer renderer",
        replacement: "messages-v2",
        removeAfterVersion: 2
      }
    })).toMatchObject({ ok: true });
    expect(registerTimelineRenderer({
      id: "fallback",
      eventType: "*",
      component: Renderer,
      deprecated: {
        reason: "Use a typed renderer"
      }
    })).toMatchObject({ ok: true });
    expect(registerTimelineRenderer({
      id: "aaa-fallback",
      eventType: "*",
      component: Renderer
    })).toMatchObject({ ok: true });

    expect(getTimelineRenderers("agent_message_chunk").map((renderer) => renderer.id)).toEqual([
      "messages",
      "aaa-fallback",
      "fallback"
    ]);
    expect(getTimelineRenderers().map((renderer) => renderer.id)).toEqual([
      "messages",
      "aaa-fallback",
      "fallback"
    ]);
    expect(registerTimelineRenderer({
      id: "messages",
      eventType: "*",
      component: Renderer
    })).toMatchObject({
      ok: false,
      conflict: { kind: "duplicate_id", id: "messages" }
    });
    expect(getExtensionDeprecationWarnings()).toEqual([
      "panel 'legacy-panel' is deprecated: Panel moved. Use 'modern-panel' instead.",
      "timeline renderer 'messages' is deprecated: Use the richer renderer. Use 'messages-v2' instead. Removal is planned after extension API 2.",
      "timeline renderer 'fallback' is deprecated: Use a typed renderer."
    ]);
  });
});
