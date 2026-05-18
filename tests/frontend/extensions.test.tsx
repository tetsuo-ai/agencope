import { describe, expect, it, vi } from "vitest";
import {
  clearExtensionRegistryForTests,
  dispatchRegisteredEventHandlers,
  getPromptTemplates,
  getRegisteredPanels,
  registerEventHandler,
  registerPanel,
  registerPromptTemplate
} from "../../src/lib/extensions";

function ExamplePanel() {
  return <div>Example</div>;
}

describe("extension registry", () => {
  it("registers panels without touching ACP bridge code", () => {
    clearExtensionRegistryForTests();
    registerPanel("example", "Example", ExamplePanel);

    expect(getRegisteredPanels()).toHaveLength(1);
    expect(getRegisteredPanels()[0]).toMatchObject({ id: "example", title: "Example" });
  });

  it("registers prompt templates", () => {
    clearExtensionRegistryForTests();
    registerPromptTemplate({
      id: "custom",
      label: "Custom",
      body: "Do useful work. Do not edit files.",
      readOnly: true
    });

    expect(getPromptTemplates().some((template) => template.id === "custom")).toBe(true);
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
});
