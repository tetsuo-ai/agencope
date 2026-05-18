import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
  fetchMemoryPreview,
  fetchMemorySnapshot,
  validateMemoryApiResponse,
  validateMemoryPreviewApiResponse
} from "../../src/lib/memory";

describe("memory browser API", () => {
  it("validates memory snapshots and fetches from the bridge", async () => {
    const snapshot = memorySnapshot();
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(snapshot));

    await expect(fetchMemorySnapshot(fetchImpl, "ws://127.0.0.1:5179/ws")).resolves.toEqual(snapshot);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/memory", {
      headers: { accept: "application/json" }
    });
    expect(validateMemoryApiResponse(snapshot)).toEqual({ ok: true, snapshot });
  });

  it("rejects malformed memory bridge responses", () => {
    const valid = memorySnapshot();
    const cases = [
      null,
      { ...valid, extra: true },
      { ...valid, schemaVersion: 2 },
      { ...valid, enabled: "yes" },
      { ...valid, status: "starting" },
      { ...valid, root: 1 },
      { ...valid, enabledReasons: [1] },
      { ...valid, disabledReasons: [1] },
      { ...valid, warnings: [1] },
      { ...valid, settings: { ...valid.settings, extra: true } },
      { ...valid, settings: { ...valid.settings, env: "maybe" } },
      { ...valid, settings: { ...valid.settings, cli: "maybe" } },
      { ...valid, settings: { ...valid.settings, configEnabled: "yes" } },
      { ...valid, settings: { ...valid.settings, watcherEnabled: "yes" } },
      { ...valid, settings: { ...valid.settings, initialInjectionEnabled: "yes" } },
      { ...valid, settings: { ...valid.settings, searchMaxResults: -1 } },
      { ...valid, settings: { ...valid.settings, retentionDays: -1 } },
      { ...valid, settings: { ...valid.settings, configSources: [1] } },
      { ...valid, states: { ...valid.states, extra: true } },
      { ...valid, states: { ...valid.states, disabledByPolicy: "yes" } },
      { ...valid, states: { ...valid.states, disabledByPolicyReasons: [1] } },
      { ...valid, states: { ...valid.states, retention: "forever" } },
      { ...valid, states: { ...valid.states, retentionDays: -1 } },
      { ...valid, states: { ...valid.states, staleIndex: "rebuilding" } },
      { ...valid, items: "none" },
      { ...valid, items: [{ ...valid.items[0], extra: true }] },
      { ...valid, items: [{ ...valid.items[0], id: 1 }] },
      { ...valid, items: [{ ...valid.items[0], kind: "file" }] },
      { ...valid, items: [{ ...valid.items[0], scope: 1 }] },
      { ...valid, items: [{ ...valid.items[0], title: 1 }] },
      { ...valid, items: [{ ...valid.items[0], path: 1 }] },
      { ...valid, items: [{ ...valid.items[0], exists: "yes" }] },
      { ...valid, items: [{ ...valid.items[0], bytes: -1 }] },
      { ...valid, items: [{ ...valid.items[0], modifiedAt: 1 }] },
      { ...valid, items: [{ ...valid.items[0], entries: -1 }] },
      { ...valid, items: [{ ...valid.items[0], redacted: false }] },
      { ...valid, items: [{ ...valid.items[0], previewAvailable: "yes" }] },
      { ...valid, items: [{ ...valid.items[0], stale: "yes" }] },
      { ...valid, items: [{ ...valid.items[0], staleReason: 1 }] },
      { ...valid, actions: { ...valid.actions, open: "allow" } },
      { ...valid, actions: { ...valid.actions, preview: "allow" } },
      { ...valid, actions: { ...valid.actions, edit: "allow" } },
      { ...valid, actions: { ...valid.actions, delete: "allow" } },
      { ...valid, actions: { ...valid.actions, search: "content" } },
      { ...valid, actions: { ...valid.actions, clear: "allow" } },
      { ...valid, actions: { ...valid.actions, export: "contents" } },
      { ...valid, actions: { ...valid.actions, import: "allow" } },
      { ...valid, actions: { ...valid.actions, rebuildIndex: "allow" } }
    ];

    for (const value of cases) {
      expect(validateMemoryApiResponse(value).ok).toBe(false);
    }
  });

  it("validates redacted preview responses and fetches explicit memory previews", async () => {
    const preview = memoryPreview();
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(preview));

    await expect(fetchMemoryPreview("global-memory", fetchImpl, "ws://127.0.0.1:5179/ws")).resolves.toEqual(preview);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/memory/preview", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({ itemId: "global-memory" })
    });
    expect(validateMemoryPreviewApiResponse(preview)).toEqual({ ok: true, preview });

    for (const value of [
      null,
      { ...preview, extra: true },
      { ...preview, schemaVersion: 2 },
      { ...preview, itemId: 1 },
      { ...preview, title: 1 },
      { ...preview, sourcePath: 1 },
      { ...preview, content: 1 },
      { ...preview, redacted: "yes" },
      { ...preview, truncated: "no" },
      { ...preview, originalBytes: -1 },
      { ...preview, maxBytes: 0 }
    ]) {
      expect(validateMemoryPreviewApiResponse(value).ok).toBe(false);
    }
  });

  it("surfaces HTTP and validation failures while fetching memory metadata", async () => {
    await expect(
      fetchMemorySnapshot(vi.fn().mockResolvedValue(new Response("nope", { status: 500 })))
    ).rejects.toThrow("Memory request failed with HTTP 500.");

    await expect(
      fetchMemorySnapshot(vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, items: [] })))
    ).rejects.toThrow("Memory response has an unsupported shape.");
    await expect(
      fetchMemoryPreview("global-memory", vi.fn().mockResolvedValue(new Response("nope", { status: 404 })))
    ).rejects.toThrow("Memory preview request failed with HTTP 404.");
    await expect(
      fetchMemoryPreview("global-memory", vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1 })))
    ).rejects.toThrow("Memory preview response has an unsupported shape.");
  });
});

function memorySnapshot() {
  return {
    schemaVersion: AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
    enabled: true,
    status: "enabled",
    root: "~/.grok/memory",
    enabledReasons: ["GROK_MEMORY=1"],
    disabledReasons: [],
    warnings: [],
    settings: {
      env: "enabled",
      cli: "unset",
      configEnabled: true,
      watcherEnabled: true,
      initialInjectionEnabled: true,
      searchMaxResults: 6,
      retentionDays: 14,
      configSources: ["~/.grok/config.toml"]
    },
    states: {
      disabledByPolicy: false,
      disabledByPolicyReasons: [],
      retention: "configured",
      retentionDays: 14,
      staleIndex: "current"
    },
    actions: {
      open: "redacted-preview",
      preview: "redacted-preview",
      edit: "fail-closed",
      delete: "fail-closed",
      search: "metadata-only",
      clear: "fail-closed",
      export: "metadata-json",
      import: "fail-closed",
      rebuildIndex: "fail-closed"
    },
    items: [
      {
        id: "global-memory",
        kind: "global",
        scope: "global",
        title: "Global MEMORY.md",
        path: "~/.grok/memory/MEMORY.md",
        exists: true,
        bytes: 120,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        entries: null,
        redacted: true,
        previewAvailable: true,
        stale: false,
        staleReason: null
      }
    ]
  };
}

function memoryPreview() {
  return {
    schemaVersion: AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
    itemId: "global-memory",
    title: "Global MEMORY.md",
    sourcePath: "~/.grok/memory/MEMORY.md",
    content: "[redacted]",
    redacted: true,
    truncated: false,
    originalBytes: 120,
    maxBytes: 12288
  };
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
