import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_BROWSER_STORAGE_KEY,
  AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS,
  AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
  BROWSER_STORAGE_QUOTA_WARNING,
  BROWSER_STORAGE_UNAVAILABLE_WARNING,
  BROWSER_STORAGE_WRITE_WARNING,
  COMMAND_HISTORY_LIMIT,
  PROMPT_DRAFT_MAX_CHARS,
  PROMPT_HISTORY_LIMIT,
  RECENT_WORKSPACES_LIMIT,
  RECENT_SESSIONS_LIMIT,
  addCommandHistory,
  addPromptHistory,
  addRecentSession,
  addRecentWorkspace,
  defaultBrowserStorageState,
  deleteBrowserStorage,
  isSecretLikeText,
  loadBrowserStorage,
  normalizeBrowserStorage,
  saveBrowserStorage
} from "../../src/lib/browserStorage";
import { defaultTimelineControlsState, TIMELINE_QUERY_MAX_CHARS } from "../../src/lib/timeline";

describe("browser storage policy", () => {
  it("loads defaults when storage is missing or empty and deletes safely", () => {
    const storage = memoryStorage();

    expect(loadBrowserStorage(null)).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_UNAVAILABLE_WARNING]
    });
    expect(saveBrowserStorage(defaultBrowserStorageState(), null)).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_UNAVAILABLE_WARNING]
    });
    expect(loadBrowserStorage(storage)).toEqual({
      state: defaultBrowserStorageState(),
      warnings: []
    });

    storage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, "{}");
    deleteBrowserStorage(storage);
    expect(storage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY)).toBeNull();
    expect(() => deleteBrowserStorage(throwingStorage("removeItem"))).not.toThrow();
  });

  it("saves, loads, normalizes, and bounds safe browser state", () => {
    const storage = memoryStorage();
    const state = {
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: {
        templateId: "repo",
        text: "Summarize this repo.",
        updatedAt: "2026-05-18T00:00:00.000Z"
      },
      promptHistory: [
        {
          templateId: "repo",
          text: "Previous prompt.",
          submittedAt: "2026-05-18T00:00:01.000Z"
        },
        {
          templateId: "repo",
          text: "Previous prompt.",
          submittedAt: "2026-05-18T00:00:02.000Z"
        },
        {
          templateId: "repo",
          text: "Authorization: Bearer secret",
          submittedAt: "2026-05-18T00:00:03.000Z"
        },
        ...Array.from({ length: 24 }, (_item, index) => ({
          templateId: "repo",
          text: `Prompt ${index}`,
          submittedAt: `2026-05-18T00:00:${String(index + 4).padStart(2, "0")}.000Z`
        }))
      ],
      commandHistory: [
        {
          id: "new-session",
          label: "New session",
          shortcut: "/new",
          source: "core",
          runAt: "2026-05-18T00:00:01.000Z"
        },
        {
          id: "new-session",
          label: "New session duplicate",
          runAt: "2026-05-18T00:00:02.000Z"
        },
        {
          id: "token=secret",
          label: "Unsafe",
          runAt: "2026-05-18T00:00:03.000Z"
        },
        ...Array.from({ length: 24 }, (_item, index) => ({
          id: `command-${index}`,
          label: `Command ${index}`,
          runAt: `2026-05-18T00:00:${String(index + 4).padStart(2, "0")}.000Z`
        }))
      ],
      ui: {
        density: "compact" as const,
        selectedPanel: "events" as const,
        timeline: {
          ...defaultTimelineControlsState(),
          query: "tool",
          filters: {
            ...defaultTimelineControlsState().filters,
            thoughts: false
          },
          followStream: false,
          selectedEventId: "event-1",
          scrollAnchorId: "event-0"
        }
      },
      recentSessions: [
        "session-1",
        "session-1",
        " ",
        "sk-secret",
        "x".repeat(201),
        ...Array.from({ length: 12 }, (_item, index) => `session-${index + 2}`)
      ],
      recentWorkspaces: [
        {
          path: "/repo",
          lastSessionId: "session-1",
          updatedAt: "2026-05-18T00:00:00.000Z"
        },
        {
          path: "/repo",
          lastSessionId: "session-2",
          updatedAt: "2026-05-18T00:00:01.000Z"
        },
        {
          path: "/repo/token=secret",
          lastSessionId: "session-3",
          updatedAt: "2026-05-18T00:00:02.000Z"
        },
        ...Array.from({ length: 12 }, (_item, index) => ({
          path: `/workspace-${index}`,
          lastSessionId: `session-${index}`,
          updatedAt: `2026-05-18T00:00:${String(index + 3).padStart(2, "0")}.000Z`
        }))
      ],
      demoFixtures: true
    };

    const saved = saveBrowserStorage(state, storage);
    const loaded = loadBrowserStorage(storage);

    expect(saved.warnings).toEqual([]);
    expect(loaded.state).toEqual(saved.state);
    expect(loaded.state.promptDraft).toEqual(state.promptDraft);
    expect(loaded.state.promptHistory).toHaveLength(PROMPT_HISTORY_LIMIT);
    expect(loaded.state.promptHistory[0].text).toBe("Previous prompt.");
    expect(loaded.state.promptHistory.map((entry) => entry.text)).not.toContain("Authorization: Bearer secret");
    expect(loaded.state.commandHistory).toHaveLength(COMMAND_HISTORY_LIMIT);
    expect(loaded.state.commandHistory[0]).toMatchObject({ id: "new-session", label: "New session" });
    expect(loaded.state.commandHistory.map((entry) => entry.id)).not.toContain("token=secret");
    expect(loaded.state.ui).toEqual({
      density: "compact",
      selectedPanel: "events",
      timeline: {
        ...defaultTimelineControlsState(),
        query: "tool",
        filters: {
          ...defaultTimelineControlsState().filters,
          thoughts: false
        },
        followStream: false,
        selectedEventId: "event-1",
        scrollAnchorId: "event-0"
      }
    });
    expect(loaded.state.recentSessions).toHaveLength(RECENT_SESSIONS_LIMIT);
    expect(loaded.state.recentSessions[0]).toBe("session-1");
    expect(loaded.state.recentSessions).not.toContain("sk-secret");
    expect(loaded.state.recentWorkspaces).toHaveLength(RECENT_WORKSPACES_LIMIT);
    expect(loaded.state.recentWorkspaces[0]).toMatchObject({ path: "/repo", lastSessionId: "session-1" });
    expect(loaded.state.recentWorkspaces.map((workspace) => workspace.path)).not.toContain("/repo/token=secret");
    expect(loaded.state.demoFixtures).toBe(true);
  });

  it("rejects malformed, unsupported, oversized, and sensitive drafts", () => {
    expect(normalizeBrowserStorage({ schemaVersion: 999 })).toEqual({
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage schema is unsupported."]
    });
    expect(normalizeBrowserStorage(null)).toEqual({
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage schema is unsupported."]
    });
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: { text: "missing template" },
      ui: { density: "wide", selectedPanel: "unknown" },
      recentSessions: "bad",
      demoFixtures: false
    })).toMatchObject({
      state: {
        promptDraft: null,
        ui: { density: "comfortable", selectedPanel: "timeline" },
        recentSessions: [],
        demoFixtures: false
      },
      warnings: ["Prompt draft was ignored because it is malformed."]
    });
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: {
        templateId: "repo",
        text: "x".repeat(PROMPT_DRAFT_MAX_CHARS + 1),
        updatedAt: "now"
      }
    })).toMatchObject({
      state: { promptDraft: null },
      warnings: ["Prompt draft was not saved because it is too large."]
    });
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: {
        templateId: "repo",
        text: "Authorization: Bearer secret",
        updatedAt: "now"
      }
    })).toMatchObject({
      state: { promptDraft: null },
      warnings: ["Prompt draft was not saved because it looks sensitive."]
    });
  });

  it("migrates legacy browser state and normalizes timeline controls", () => {
    const storage = memoryStorage();
    storage.setItem(AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS[0], JSON.stringify({
      schemaVersion: 1,
      promptDraft: {
        templateId: "repo",
        text: "Legacy draft.",
        updatedAt: "2026-05-18T00:00:00.000Z"
      },
      ui: {
        density: "compact",
        selectedPanel: "memory"
      },
      recentSessions: ["legacy-session"],
      demoFixtures: true
    }));

    expect(loadBrowserStorage(storage).state).toMatchObject({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: { text: "Legacy draft." },
      ui: {
        density: "compact",
        selectedPanel: "memory",
        timeline: defaultTimelineControlsState()
      },
      recentSessions: ["legacy-session"],
      demoFixtures: true
    });
    deleteBrowserStorage(storage);
    expect(storage.getItem(AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS[0])).toBeNull();

    expect(normalizeBrowserStorage({
      schemaVersion: 1,
      ui: {
        density: "wide",
        selectedPanel: "bad"
      }
    }).state.ui).toEqual({
      density: "comfortable",
      selectedPanel: "timeline",
      timeline: defaultTimelineControlsState()
    });
    expect(normalizeBrowserStorage({ schemaVersion: 1 }).state.ui).toEqual({
      density: "comfortable",
      selectedPanel: "timeline",
      timeline: defaultTimelineControlsState()
    });
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      ui: {
        selectedPanel: "mcp"
      }
    }).state.ui.selectedPanel).toBe("mcps");
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      ui: {
        selectedPanel: "terminal-setup"
      }
    }).state.ui.selectedPanel).toBe("terminal-setup");
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      ui: {
        selectedPanel: "setup-doctor"
      }
    }).state.ui.selectedPanel).toBe("setup-doctor");

    const normalized = normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: null,
      ui: {
        timeline: {
          query: "x".repeat(TIMELINE_QUERY_MAX_CHARS + 1),
          filters: { tools: false, errors: true },
          followStream: false,
          selectedEventId: "selected",
          scrollAnchorId: "x".repeat(201)
        }
      },
      recentSessions: [],
      demoFixtures: false
    });
    expect(normalized.state.ui.timeline.query).toHaveLength(TIMELINE_QUERY_MAX_CHARS);
    expect(normalized.state.ui.timeline.filters.tools).toBe(false);
    expect(normalized.state.ui.timeline.filters.messages).toBe(true);
    expect(normalized.state.ui.timeline.followStream).toBe(false);
    expect(normalized.state.ui.timeline.selectedEventId).toBe("selected");
    expect(normalized.state.ui.timeline.scrollAnchorId).toBeNull();
  });

  it("handles read and write failures without exposing stored data", () => {
    const badJson = memoryStorage();
    badJson.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, "{");

    expect(loadBrowserStorage(badJson)).toEqual({
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage could not be read."]
    });
    expect(loadBrowserStorage(throwingStorage("getItem"))).toEqual({
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage could not be read."]
    });
    expect(saveBrowserStorage(defaultBrowserStorageState(), throwingStorage("setItem"))).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_WRITE_WARNING]
    });
    expect(saveBrowserStorage(defaultBrowserStorageState(), quotaStorage())).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_QUOTA_WARNING]
    });
  });

  it("detects secrets, fills draft timestamps, tracks recent sessions, and survives blocked global storage", () => {
    expect(isSecretLikeText("password=secret")).toBe(true);
    expect(isSecretLikeText("ordinary prompt")).toBe(false);
    expect(normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: {
        templateId: "repo",
        text: "safe"
      },
      promptHistory: [
        {
          templateId: "repo",
          text: "history",
          submittedAt: "now"
        }
      ],
      commandHistory: [
        {
          id: "copy-session",
          label: "Copy session ID",
          runAt: "now"
        }
      ],
      ui: undefined,
      recentSessions: undefined,
      recentWorkspaces: ["/repo"],
      demoFixtures: undefined
    })).toMatchObject({
      state: {
        promptDraft: {
          templateId: "repo",
          text: "safe",
          updatedAt: "1970-01-01T00:00:00.000Z"
        },
        promptHistory: [{
          templateId: "repo",
          text: "history",
          submittedAt: "now"
        }],
        commandHistory: [{
          id: "copy-session",
          label: "Copy session ID",
          runAt: "now"
        }],
        recentWorkspaces: [{
          path: "/repo",
          lastSessionId: null,
          updatedAt: "1970-01-01T00:00:00.000Z"
        }]
      }
    });

    expect(addRecentSession(defaultBrowserStorageState(), "session-1").recentSessions).toEqual(["session-1"]);
    expect(addPromptHistory(defaultBrowserStorageState(), {
      templateId: "repo",
      text: "Inspect safely."
    }).promptHistory[0]).toMatchObject({
      templateId: "repo",
      text: "Inspect safely."
    });
    expect(addPromptHistory(defaultBrowserStorageState(), {
      templateId: "repo",
      text: "password=secret"
    }).promptHistory).toEqual([]);
    expect(addCommandHistory(defaultBrowserStorageState(), {
      id: "refresh-doctor",
      label: "Refresh setup doctor"
    }).commandHistory[0]).toMatchObject({
      id: "refresh-doctor",
      label: "Refresh setup doctor"
    });
    expect(addRecentWorkspace(defaultBrowserStorageState(), "/repo", "session-1").recentWorkspaces[0]).toMatchObject({
      path: "/repo",
      lastSessionId: "session-1"
    });

    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { getItem: "not-a-function" }
    });
    expect(loadBrowserStorage()).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_UNAVAILABLE_WARNING]
    });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new Error("blocked");
      }
    });
    expect(loadBrowserStorage()).toEqual({
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_UNAVAILABLE_WARNING]
    });
    if (descriptor) {
      Object.defineProperty(globalThis, "localStorage", descriptor);
    }
  });
});

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => values.set(key, value)),
    removeItem: vi.fn((key: string) => values.delete(key))
  };
}

function quotaStorage() {
  return {
    getItem: vi.fn(() => null),
    setItem: vi.fn(() => {
      throw Object.assign(new Error("quota"), { name: "QuotaExceededError", code: 22 });
    }),
    removeItem: vi.fn()
  };
}

function throwingStorage(method: "getItem" | "setItem" | "removeItem") {
  return {
    getItem: vi.fn(() => {
      if (method === "getItem") {
        throw new Error("get failed");
      }
      return null;
    }),
    setItem: vi.fn(() => {
      if (method === "setItem") {
        throw new Error("set failed");
      }
    }),
    removeItem: vi.fn(() => {
      if (method === "removeItem") {
        throw new Error("remove failed");
      }
    })
  };
}
