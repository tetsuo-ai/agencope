import { describe, expect, it } from "vitest";
import type { ConfigOverviewSnapshot } from "../../server/configOverview";
import {
  appReducer,
  grokCompactModeEnabled,
  grokLightThemeEnabled,
  isMemoryRuntimeEvent,
  permissionRulesFromConfig
} from "../../src/lib/appState";
import { initialDashboardState } from "../../src/lib/dashboardState";

describe("app state helpers", () => {
  it("reduces server snapshots, events, and clear-run actions", () => {
    const state = appReducer(initialDashboardState, {
      type: "state",
      state: {
        ...initialDashboardState.server,
        connection: "connected",
        errors: ["server error"]
      }
    });

    const withEvent = appReducer(state, {
      type: "event",
      event: {
        id: "error-1",
        type: "error",
        timestamp: "2026-05-21T00:00:00.000Z",
        message: "runtime error",
        recoverable: true
      }
    });

    expect(withEvent.server.connection).toBe("connected");
    expect(withEvent.errors).toHaveLength(1);

    expect(appReducer(withEvent, { type: "clearRun" })).toMatchObject({
      server: withEvent.server,
      events: [],
      errors: []
    });
  });

  it("derives cockpit theme, density, and permission rule summaries from config metadata", () => {
    const snapshot = configSnapshot({
      effectiveSettings: [
        setting("ui.compact", true, "project", []),
        setting("tools.allow", "Read(**)", "AGENTS.md", ["Read(**)"]),
        setting("tools.deny", "Bash", "AGENTS.md", ["Bash"])
      ],
      themes: [{
        id: "grokday",
        label: "Grok Day",
        builtIn: true,
        active: true,
        source: "built-in",
        compact: false,
        density: "comfortable",
        syntaxStyle: "day",
        redacted: true
      }],
      browser: { ...baseSnapshot.browser, density: "comfortable", theme: "dark" }
    });

    expect(grokCompactModeEnabled(snapshot)).toBe(true);
    expect(grokLightThemeEnabled(snapshot)).toBe(true);
    expect(permissionRulesFromConfig(snapshot)).toEqual({
      allow: ["Read(**)"],
      deny: ["Bash"],
      source: "AGENTS.md"
    });
  });

  it("recognizes memory runtime events", () => {
    expect(isMemoryRuntimeEvent({
      id: "memory",
      type: "memory_runtime",
      timestamp: "2026-05-21T00:00:00.000Z",
      kind: "status",
      status: "enabled",
      summary: "Memory enabled."
    })).toBe(true);
    expect(isMemoryRuntimeEvent({
      id: "message",
      type: "agent_message_chunk",
      timestamp: "2026-05-21T00:00:00.000Z",
      text: "hello"
    })).toBe(false);
  });
});

const baseSnapshot: ConfigOverviewSnapshot = {
  schemaVersion: 1,
  sources: [],
  effectiveSettings: [],
  auth: {
    methods: [],
    freshness: {
      authFilePath: null,
      exists: false,
      modifiedAt: null,
      ageDays: null,
      reauthNeeded: false,
      tokenContentsRead: false,
      sourcePrecedence: []
    },
    providerMetadata: {},
    failureStates: []
  },
  models: [],
  projectRules: [],
  projectFeatures: [],
  themes: [],
  notifications: [],
  terminal: [],
  browser: {
    density: "comfortable",
    theme: "dark",
    reducedMotion: "no-preference",
    rawDebugVisible: false,
    defaultPanelLayout: "cockpit",
    localStateReset: "available",
    source: "browser",
    redacted: true
  },
  actions: {
    switchModel: "fail-closed",
    switchTheme: "fail-closed",
    resetLocalState: "local-api"
  },
  warnings: []
};

function configSnapshot(overrides: Partial<ConfigOverviewSnapshot>): ConfigOverviewSnapshot {
  return {
    ...baseSnapshot,
    ...overrides
  };
}

function setting(
  id: string,
  value: string | number | boolean | null,
  source: string,
  details: string[]
) {
  return {
    id,
    label: id,
    category: "ui" as const,
    value,
    source,
    precedence: 1,
    redacted: true as const,
    details
  };
}
