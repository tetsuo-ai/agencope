import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION,
  fetchConfigOverviewSnapshot,
  validateConfigOverviewApiResponse
} from "../../src/lib/configOverview";

describe("config overview browser API client", () => {
  it("fetches and validates configuration metadata", async () => {
    const snapshot = configOverviewResponse();
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })) as unknown as typeof fetch;

    await expect(fetchConfigOverviewSnapshot(fetchImpl, "ws://127.0.0.1:5179")).resolves.toEqual(snapshot);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/config-overview", {
      headers: { accept: "application/json" }
    });
    expect(validateConfigOverviewApiResponse(snapshot)).toEqual({ ok: true, snapshot });
  });

  it("rejects malformed response shapes before rendering", () => {
    const base = configOverviewResponse();
    const malformed = [
      null,
      { ...base, extra: true },
      { ...base, schemaVersion: 2 },
      { ...base, sources: "bad" },
      { ...base, sources: [{ ...base.sources[0], extra: true }] },
      { ...base, sources: [{ ...base.sources[0], kind: "cloud" }] },
      { ...base, sources: [{ ...base.sources[0], status: "ready" }] },
      { ...base, sources: [{ ...base.sources[0], path: 1 }] },
      { ...base, effectiveSettings: "bad" },
      { ...base, effectiveSettings: [{ ...base.effectiveSettings[0], category: "other" }] },
      { ...base, effectiveSettings: [{ ...base.effectiveSettings[0], value: {} }] },
      { ...base, effectiveSettings: [{ ...base.effectiveSettings[0], details: [1] }] },
      { ...base, auth: "bad" },
      { ...base, auth: { ...base.auth, extra: true } },
      { ...base, auth: { ...base.auth, methods: [{ ...base.auth.methods[0], status: "expired" }] } },
      { ...base, auth: { ...base.auth, methods: [{ ...base.auth.methods[0], details: [1] }] } },
      { ...base, auth: { ...base.auth, freshness: { ...base.auth.freshness, tokenContentsRead: true } } },
      { ...base, auth: { ...base.auth, freshness: { ...base.auth.freshness, ageDays: "old" } } },
      { ...base, auth: { ...base.auth, providerMetadata: { nested: {} } } },
      { ...base, auth: { ...base.auth, failureStates: [1] } },
      { ...base, models: [{ ...base.models[0], switchAction: "open" }] },
      { ...base, models: [{ ...base.models[0], contextWindow: "big" }] },
      { ...base, models: [{ ...base.models[0], details: { nested: {} } }] },
      { ...base, projectRules: [{ ...base.projectRules[0], scope: "cloud" }] },
      { ...base, projectRules: [{ ...base.projectRules[0], bytes: "many" }] },
      { ...base, projectFeatures: [{ ...base.projectFeatures[0], details: [1] }] },
      { ...base, themes: [{ ...base.themes[0], compact: "yes" }] },
      { ...base, notifications: [{ ...base.notifications[0], enabled: "yes" }] },
      { ...base, terminal: [{ ...base.terminal[0], status: "ready" }] },
      { ...base, browser: { ...base.browser, localStateReset: "remote" } },
      { ...base, actions: { ...base.actions, switchModel: "open" } },
      { ...base, warnings: [1] }
    ];

    for (const value of malformed) {
      expect(validateConfigOverviewApiResponse(value).ok).toBe(false);
    }
  });

  it("accepts every documented enum branch", () => {
    const base = configOverviewResponse();
    const variant = {
      ...base,
      sources: [
        base.sources[0],
        { ...base.sources[0], id: "cli", kind: "cli", status: "missing", path: null },
        { ...base.sources[0], id: "env", kind: "env", status: "invalid" },
        { ...base.sources[0], id: "user", kind: "user-config", status: "unavailable" },
        { ...base.sources[0], id: "project", kind: "project-config" },
        { ...base.sources[0], id: "remote", kind: "remote" },
        { ...base.sources[0], id: "runtime", kind: "runtime" }
      ],
      effectiveSettings: [
        ...[
          "model",
          "ui",
          "features",
          "session",
          "tools",
          "mcp",
          "memory",
          "subagents",
          "skills",
          "plugins",
          "notifications",
          "telemetry",
          "enterprise"
        ].map((category, index) => ({
          ...base.effectiveSettings[0],
          id: `setting-${category}`,
          category,
          value: index % 4 === 0 ? null : index % 4 === 1 ? true : index % 4 === 2 ? index : category
        }))
      ],
      auth: {
        ...base.auth,
        methods: [
          "active",
          "configured",
          "available",
          "missing",
          "stale",
          "unsupported"
        ].map((status) => ({ ...base.auth.methods[0], id: status, status })),
        freshness: {
          ...base.auth.freshness,
          authFilePath: null,
          modifiedAt: null,
          ageDays: null
        }
      },
      projectRules: [
        base.projectRules[0],
        { ...base.projectRules[0], id: "repo", scope: "repo", bytes: null, tokenEstimate: null },
        { ...base.projectRules[0], id: "workspace", scope: "workspace" },
        { ...base.projectRules[0], id: "nested", scope: "nested" }
      ],
      themes: [
        base.themes[0],
        { ...base.themes[0], id: "custom", compact: null, builtIn: false }
      ],
      notifications: [
        base.notifications[0],
        { ...base.notifications[0], id: "off", enabled: false },
        { ...base.notifications[0], id: "unknown", enabled: null }
      ],
      terminal: [
        base.terminal[0],
        { ...base.terminal[0], id: "unavailable", status: "unavailable" },
        { ...base.terminal[0], id: "unknown", status: "unknown" }
      ],
      browser: {
        ...base.browser,
        localStateReset: "disabled"
      },
      actions: {
        ...base.actions,
        resetLocalState: "fail-closed"
      }
    };

    expect(validateConfigOverviewApiResponse(variant)).toEqual({ ok: true, snapshot: variant });
  });

  it("surfaces HTTP and schema errors", async () => {
    const failedFetch = vi.fn(async () => new Response("failed", { status: 500 })) as unknown as typeof fetch;
    await expect(fetchConfigOverviewSnapshot(failedFetch)).rejects.toThrow("Config overview request failed with HTTP 500.");

    const badFetch = vi.fn(async () => new Response(JSON.stringify({
      ...configOverviewResponse(),
      schemaVersion: 99
    }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchConfigOverviewSnapshot(badFetch)).rejects.toThrow("Config overview response schema is unsupported.");
  });
});

function configOverviewResponse() {
  return {
    schemaVersion: AGENTSCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION,
    sources: [
      {
        id: "defaults",
        label: "Defaults",
        kind: "default",
        path: null,
        status: "active",
        precedence: 0,
        redacted: true,
        message: "Built-in defaults"
      }
    ],
    effectiveSettings: [
      {
        id: "model.active",
        label: "Active model",
        category: "model",
        value: "grok-build",
        source: "default",
        precedence: 0,
        redacted: true,
        details: ["CLI, env, config, default"]
      }
    ],
    auth: {
      methods: [
        {
          id: "browser",
          label: "Browser login",
          status: "active",
          source: "~/.grok/auth.json",
          redacted: true,
          details: ["Credential file contents were not read."]
        }
      ],
      freshness: {
        authFilePath: "~/.grok/auth.json",
        exists: true,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        ageDays: 1,
        reauthNeeded: false,
        tokenContentsRead: false,
        sourcePrecedence: ["API key", "Browser login"]
      },
      providerMetadata: {
        providerLabel: "Acme",
        tokenTtlSeconds: 3600,
        hotReload: true,
        empty: null
      },
      failureStates: []
    },
    models: [
      {
        id: "grok-build",
        label: "Grok Build",
        provider: "xAI",
        model: "grok-build",
        builtIn: true,
        active: true,
        source: "built-in",
        contextWindow: 256000,
        redacted: true,
        supportsSwitch: false,
        switchAction: "fail-closed",
        details: {
          baseUrl: null
        }
      }
    ],
    projectRules: [
      {
        id: "rule:global:~/.grok/AGENTS.md",
        filename: "AGENTS.md",
        path: "~/.grok/AGENTS.md",
        scope: "global",
        precedence: 10,
        exists: true,
        ignored: false,
        bytes: 120,
        tokenEstimate: 30,
        truncated: false,
        maxChars: 10000,
        redacted: true
      }
    ],
    projectFeatures: [
      {
        id: "config",
        label: "Grok config",
        path: "/repo/.grok/config.toml",
        exists: true,
        source: "project .grok",
        redacted: true,
        details: ["120 bytes"]
      }
    ],
    themes: [
      {
        id: "groknight",
        label: "GrokNight",
        builtIn: true,
        active: true,
        source: "built-in",
        compact: false,
        density: "normal",
        syntaxStyle: "grok-night.tmTheme",
        redacted: true
      }
    ],
    notifications: [
      {
        id: "terminal-notifications",
        label: "Terminal notifications",
        enabled: true,
        source: "config.toml",
        events: ["turn_complete"],
        redacted: true
      }
    ],
    terminal: [
      {
        id: "truecolor",
        label: "Truecolor",
        status: "supported",
        source: "COLORTERM",
        details: ["truecolor"]
      }
    ],
    browser: {
      density: "normal",
      theme: "groknight",
      reducedMotion: "browser-managed",
      rawDebugVisible: false,
      defaultPanelLayout: "cockpit",
      localStateReset: "available",
      source: "AgentScope browser defaults",
      redacted: true
    },
    actions: {
      switchModel: "fail-closed",
      switchTheme: "fail-closed",
      resetLocalState: "local-api"
    },
    warnings: ["Config warning"]
  };
}
