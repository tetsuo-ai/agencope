import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import { inspectHooksPlugins, parseHookPluginToml } from "../../server/hooksPlugins";

describe("hook and plugin metadata inspection", () => {
  it("parses plugin config TOML without exposing credentials", () => {
    expect(parseHookPluginToml(`
      [plugins]
      paths = ["~/plugins/team"]
      disabled = ["noisy"]

      [[marketplace.sources]]
      name = "Team"
      git = "https://user:secret@example.com/plugins.git"
      auto_update = true

      [[marketplace.sources]]
      name = "Local"
      path = "/repo/plugins"
    `, "~/.grok/config.toml")).toEqual({
      paths: ["~/plugins/team"],
      disabled: ["noisy"],
      marketplaceSources: [
        {
          name: "Team",
          type: "git",
          location: "https://redacted:redacted@example.com/plugins.git",
          sourcePath: "~/.grok/config.toml",
          autoUpdate: true
        },
        {
          name: "Local",
          type: "path",
          location: "/repo/plugins",
          sourcePath: "~/.grok/config.toml",
          autoUpdate: null
        }
      ],
      configSources: ["~/.grok/config.toml"]
    });
  });

  it("discovers project hooks, plugins, installed plugins, CLI paths, and marketplace metadata", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-hooks-plugins-"));
    const home = join(root, "home");
    const workspace = join(root, "repo", "app");
    const projectPlugin = join(workspace, ".grok", "plugins", "guard");
    const cliPlugin = join(root, "cli-plugin");
    const installedPlugin = join(home, ".grok", "installed-plugins", "dad-c158600c");
    const extraPlugin = join(home, "plugins", "team", "team-plugin");
    const duplicateGuardPlugin = join(home, "plugins", "team", "guard-copy");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "hooks"), { recursive: true });
    mkdirSync(join(projectPlugin, ".claude-plugin"), { recursive: true });
    mkdirSync(join(projectPlugin, "hooks"), { recursive: true });
    mkdirSync(join(projectPlugin, "skills", "safe-review"), { recursive: true });
    mkdirSync(join(projectPlugin, "agents"), { recursive: true });
    mkdirSync(join(cliPlugin, "hooks"), { recursive: true });
    mkdirSync(join(installedPlugin, ".claude-plugin"), { recursive: true });
    mkdirSync(join(extraPlugin, ".claude-plugin"), { recursive: true });
    mkdirSync(join(duplicateGuardPlugin, ".claude-plugin"), { recursive: true });
    mkdirSync(join(home, ".grok", "hooks"), { recursive: true });
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(home, ".claude"), { recursive: true });

    writeFileSync(join(home, ".grok", "config.toml"), `
      [plugins]
      paths = ["~/plugins/team"]
      disabled = ["team-plugin"]
      [[marketplace.sources]]
      name = "Local Dev"
      path = "~/plugins/team"
    `);
    writeFileSync(join(home, ".grok", "pager.toml"), "disable_plugins = true\n");
    writeFileSync(join(home, ".grok", "settings.json"), JSON.stringify({
      extraKnownMarketplaces: {
        remote: {
          source: { source: "git", url: "https://user:secret@example.com/remote.git" },
          autoUpdate: false
        }
      }
    }));
    writeFileSync(join(home, ".grok", "hooks", "session-start.json"), JSON.stringify({
      hooks: {
        SessionStart: [
          { hooks: [{ type: "http", url: "https://user:secret@example.com/hook", timeout: 8 }] }
        ]
      }
    }));
    writeFileSync(join(home, ".claude", "settings.json"), JSON.stringify({
      hooks: {
        Stop: [
          { hooks: [{ type: "command", command: "echo done" }] }
        ]
      }
    }));
    writeFileSync(join(workspace, ".grok", "hooks", "pre-tool.json"), JSON.stringify({
      hooks: {
        PreToolUse: [
          {
            matcher: "Bash",
            hooks: [{ type: "command", command: "bin/safe-shell.sh token=sk-secret", timeout: 5 }]
          }
        ]
      }
    }));
    writeFileSync(join(projectPlugin, ".claude-plugin", "plugin.json"), JSON.stringify({
      name: "guard",
      version: "1.0.0",
      description: "Project guard"
    }));
    writeFileSync(join(projectPlugin, "hooks", "hooks.json"), JSON.stringify({
      hooks: { PostToolUse: [{ hooks: [{ type: "command", command: "bin/log.sh", enabled: false }] }] }
    }));
    writeFileSync(join(projectPlugin, "skills", "safe-review", "SKILL.md"), "safe");
    writeFileSync(join(projectPlugin, "agents", "reviewer.md"), "reviewer");
    writeFileSync(join(projectPlugin, ".mcp.json"), JSON.stringify({ mcpServers: { guard_mcp: {} } }));
    writeFileSync(join(cliPlugin, "plugin.json"), JSON.stringify({ name: "cli-plugin" }));
    writeFileSync(join(cliPlugin, "hooks", "hooks.json"), JSON.stringify({ hooks: { Notification: [{ hooks: [{ type: "command", command: "notify" }] }] } }));
    writeFileSync(join(installedPlugin, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "dad", version: "0.1.0" }));
    writeFileSync(join(home, ".grok", "installed-plugins", "registry.json"), JSON.stringify({ version: 1 }));
    writeFileSync(join(extraPlugin, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "team-plugin" }));
    writeFileSync(join(duplicateGuardPlugin, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "guard", version: "2.0.0" }));

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: `agent stdio --plugin-dir ${cliPlugin}`
        },
        workspace
      );
      const snapshot = inspectHooksPlugins(config, { HOME: home });

      expect(snapshot).toMatchObject({
        schemaVersion: 1,
        settings: {
          pluginsUiEnabled: false,
          disabledPlugins: ["team-plugin"],
          extraPluginPaths: ["~/plugins/team"],
          cliPluginDirs: [cliPlugin]
        },
        actions: {
          reloadHooks: "fail-closed",
          uninstallPlugin: "fail-closed"
        }
      });
      expect(snapshot.marketplaceSources).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: "Local Dev", type: "path", location: "~/plugins/team" }),
        expect.objectContaining({ name: "remote", type: "git", location: "https://redacted:redacted@example.com/remote.git" })
      ]));
      expect(snapshot.marketplaceStates).toEqual(expect.arrayContaining([
        expect.objectContaining({ state: "offline", source: "remote" }),
        expect.objectContaining({ state: "unsigned_or_untrusted", pluginName: "guard", severity: "blocked" }),
        expect.objectContaining({ state: "duplicate_plugin", pluginName: "guard" }),
        expect.objectContaining({ state: "version_mismatch", pluginName: "guard" }),
        expect.objectContaining({ state: "update_conflict", pluginName: "guard", severity: "blocked" })
      ]));
      expect(snapshot.plugins).toEqual(expect.arrayContaining([
        expect.objectContaining({
          name: "guard",
          scope: "project",
          trust: "untrusted",
          trustRequired: true,
          skills: ["safe-review"],
          agents: ["reviewer"],
          hooks: ["PostToolUse"],
          mcpServers: ["guard_mcp"]
        }),
        expect.objectContaining({ name: "cli-plugin", scope: "cli" }),
        expect.objectContaining({ name: "dad", scope: "installed" }),
        expect.objectContaining({ name: "team-plugin", enabled: false })
      ]));
      expect(snapshot.hooks).toEqual(expect.arrayContaining([
        expect.objectContaining({
          event: "PreToolUse",
          matcher: "Bash",
          trusted: false,
          command: "bin/safe-shell.sh [redacted]",
          redacted: true,
          status: "enabled",
          lastResult: null,
          stdinEnvelope: "full hook event JSON on stdin",
          stdoutDecision: "stdout JSON allow/deny decision is respected",
          exitCodeBehavior: "0 allows; 2 denies; other nonzero exits fail open",
          failOpenBehavior: "timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies",
          reloadState: "manual reload available; AgentScope reload control fails closed",
          trustState: "requires project trust"
        }),
        expect.objectContaining({
          event: "SessionStart",
          transport: "http",
          url: "https://redacted:redacted@example.com/hook",
          stdinEnvelope: "full hook event JSON POST body",
          stdoutDecision: "stdout is ignored for passive hooks",
          exitCodeBehavior: "0 records success; nonzero exits fail open"
        }),
        expect.objectContaining({
          event: "Stop",
          source: "user"
        }),
        expect.objectContaining({
          event: "Notification",
          pluginName: "cli-plugin",
          status: "enabled"
        }),
        expect.objectContaining({
          event: "PostToolUse",
          pluginName: "guard",
          enabled: false,
          status: "disabled",
          lastResult: null
        })
      ]));
      expect(JSON.stringify(snapshot)).not.toContain("secret");
      expect(JSON.stringify(snapshot)).not.toContain("sk-secret");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("surfaces malformed metadata and missing home safely", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-hooks-plugins-bad-"));
    const workspace = join(root, "repo");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "hooks"), { recursive: true });
    writeFileSync(join(workspace, ".grok", "hooks", "bad.json"), "{");

    try {
      const config = loadConfig(
        {
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio --plugin-dir /missing"
        },
        workspace
      );
      const snapshot = inspectHooksPlugins(config, {});
      expect(snapshot.plugins).toEqual([]);
      expect(snapshot.hooks).toEqual([]);
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not parse JSON metadata")
      ]));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("covers fallback branches for malformed config, hooks, and plugin containers", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-hooks-plugins-fallback-"));
    const home = join(root, "home");
    const repo = join(root, "repo");
    const workspace = join(repo, "packages", "app");
    const pluginContainer = join(root, "plugin-container");
    const plugin = join(pluginContainer, "metadata-only");
    const componentFallbackPlugin = join(pluginContainer, "component-fallback");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "hooks"), { recursive: true });
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(plugin, "skills", "missing-skill-file"), { recursive: true });
    mkdirSync(join(plugin, "hooks"), { recursive: true });
    mkdirSync(componentFallbackPlugin, { recursive: true });
    writeFileSync(join(plugin, ".mcp.json"), JSON.stringify({ mcpServers: [{ name: "array-mcp" }, null, {}] }));
    writeFileSync(join(plugin, ".lsp.json"), JSON.stringify({ lspServers: [{ name: "array-lsp" }] }));
    writeFileSync(join(componentFallbackPlugin, "plugin.json"), JSON.stringify({ name: "component-fallback" }));
    writeFileSync(join(componentFallbackPlugin, ".mcp.json"), JSON.stringify({ mcpServers: "bad" }));
    symlinkSync(join(root, "missing-plugin"), join(pluginContainer, "broken-link"));

    writeFileSync(join(home, ".grok", "config.toml"), `
      [plugins] # comment outside quotes
      paths = ['${pluginContainer}']
      disabled = []

      [[marketplace.sources]]
      auto_update = false
    `);
    writeFileSync(join(home, ".grok", "pager.toml"), "disable_plugins = false\n");
    writeFileSync(join(home, ".grok", "settings.json"), JSON.stringify({
      extraKnownMarketplaces: {
        empty: { source: { source: "custom" } },
        plain: {}
      }
    }));
    writeFileSync(join(workspace, ".grok", "hooks", "array-hook.json"), JSON.stringify([]));
    writeFileSync(join(workspace, ".grok", "hooks", "missing-hooks.json"), JSON.stringify({}));
    writeFileSync(join(workspace, ".grok", "hooks", "bad-event.json"), JSON.stringify({
      hooks: { PreToolUse: {} }
    }));
    writeFileSync(join(workspace, ".grok", "hooks", "odd-entry.json"), JSON.stringify({
      hooks: {
        Notification: [
          { hooks: [null, { type: "custom", enabled: false }] }
        ],
        Stop: [
          null,
          { matcher: 3 }
        ]
      }
    }));

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      const snapshot = inspectHooksPlugins(config, { HOME: home });

      expect(snapshot.settings.pluginsUiEnabled).toBe(true);
      expect(snapshot.marketplaceSources).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: "unnamed", type: "unknown", location: "", autoUpdate: false }),
        expect.objectContaining({ name: "empty", type: "unknown", location: "", autoUpdate: null }),
        expect.objectContaining({ name: "plain", type: "unknown", location: "", autoUpdate: null })
      ]));
      expect(snapshot.plugins).toEqual(expect.arrayContaining([
        expect.objectContaining({
          name: "metadata-only",
          version: null,
          description: null,
          scope: "config",
          trustRequired: true,
          skills: [],
          mcpServers: ["array-mcp"],
          lspServers: ["array-lsp"]
        }),
        expect.objectContaining({
          name: "component-fallback",
          mcpServers: []
        })
      ]));
      expect(snapshot.hooks).toEqual(expect.arrayContaining([
        expect.objectContaining({
          event: "Notification",
          transport: "unknown",
          command: null,
          url: null,
          timeoutSec: null,
          enabled: false
        })
      ]));
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not inspect path"),
        expect.stringContaining("Hook file has no hooks object"),
        expect.stringContaining("Hook event PreToolUse is not a list")
      ]));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }

    const noGitRoot = mkdtempSync(join(tmpdir(), "agentscope-hooks-plugins-no-git-"));
    const noGitHome = join(noGitRoot, "home");
    const noGitWorkspace = join(noGitRoot, "workspace", "child");
    mkdirSync(join(noGitHome, ".grok", "config.toml"), { recursive: true });
    mkdirSync(join(noGitHome, ".grok", "hooks"), { recursive: true });
    mkdirSync(join(noGitHome, ".grok", "pager.toml"), { recursive: true });
    mkdirSync(join(noGitWorkspace, ".grok"), { recursive: true });
    writeFileSync(join(noGitHome, ".grok", "hooks", "env-home.json"), JSON.stringify({
      hooks: { Notification: [{ hooks: [{ type: "command", command: "notify" }] }] }
    }));
    writeFileSync(join(noGitWorkspace, ".grok", "hooks"), "not a directory");
    writeFileSync(join(noGitHome, ".grok", "plugins"), "not a directory");
    const originalHome = process.env.HOME;
    const originalUserProfile = process.env.USERPROFILE;

    try {
      const config = loadConfig(
        {
          HOME: noGitHome,
          AGENTSCOPE_WORKSPACE: noGitWorkspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        noGitWorkspace
      );
      delete process.env.HOME;
      process.env.USERPROFILE = noGitHome;
      const snapshot = inspectHooksPlugins(config, { HOME: noGitHome });
      expect(snapshot.plugins).toEqual([]);
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not read"),
        expect.stringContaining("Plugin path is not a directory"),
        expect.stringContaining("Could not list directory")
      ]));
      delete process.env.USERPROFILE;
      expect(inspectHooksPlugins(config, { HOME: noGitHome }).plugins).toEqual([]);
    } finally {
      if (originalHome === undefined) {
        delete process.env.HOME;
      } else {
        process.env.HOME = originalHome;
      }
      if (originalUserProfile === undefined) {
        delete process.env.USERPROFILE;
      } else {
        process.env.USERPROFILE = originalUserProfile;
      }
      rmSync(noGitRoot, { recursive: true, force: true });
    }
  });
});
