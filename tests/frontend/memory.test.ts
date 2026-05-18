import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
  fetchMemorySnapshot,
  validateMemoryApiResponse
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
      { ...valid, settings: { ...valid.settings, configSources: [1] } },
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
      { ...valid, items: [{ ...valid.items[0], previewAvailable: true }] },
      { ...valid, items: [{ ...valid.items[0], stale: "yes" }] },
      { ...valid, items: [{ ...valid.items[0], staleReason: 1 }] },
      { ...valid, actions: { ...valid.actions, preview: "allow" } },
      { ...valid, actions: { ...valid.actions, delete: "allow" } },
      { ...valid, actions: { ...valid.actions, search: "content" } }
    ];

    for (const value of cases) {
      expect(validateMemoryApiResponse(value).ok).toBe(false);
    }
  });

  it("surfaces HTTP and validation failures while fetching memory metadata", async () => {
    await expect(
      fetchMemorySnapshot(vi.fn().mockResolvedValue(new Response("nope", { status: 500 })))
    ).rejects.toThrow("Memory request failed with HTTP 500.");

    await expect(
      fetchMemorySnapshot(vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, items: [] })))
    ).rejects.toThrow("Memory response has an unsupported shape.");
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
      configSources: ["~/.grok/config.toml"]
    },
    actions: {
      preview: "fail-closed",
      delete: "fail-closed",
      search: "metadata-only"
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
        previewAvailable: false,
        stale: false,
        staleReason: null
      }
    ]
  };
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
