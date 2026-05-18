import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION,
  fetchHookPluginSnapshot,
  validateHookPluginApiResponse
} from "../../src/lib/hooksPlugins";

describe("hooks/plugins browser API client", () => {
  it("fetches and validates hook and plugin metadata", async () => {
    const snapshot = hookPluginResponse();
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })) as unknown as typeof fetch;

    await expect(fetchHookPluginSnapshot(fetchImpl, "ws://127.0.0.1:5179")).resolves.toEqual(snapshot);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/hooks-plugins", {
      headers: { accept: "application/json" }
    });
    expect(validateHookPluginApiResponse(snapshot)).toEqual({ ok: true, snapshot });
  });

  it("rejects unsupported response shapes", () => {
    const base = hookPluginResponse();
    const malformed = [
      null,
      { ...base, extra: true },
      { ...base, schemaVersion: 2 },
      { ...base, hooks: "not hooks" },
      { ...base, hooks: [{ ...base.hooks[0], extra: true }] },
      { ...base, hooks: [{ ...base.hooks[0], transport: "socket" }] },
      { ...base, hooks: [{ ...base.hooks[0], status: "running" }] },
      { ...base, hooks: [{ ...base.hooks[0], lastResult: 1 }] },
      { ...base, plugins: "not plugins" },
      { ...base, plugins: [{ ...base.plugins[0], extra: true }] },
      { ...base, plugins: [{ ...base.plugins[0], scope: "remote" }] },
      { ...base, marketplaceSources: "not marketplaces" },
      { ...base, marketplaceSources: [{ ...base.marketplaceSources[0], extra: true }] },
      { ...base, marketplaceSources: [{ ...base.marketplaceSources[0], type: "remote" }] },
      { ...base, marketplaceStates: "not states" },
      { ...base, marketplaceStates: [{ ...base.marketplaceStates[0], extra: true }] },
      { ...base, marketplaceStates: [{ ...base.marketplaceStates[0], state: "stale" }] },
      { ...base, settings: "not settings" },
      { ...base, settings: { ...base.settings, extra: true } },
      { ...base, settings: { ...base.settings, pluginsUiEnabled: "yes" } },
      { ...base, actions: { reloadHooks: "open" } },
      { ...base, warnings: [1] }
    ];

    for (const value of malformed) {
      expect(validateHookPluginApiResponse(value).ok).toBe(false);
    }
  });

  it("accepts every documented enum branch before rendering", () => {
    const base = hookPluginResponse();
    const variant = {
      ...base,
      hooks: [
        base.hooks[0],
        {
          ...base.hooks[0],
          id: "hook-http",
          transport: "http",
          command: null,
          url: "https://hooks.example/pre",
          source: "plugin",
          trusted: true,
          status: "enabled",
          lastResult: "last accepted",
          stdinEnvelope: "full hook event JSON POST body",
          pluginName: "Trusted Plugin"
        },
        {
          ...base.hooks[0],
          id: "hook-unknown",
          transport: "unknown",
          command: null,
          url: null,
          source: "config",
          enabled: false,
          status: "disabled",
          stdoutDecision: "stdout is ignored for passive hooks",
          exitCodeBehavior: "0 records success; nonzero exits fail open"
        }
      ],
      plugins: [
        base.plugins[0],
        { ...base.plugins[0], id: "user", name: "User Plugin", scope: "user", trust: "trusted" },
        { ...base.plugins[0], id: "cli", name: "CLI Plugin", scope: "cli", trust: "unknown" },
        { ...base.plugins[0], id: "installed", name: "Installed Plugin", scope: "installed" },
        { ...base.plugins[0], id: "config", name: "Config Plugin", scope: "config" },
        { ...base.plugins[0], id: "plugin", name: "Plugin Plugin", scope: "plugin" }
      ],
      marketplaceSources: [
        base.marketplaceSources[0],
        {
          name: "Git Market",
          type: "git",
          location: "https://example.invalid/plugins.git",
          sourcePath: "~/.grok/settings.json",
          autoUpdate: true
        },
        {
          name: "Unknown Market",
          type: "unknown",
          location: "",
          sourcePath: "~/.claude/settings.json",
          autoUpdate: false
        }
      ],
      marketplaceStates: [
        base.marketplaceStates[0],
        {
          id: "marketplace-offline:Git Market",
          state: "offline",
          severity: "info",
          summary: "Git Market is remote.",
          pluginName: null,
          source: "Git Market"
        },
        {
          id: "duplicate-plugin:Guard",
          state: "duplicate_plugin",
          severity: "warning",
          summary: "Guard has duplicates.",
          pluginName: "Guard",
          source: "project .grok/plugins, user .grok/plugins"
        },
        {
          id: "version-mismatch:Guard",
          state: "version_mismatch",
          severity: "warning",
          summary: "Guard has conflicting versions.",
          pluginName: "Guard",
          source: "project .grok/plugins, user .grok/plugins"
        },
        {
          id: "update-conflict:Guard",
          state: "update_conflict",
          severity: "blocked",
          summary: "Guard update is blocked.",
          pluginName: "Guard",
          source: "project .grok/plugins, user .grok/plugins"
        }
      ],
      settings: {
        pluginsUiEnabled: false,
        disabledPlugins: ["CLI Plugin"],
        extraPluginPaths: ["/opt/plugins"],
        cliPluginDirs: ["/tmp/cli-plugin"],
        configSources: ["/repo/.grok/config.toml", "~/.grok/config.toml"]
      },
      warnings: ["Hook config warning."]
    };

    expect(validateHookPluginApiResponse(variant)).toEqual({
      ok: true,
      snapshot: variant
    });
  });

  it("surfaces HTTP and schema errors", async () => {
    const failedFetch = vi.fn(async () => new Response("failed", { status: 500 })) as unknown as typeof fetch;
    await expect(fetchHookPluginSnapshot(failedFetch)).rejects.toThrow("Hooks/plugins request failed with HTTP 500.");

    const badFetch = vi.fn(async () => new Response(JSON.stringify({ schemaVersion: 99 }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchHookPluginSnapshot(badFetch)).rejects.toThrow("Hooks/plugins response schema is unsupported.");
  });
});

function hookPluginResponse() {
  return {
    schemaVersion: AGENTSCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION,
    hooks: [
      {
        id: "hook-1",
        event: "PreToolUse",
        matcher: "Bash",
        transport: "command",
        command: "bin/safe-shell.sh",
        url: null,
        timeoutSec: 5,
        source: "project",
        sourcePath: "/repo/.grok/hooks/pre.json",
        trusted: false,
        enabled: true,
        status: "enabled",
        lastResult: null,
        pluginName: null,
        redacted: false,
        failurePolicy: "fail-open-except-explicit-deny",
        stdinEnvelope: "full hook event JSON on stdin",
        stdoutDecision: "stdout JSON allow/deny decision is respected",
        exitCodeBehavior: "0 allows; 2 denies; other nonzero exits fail open",
        failOpenBehavior: "timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies",
        reloadState: "manual reload available; AgentScope reload control fails closed",
        trustState: "requires project trust"
      }
    ],
    plugins: [
      {
        id: "project:guard:Guard",
        name: "Guard",
        version: "1.0.0",
        description: "Safety hooks.",
        scope: "project",
        path: "/repo/.grok/plugins/guard",
        enabled: true,
        trust: "untrusted",
        trustRequired: true,
        skills: ["guard"],
        agents: ["reviewer"],
        hooks: ["PreToolUse"],
        mcpServers: ["guard-mcp"],
        lspServers: [],
        conflicts: [],
        source: "project .grok/plugins"
      }
    ],
    marketplaceSources: [
      {
        name: "Local",
        type: "path",
        location: "/repo/plugins",
        sourcePath: "/repo/.grok/config.toml",
        autoUpdate: null
      }
    ],
    marketplaceStates: [
      {
        id: "unsigned-or-untrusted:project:guard:Guard",
        state: "unsigned_or_untrusted",
        severity: "blocked",
        summary: "Guard has executable components and is not trusted.",
        pluginName: "Guard",
        source: "project .grok/plugins"
      }
    ],
    settings: {
      pluginsUiEnabled: true,
      disabledPlugins: [],
      extraPluginPaths: [],
      cliPluginDirs: [],
      configSources: ["/repo/.grok/config.toml"]
    },
    actions: {
      reloadHooks: "fail-closed",
      addHook: "fail-closed",
      removeHook: "fail-closed",
      enablePlugin: "fail-closed",
      disablePlugin: "fail-closed",
      trustPlugin: "fail-closed",
      untrustPlugin: "fail-closed",
      installPlugin: "fail-closed",
      updatePlugin: "fail-closed",
      uninstallPlugin: "fail-closed",
      reloadPlugins: "fail-closed"
    },
    warnings: []
  };
}
