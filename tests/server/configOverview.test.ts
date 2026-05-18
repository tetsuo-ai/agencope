import { chmodSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import {
  inspectConfigOverview,
  parseConfigOverviewToml,
  PROJECT_RULE_MAX_CHARS
} from "../../server/configOverview";

describe("configuration, auth, models, rules, and themes inspection", () => {
  it("parses config TOML metadata and records malformed lines", () => {
    expect(parseConfigOverviewToml(`
      title = "AgentScope"
      enabled = true
      count = 3
      bare = unquoted
      paths = ["one", "two"] # trailing comment
      nested = [["a"], ["b"]]
      empty = []
      ['model.custom']
      name = "Custom"
      ["double"]
      key = "quoted"
      bad line
      [broken
      unclosed = "secret
    `)).toEqual({
      values: {
        title: "AgentScope",
        enabled: true,
        count: 3,
        bare: "unquoted",
        paths: ["one", "two"],
        nested: [["a"], ["b"]],
        empty: [],
        "model.custom.name": "Custom",
        "double.key": "quoted"
      },
      sections: ["model.custom", "double"],
      warnings: [
        "Invalid TOML assignment on line 13.",
        "Invalid TOML section on line 14.",
        "Invalid TOML value on line 15."
      ]
    });
  });

  it("inspects effective config precedence, auth metadata, rules, features, themes, and terminal support", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-config-overview-"));
    const home = join(root, "home");
    const repo = join(root, "repo");
    const workspace = join(repo, "ignored");
    const now = Date.UTC(2026, 4, 18);
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(repo, ".grok", "skills"), { recursive: true });
    mkdirSync(join(repo, ".grok", "plugins"), { recursive: true });
    mkdirSync(join(repo, ".grok", "agents"), { recursive: true });
    mkdirSync(join(repo, ".grok", "hooks"), { recursive: true });
    mkdirSync(join(workspace, ".grok"), { recursive: true });

    writeFileSync(join(home, ".grok", "auth.json"), "xai-secret-token should not be read");
    utimesSync(join(home, ".grok", "auth.json"), new Date(now - 9 * 86_400_000), new Date(now - 9 * 86_400_000));
    writeFileSync(join(home, ".grok", "config.toml"), "broken line\n");
    writeFileSync(join(home, ".grok", "AGENTS.md"), "global rules");
    writeFileSync(join(home, ".grok", "Claude.md"), "private rules");
    chmodSync(join(home, ".grok", "Claude.md"), 0o000);
    writeFileSync(join(repo, ".gitignore"), "/\nignored/\n*.tmp\n*.md\n");
    writeFileSync(join(repo, "AGENTS.md"), "repo rules");
    writeFileSync(join(workspace, "AGENTS.md"), "x".repeat(PROJECT_RULE_MAX_CHARS + 1));
    writeFileSync(join(repo, ".grok", "config.toml"), `
      [models]
      default = "config-model"
      [model.cli-model]
      name = "CLI Model"
      model = "cli-model-id"
      provider = "custom-provider"
      context_window = 123456
      base_url = "https://user:pass@example.test"
      api_key = "sk-secret"
      [ui]
      theme = "tokyonight"
      compact_mode = false
      density = "cozy"
      [ui.notifications]
      enabled = true
      events = ["turn_complete", 1]
      [auth]
      auth_provider_command = "~/bin/auth-provider"
      auth_provider_label = "Acme"
      auth_token_ttl = 3600
      [auth.oidc]
      issuer = "https://issuer.example"
      [memory]
      enabled = false
      [skills]
      paths = ["~/skills"]
      [plugins]
      paths = ["~/plugins"]
      [subagents]
      enabled = true
      [telemetry]
      enabled = false
      [theme.company]
      name = "Company"
      [themes.minimal]
    `);
    mkdirSync(join(workspace, ".grok", "config.toml"), { recursive: true });
    writeFileSync(join(repo, ".grok", "lsp.json"), "{}");
    writeFileSync(join(home, ".grok", "sandbox-events.jsonl"), [
      JSON.stringify({ timestamp: "2026-05-18T00:00:00.000Z", type: "allow" }),
      JSON.stringify({ timestamp: "2026-05-18T00:01:00.000Z", type: "violation", path: "/tmp/sk-secret" })
    ].join("\n"));
    writeFileSync(join(repo, ".grok", "sandbox.toml"), `
      [profiles.strict]
      network = "none"
      sensitive_paths = ["~/.ssh", "/tmp/sk-secret"]
      writable_roots = ["./tmp"]
      [profiles.dev]
      network = "limited"
    `);

    const config = loadConfig(
      {
        HOME: home,
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_ARGS: "agent stdio --model=cli-model --theme grokday --compact --allow read --deny write --sandbox strict --api-key sk-secret --device-auth --oauth --experimental-memory",
        AGENTSCOPE_DEBUG_RAW: "1",
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        GROK_AUTH_PROVIDER_COMMAND: "~/bin/env-auth",
        XAI_API_KEY: "xai-secret-token",
        GROK_OIDC_ISSUER: "https://issuer.example",
        GROK_TELEMETRY_ENABLED: "1",
        GROK_SUBAGENTS: "0",
        COLORTERM: "truecolor",
        TMUX: "tmux-session",
        SSH_TTY: "/dev/pts/1",
        TERM: "xterm-256color",
        KITTY_WINDOW_ID: "1",
        ZELLIJ_SESSION_NAME: "zellij-session",
        BYOBU_BACKEND: "tmux"
      },
      workspace
    );

    const snapshot = inspectConfigOverview(config, {
      HOME: home,
      GROK_AUTH_PROVIDER_COMMAND: "~/bin/env-auth",
      XAI_API_KEY: "xai-secret-token",
      GROK_OIDC_ISSUER: "https://issuer.example",
      GROK_TELEMETRY_ENABLED: "1",
      GROK_SUBAGENTS: "0",
      COLORTERM: "truecolor",
      TMUX: "tmux-session",
      SSH_TTY: "/dev/pts/1",
      TERM: "xterm-256color",
      KITTY_WINDOW_ID: "1",
      ZELLIJ_SESSION_NAME: "zellij-session",
      BYOBU_BACKEND: "tmux"
    }, now);

    expect(JSON.stringify(snapshot)).not.toContain("xai-secret-token");
    expect(snapshot.sources).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "cli-flags", status: "active", precedence: 100 }),
      expect.objectContaining({ id: "env", status: "active" }),
      expect.objectContaining({ id: "project-config-0", status: "active" }),
      expect.objectContaining({ id: "project-config-1", status: "invalid" }),
      expect.objectContaining({ id: "remote-settings", status: "unavailable" })
    ]));
    expect(snapshot.warnings).toEqual(expect.arrayContaining([
      expect.stringContaining("Invalid TOML assignment"),
      expect.stringContaining("Could not read"),
      expect.stringContaining("Could not inspect project rules file")
    ]));
    expect(setting(snapshot, "model.active")).toMatchObject({ value: "cli-model", source: "CLI --model" });
    expect(setting(snapshot, "ui.theme")).toMatchObject({ value: "grokday", source: "CLI --theme" });
    expect(setting(snapshot, "ui.compact")).toMatchObject({ value: true, source: "CLI compact flag" });
    expect(setting(snapshot, "tools.allow")).toMatchObject({ value: 1, details: ["read"] });
    expect(setting(snapshot, "tools.deny")).toMatchObject({ value: 1, details: ["write"] });
    expect(setting(snapshot, "tools.sandbox")).toMatchObject({ value: "strict" });
    expect(setting(snapshot, "memory.enabled")).toMatchObject({ value: "enabled", source: "CLI --experimental-memory" });
    expect(setting(snapshot, "subagents.enabled")).toMatchObject({ value: false, source: "env" });
    expect(setting(snapshot, "skills.extraPaths")).toMatchObject({ value: 1, details: ["~/skills"] });
    expect(setting(snapshot, "plugins.paths")).toMatchObject({ value: 1, details: ["~/plugins"] });
    expect(setting(snapshot, "telemetry.enabled")).toMatchObject({ value: true, source: "GROK_TELEMETRY_ENABLED" });
    expect(snapshot.auth.freshness).toMatchObject({
      exists: true,
      ageDays: 9,
      reauthNeeded: true,
      tokenContentsRead: false
    });
    expect(snapshot.auth.methods).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "api-key", status: "active" }),
      expect.objectContaining({ id: "browser", status: "stale" }),
      expect.objectContaining({ id: "external-provider", status: "configured" }),
      expect.objectContaining({ id: "device-code", status: "configured" }),
      expect.objectContaining({ id: "oauth", status: "configured" }),
      expect.objectContaining({ id: "auto-refresh", status: "configured" })
    ]));
    expect(snapshot.auth.failureStates).toEqual([
      "Browser auth metadata is older than the documented token lifetime. Re-authentication may be needed."
    ]);
    expect(snapshot.auth.providerMetadata).toMatchObject({
      providerCommand: "~/bin/env-auth",
      providerLabel: "Acme",
      tokenTtlSeconds: 3600,
      hotReload: true
    });
    expect(snapshot.models).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "grok-build", builtIn: true, active: false }),
      expect.objectContaining({
        id: "cli-model",
        label: "CLI Model",
        active: true,
        contextWindow: 123456,
        switchAction: "fail-closed",
        details: { baseUrl: "https://user:pass@example.test", apiKey: "[redacted]" }
      })
    ]));
    expect(snapshot.projectRules).toEqual(expect.arrayContaining([
      expect.objectContaining({ scope: "global", ignored: false, tokenEstimate: 3 }),
      expect.objectContaining({ scope: "repo", ignored: true, exists: true }),
      expect.objectContaining({ scope: "workspace", ignored: true, truncated: true })
    ]));
    expect(feature(snapshot, "config")).toMatchObject({ exists: true, details: [expect.stringMatching(/bytes$/)] });
    expect(feature(snapshot, "skills")).toMatchObject({ exists: true, details: ["0 entries"] });
    expect(feature(snapshot, "plugins")).toMatchObject({ exists: true, details: ["0 entries"] });
    expect(feature(snapshot, "lsp")).toMatchObject({ exists: true, details: ["2 bytes"] });
    expect(feature(snapshot, "sandbox")).toMatchObject({
      exists: true,
      details: expect.arrayContaining([
        expect.stringContaining("profile strict:"),
        "network profiles.strict.network: none",
        expect.stringContaining("sensitive path profiles.strict.sensitive_paths:"),
        expect.stringContaining("event log ~/.grok/sandbox-events.jsonl: 2 entries, 1 violations")
      ])
    });
    expect(JSON.stringify(feature(snapshot, "sandbox"))).not.toContain("sk-secret");
    expect(snapshot.themes).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "grokday", active: true, compact: true, density: "cozy" }),
      expect.objectContaining({ id: "company", builtIn: false }),
      expect.objectContaining({ id: "custom-web-themes", active: false })
    ]));
    expect(snapshot.notifications).toEqual([
      {
        id: "terminal-notifications",
        label: "Terminal notifications",
        enabled: true,
        source: "Repo config.toml",
        events: ["turn_complete", "1"],
        redacted: true
      }
    ]);
    expect(snapshot.terminal).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "truecolor", status: "supported" }),
      expect.objectContaining({ id: "tmux", status: "supported" }),
      expect.objectContaining({ id: "ssh", status: "supported" }),
      expect.objectContaining({ id: "clipboard", status: "unknown" }),
      expect.objectContaining({ id: "osc52", status: "unknown" }),
      expect.objectContaining({ id: "alternate-screen", status: "unknown" }),
      expect.objectContaining({ id: "zellij", status: "unknown" }),
      expect.objectContaining({ id: "byobu", status: "supported" }),
      expect.objectContaining({ id: "terminal-brand", status: "supported", details: ["Kitty"] }),
      expect.objectContaining({ id: "term", status: "supported" })
    ]));
    expect(snapshot.browser).toMatchObject({
      rawDebugVisible: true,
      localStateReset: "available",
      defaultPanelLayout: "cockpit"
    });
    expect(snapshot.actions).toEqual({
      switchModel: "fail-closed",
      switchTheme: "fail-closed",
      resetLocalState: "local-api"
    });

    chmodSync(join(home, ".grok", "Claude.md"), 0o600);
    rmSync(root, { recursive: true, force: true });
  });

  it("reports missing auth, defaults, env precedence, and unavailable terminal state", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-config-overview-min-"));
    const workspace = join(root, "repo");
    mkdirSync(workspace, { recursive: true });
    const config = loadConfig(
      {
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_ARGS: "agent stdio --no-memory",
        GROK_MODEL: "env-model",
        GROK_THEME: "rosepinemoon",
        GROK_COMPACT_MODE: "0",
        GROK_MEMORY: "1"
      },
      workspace
    );
    const snapshot = inspectConfigOverview(config, {
      GROK_MODEL: "env-model",
      GROK_THEME: "rosepinemoon",
      GROK_COMPACT_MODE: "0",
      GROK_MEMORY: "1"
    }, Date.UTC(2026, 4, 18));

    expect(setting(snapshot, "model.active")).toMatchObject({ value: "env-model", source: "GROK_MODEL" });
    expect(setting(snapshot, "ui.theme")).toMatchObject({ value: "rosepinemoon", source: "GROK_THEME" });
    expect(setting(snapshot, "ui.compact")).toMatchObject({ value: false, source: "GROK_COMPACT_MODE" });
    expect(setting(snapshot, "memory.enabled")).toMatchObject({ value: "disabled", source: "CLI --no-memory" });
    expect(setting(snapshot, "notifications.enabled")).toMatchObject({ value: null, source: "unconfigured" });
    expect(setting(snapshot, "enterprise.authProvider")).toMatchObject({ value: "not configured" });
    expect(snapshot.auth.freshness).toMatchObject({
      authFilePath: null,
      exists: false,
      reauthNeeded: true
    });
    expect(snapshot.auth.failureStates).toEqual([
      "No auth source detected. Run grok login or configure an enterprise auth provider."
    ]);
    expect(snapshot.auth.methods).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "api-key", status: "missing" }),
      expect.objectContaining({ id: "browser", status: "missing" }),
      expect.objectContaining({ id: "hot-reload", status: "missing" }),
      expect.objectContaining({ id: "auto-refresh", status: "available" })
    ]));
    expect(snapshot.models).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "grok-build", active: false })
    ]));
    expect(snapshot.projectFeatures).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "config", exists: false, details: ["not configured"] })
    ]));
    expect(snapshot.themes).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "rosepinemoon", active: true }),
      expect.objectContaining({ id: "custom-web-themes", active: false })
    ]));
    expect(snapshot.terminal).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "truecolor", status: "unknown" }),
      expect.objectContaining({ id: "tmux", status: "unavailable" }),
      expect.objectContaining({ id: "ssh", status: "unavailable" }),
      expect.objectContaining({ id: "osc52", status: "supported" }),
      expect.objectContaining({ id: "term", status: "unknown" })
    ]));
    expect(snapshot.actions.resetLocalState).toBe("fail-closed");

    rmSync(root, { recursive: true, force: true });
  });

  it("covers env memory/subagent toggles and unknown memory defaults", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-config-overview-env-"));
    const home = join(root, "home");
    const repo = join(root, "repo");
    const workspace = join(repo, "packages", "app");
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(workspace, { recursive: true });
    writeFileSync(join(home, ".grok", "auth.json"), "{}");
    const envMemory = inspectConfigOverview(
      loadConfig({ HOME: home, AGENTSCOPE_WORKSPACE: workspace, AGENTSCOPE_GROK_ARGS: "", GROK_MEMORY: "0", GROK_SUBAGENTS: "1", GROK_AUTH_PROVIDER_COMMAND: "/bin/auth" }, workspace),
      { HOME: home, GROK_MEMORY: "0", GROK_SUBAGENTS: "1", GROK_AUTH_PROVIDER_COMMAND: "/bin/auth" },
      Date.UTC(2026, 4, 18)
    );
    const envMemoryEnabled = inspectConfigOverview(
      loadConfig({ AGENTSCOPE_WORKSPACE: workspace, AGENTSCOPE_GROK_ARGS: "", GROK_MEMORY: "1" }, workspace),
      { GROK_MEMORY: "1" },
      Date.UTC(2026, 4, 18)
    );
    const defaultMemory = inspectConfigOverview(
      loadConfig({ AGENTSCOPE_WORKSPACE: workspace, AGENTSCOPE_GROK_ARGS: "" }, workspace),
      {},
      Date.UTC(2026, 4, 18)
    );

    expect(setting(envMemory, "memory.enabled")).toMatchObject({ value: "disabled", source: "GROK_MEMORY" });
    expect(setting(envMemory, "subagents.enabled")).toMatchObject({ value: true, source: "env" });
    expect(envMemory.auth.methods).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "browser", status: "active" }),
      expect.objectContaining({ id: "external-provider", details: ["Label external provider"] })
    ]));
    expect(setting(envMemoryEnabled, "memory.enabled")).toMatchObject({ value: "enabled", source: "GROK_MEMORY" });
    expect(setting(defaultMemory, "memory.enabled")).toMatchObject({ value: "unknown", source: "unconfigured" });

    mkdirSync(join(repo, ".grok"), { recursive: true });
    writeFileSync(join(repo, ".grok", "config.toml"), "[memory]\nenabled = false\n");
    const configDisabledMemory = inspectConfigOverview(
      loadConfig({ AGENTSCOPE_WORKSPACE: workspace, AGENTSCOPE_GROK_ARGS: "" }, workspace),
      {},
      Date.UTC(2026, 4, 18)
    );
    expect(setting(configDisabledMemory, "memory.enabled")).toMatchObject({ value: "disabled", source: "Repo config.toml" });

    rmSync(root, { recursive: true, force: true });
  });

  it("uses config/default precedence when CLI and env do not override", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-config-overview-default-"));
    const home = join(root, "home");
    const workspace = join(root, "repo");
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok"), { recursive: true });
    mkdirSync(join(workspace, ".gitignore"), { recursive: true });
    writeFileSync(join(home, ".grok", "config.toml"), `
      model = "home-model"
      [memory]
      enabled = true
    `);
    writeFileSync(join(workspace, ".grok", "config.toml"), `
      [models]
      default = "project-model"
      [model.minimal]
      [ui]
      compact_mode = true
      theme = "company"
      [theme.company]
      name = "Company"
      [telemetry]
      enabled = false
    `);
    const config = loadConfig(
      {
        HOME: home,
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_ARGS: ""
      },
      workspace
    );
    const snapshot = inspectConfigOverview(config, { HOME: home }, Date.UTC(2026, 4, 18));

    expect(setting(snapshot, "model.active")).toMatchObject({ value: "project-model", source: "Repo config.toml" });
    expect(setting(snapshot, "ui.compact")).toMatchObject({ value: true, source: "Repo config.toml" });
    expect(setting(snapshot, "memory.enabled")).toMatchObject({ value: "enabled", source: "User config.toml" });
    expect(setting(snapshot, "telemetry.enabled")).toMatchObject({ value: false, source: "Repo config.toml" });
    expect(snapshot.themes).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "company", active: true }),
      expect.objectContaining({ id: "custom-web-themes", active: false })
    ]));

    rmSync(root, { recursive: true, force: true });
  });
});

function setting(snapshot: ReturnType<typeof inspectConfigOverview>, id: string) {
  const found = snapshot.effectiveSettings.find((entry) => entry.id === id);
  expect(found).toBeDefined();
  return found;
}

function feature(snapshot: ReturnType<typeof inspectConfigOverview>, id: string) {
  const found = snapshot.projectFeatures.find((entry) => entry.id === id);
  expect(found).toBeDefined();
  return found;
}
