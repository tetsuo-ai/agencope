import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import type { AgenCopeConfig } from "./config";
import { redactSecrets } from "./config";

export const AGENCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION = 1;
export const PROJECT_RULE_MAX_CHARS = 10_000;

export type ConfigSourceKind = "default" | "cli" | "env" | "user-config" | "project-config" | "remote" | "runtime";
export type ConfigSourceStatus = "active" | "missing" | "invalid" | "unavailable";
export type ConfigSettingCategory =
  | "model"
  | "ui"
  | "features"
  | "session"
  | "tools"
  | "mcp"
  | "memory"
  | "subagents"
  | "skills"
  | "plugins"
  | "notifications"
  | "telemetry"
  | "enterprise";
export type ConfigOverviewActionPolicy = "fail-closed";

export interface ConfigSourceMetadata {
  id: string;
  label: string;
  kind: ConfigSourceKind;
  path: string | null;
  status: ConfigSourceStatus;
  precedence: number;
  redacted: true;
  message: string;
}

export interface EffectiveConfigSetting {
  id: string;
  label: string;
  category: ConfigSettingCategory;
  value: string | number | boolean | null;
  source: string;
  precedence: number;
  redacted: true;
  details: string[];
}

export interface AuthMethodMetadata {
  id: string;
  label: string;
  status: "active" | "configured" | "available" | "missing" | "stale" | "unsupported";
  source: string;
  redacted: true;
  details: string[];
}

export interface AuthFreshnessMetadata {
  authFilePath: string | null;
  exists: boolean;
  modifiedAt: string | null;
  ageDays: number | null;
  reauthNeeded: boolean;
  tokenContentsRead: false;
  sourcePrecedence: string[];
}

export interface AuthOverview {
  methods: AuthMethodMetadata[];
  freshness: AuthFreshnessMetadata;
  providerMetadata: Record<string, string | number | boolean | null>;
  failureStates: string[];
}

export interface ModelMetadata {
  id: string;
  label: string;
  provider: string;
  model: string;
  builtIn: boolean;
  active: boolean;
  source: string;
  contextWindow: number | null;
  redacted: true;
  supportsSwitch: boolean;
  switchAction: ConfigOverviewActionPolicy;
  details: Record<string, string | number | boolean | null>;
}

export interface ProjectRuleMetadata {
  id: string;
  filename: string;
  path: string;
  scope: "global" | "repo" | "workspace" | "nested";
  precedence: number;
  exists: boolean;
  ignored: boolean;
  bytes: number | null;
  tokenEstimate: number | null;
  truncated: boolean;
  maxChars: number;
  redacted: true;
}

export interface ProjectFeatureMetadata {
  id: string;
  label: string;
  path: string;
  exists: boolean;
  source: string;
  redacted: true;
  details: string[];
}

export interface ThemeMetadata {
  id: string;
  label: string;
  builtIn: boolean;
  active: boolean;
  source: string;
  compact: boolean | null;
  density: string;
  syntaxStyle: string;
  redacted: true;
}

export interface NotificationMetadata {
  id: string;
  label: string;
  enabled: boolean | null;
  source: string;
  events: string[];
  redacted: true;
}

export interface TerminalSupportMetadata {
  id: string;
  label: string;
  status: "supported" | "unavailable" | "unknown";
  source: string;
  details: string[];
}

export interface BrowserSupportSettings {
  density: string;
  theme: string;
  reducedMotion: string;
  rawDebugVisible: boolean;
  defaultPanelLayout: string;
  localStateReset: "available" | "disabled";
  source: string;
  redacted: true;
}

export interface ConfigOverviewSnapshot {
  schemaVersion: number;
  sources: ConfigSourceMetadata[];
  effectiveSettings: EffectiveConfigSetting[];
  auth: AuthOverview;
  models: ModelMetadata[];
  projectRules: ProjectRuleMetadata[];
  projectFeatures: ProjectFeatureMetadata[];
  themes: ThemeMetadata[];
  notifications: NotificationMetadata[];
  terminal: TerminalSupportMetadata[];
  browser: BrowserSupportSettings;
  actions: {
    switchModel: ConfigOverviewActionPolicy;
    switchTheme: ConfigOverviewActionPolicy;
    resetLocalState: "local-api" | ConfigOverviewActionPolicy;
  };
  warnings: string[];
}

interface ParsedToml {
  values: Record<string, unknown>;
  sections: string[];
  warnings: string[];
}

interface ConfigFileSnapshot {
  id: string;
  label: string;
  kind: "user-config" | "project-config";
  path: string;
  precedence: number;
  status: ConfigSourceStatus;
  parsed: ParsedToml;
}

interface ConfigEntry {
  value: string | number | boolean | null;
  source: string;
  precedence: number;
}

interface CliFlags {
  values: Record<string, string[]>;
  booleans: Set<string>;
}

const BUILT_IN_MODELS: ModelMetadata[] = [
  builtInModel("grok-build", "Grok Build", "xAI", 256_000),
  builtInModel("grok-4.20-multi-agent", "Grok 4.20 Multi Agent", "xAI", 256_000),
  builtInModel("grok-4", "Grok 4", "xAI", 256_000)
];

const BUILT_IN_THEMES = [
  { id: "groknight", label: "GrokNight", aliases: ["groknight", "grok-night", "dark"], syntaxStyle: "grok-night.tmTheme" },
  { id: "grokday", label: "GrokDay", aliases: ["grokday", "grok-day", "light", "day"], syntaxStyle: "grok-day.tmTheme" },
  { id: "tokyonight", label: "TokyoNight", aliases: ["tokyonight", "tokyo-night"], syntaxStyle: "tokyo-night.tmTheme" },
  { id: "rosepinemoon", label: "RosePineMoon", aliases: ["rosepinemoon", "rose-pine-moon"], syntaxStyle: "rose-pine-moon.tmTheme" }
];

const PROJECT_RULE_FILENAMES = ["Agents.md", "Claude.md", "AGENT.md", "AGENTS.md", "CLAUDE.md"];

export function inspectConfigOverview(
  config: AgenCopeConfig,
  env: NodeJS.ProcessEnv = process.env,
  nowMs = Date.now()
): ConfigOverviewSnapshot {
  const home = env.HOME || env.USERPROFILE || "";
  const repoRoot = findRepoRoot(config.workspace);
  const warnings: string[] = [];
  const cli = parseCliFlags(config.grokArgs);
  const configFiles = readConfigFiles(config.workspace, repoRoot, home, warnings);
  const configSources = sourceMetadata(configFiles, home);
  const activeModel = effectiveModel(configFiles, cli, env);
  const activeTheme = effectiveTheme(configFiles, cli, env);
  const compact = effectiveCompact(configFiles, cli, env);
  const density = stringEntry(configFiles, ["ui.density", "density"], "normal");

  return {
    schemaVersion: AGENCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION,
    sources: [
      defaultSource(),
      cliSource(config.grokArgs),
      envSource(env),
      ...configSources,
      remoteSource()
    ],
    effectiveSettings: effectiveSettings(config, configFiles, cli, env, activeModel, activeTheme, compact, density),
    auth: authOverview(configFiles, cli, env, home, nowMs),
    models: models(configFiles, String(activeModel.value)),
    projectRules: projectRules(config.workspace, repoRoot, home, warnings),
    projectFeatures: projectFeatures(config.workspace, repoRoot, home),
    themes: themes(
      configFiles,
      String(activeTheme.value),
      compact.value as boolean,
      String(density.value)
    ),
    notifications: notifications(configFiles),
    terminal: terminalSupport(env),
    browser: {
      density: String(density.value),
      theme: String(activeTheme.value),
      reducedMotion: "browser-managed",
      rawDebugVisible: config.debugRaw,
      defaultPanelLayout: "cockpit",
      localStateReset: config.enableLocalState ? "available" : "disabled",
      source: "AgenCope browser defaults",
      redacted: true
    },
    actions: {
      switchModel: "fail-closed",
      switchTheme: "fail-closed",
      resetLocalState: config.enableLocalState ? "local-api" : "fail-closed"
    },
    warnings
  };
}

export function parseConfigOverviewToml(value: string): ParsedToml {
  const values: Record<string, unknown> = {};
  const sections = new Set<string>();
  const warnings: string[] = [];
  let section: string[] = [];

  value.split(/\r?\n/).forEach((rawLine, index) => {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      return;
    }
    const sectionMatch = line.match(/^\[([^\]]+)]$/);
    if (sectionMatch) {
      section = splitTomlPath(sectionMatch[1]);
      sections.add(section.join("."));
      return;
    }
    if (line.startsWith("[") && !sectionMatch) {
      warnings.push(`Invalid TOML section on line ${index + 1}.`);
      return;
    }
    const assignment = splitTomlAssignment(line);
    if (!assignment) {
      warnings.push(`Invalid TOML assignment on line ${index + 1}.`);
      return;
    }
    const [key, raw] = assignment;
    try {
      values[[...section, key].join(".")] = parseTomlValue(raw);
    } catch {
      warnings.push(`Invalid TOML value on line ${index + 1}.`);
    }
  });

  return { values, sections: [...sections], warnings };
}

function effectiveSettings(
  config: AgenCopeConfig,
  files: ConfigFileSnapshot[],
  cli: CliFlags,
  env: NodeJS.ProcessEnv,
  activeModel: ConfigEntry,
  activeTheme: ConfigEntry,
  compact: ConfigEntry,
  density: ConfigEntry
): EffectiveConfigSetting[] {
  const memory = memoryState(files, cli, env);
  const subagents = subagentState(files, env);
  const skillPaths = arrayEntry(files, ["skills.paths"]);
  const pluginPaths = arrayEntry(files, ["plugins.paths"]);
  const notificationsEnabled = booleanEntry(files, ["ui.notifications.enabled"], null, "unconfigured");
  const telemetry = telemetryState(files, env);
  const enterpriseAuth = stringEntry(files, ["auth.auth_provider_label", "auth.auth_provider_command"], env.GROK_AUTH_PROVIDER_COMMAND ? "configured" : "not configured", env.GROK_AUTH_PROVIDER_COMMAND ? "env" : "unconfigured");
  return [
    setting("model.active", "Active model", "model", activeModel.value, activeModel.source, activeModel.precedence, [
      "CLI --model, env, config.toml, then default"
    ]),
    setting("ui.theme", "Theme", "ui", activeTheme.value, activeTheme.source, activeTheme.precedence, [
      "Built-in and custom web themes are reported separately"
    ]),
    setting("ui.compact", "Compact mode", "ui", compact.value, compact.source, compact.precedence, [
      "Grok compact mode is read-only from AgenCope"
    ]),
    setting("ui.density", "Browser density", "ui", density.value, density.source, density.precedence, [
      "Browser setting is currently display-only"
    ]),
    setting("features.rawDebug", "Raw debug", "features", config.debugRaw, "AgenCope env", 90, [
      "Raw ACP payloads stay hidden unless AGENCOPE_DEBUG_RAW=1"
    ]),
    setting("features.localState", "Local state", "features", config.enableLocalState, "AgenCope env", 90, [
      "Local reset uses the existing local-state API when enabled"
    ]),
    setting("session.workspace", "Workspace", "session", displayPath(config.workspace, env.HOME || env.USERPROFILE || ""), "AgenCope env/default", 90, []),
    setting("session.promptMode", "Default prompt mode", "session", config.defaultPromptMode, "AgenCope env/default", 90, []),
    setting("tools.allow", "Allow rules", "tools", cli.values.allow?.length ?? 0, "CLI flags", 100, cli.values.allow ?? []),
    setting("tools.deny", "Deny rules", "tools", cli.values.deny?.length ?? 0, "CLI flags", 100, cli.values.deny ?? []),
    setting("tools.sandbox", "Sandbox profile", "tools", cliValue(cli, "sandbox") ?? "off", cliValue(cli, "sandbox") ? "CLI flags" : "default", cliValue(cli, "sandbox") ? 100 : 0, []),
    setting("mcp.count", "MCP servers", "mcp", config.mcpServers.length, "merged config", 80, []),
    setting("memory.enabled", "Memory", "memory", memory.value, memory.source, memory.precedence, []),
    setting("subagents.enabled", "Subagents", "subagents", subagents.value, subagents.source, subagents.precedence, []),
    setting("skills.extraPaths", "Extra skill paths", "skills", skillPaths.value.length, skillPaths.source, skillPaths.precedence, skillPaths.value.map(String)),
    setting("plugins.paths", "Plugin paths", "plugins", pluginPaths.value.length, pluginPaths.source, pluginPaths.precedence, pluginPaths.value.map(String)),
    setting("notifications.enabled", "Notifications", "notifications", notificationsEnabled.value, notificationsEnabled.source, notificationsEnabled.precedence, []),
    setting("telemetry.enabled", "Telemetry", "telemetry", telemetry.value, telemetry.source, telemetry.precedence, []),
    setting("enterprise.authProvider", "Enterprise auth provider", "enterprise", enterpriseAuth.value, enterpriseAuth.source, enterpriseAuth.precedence, [])
  ];
}

function authOverview(
  files: ConfigFileSnapshot[],
  cli: CliFlags,
  env: NodeJS.ProcessEnv,
  home: string,
  nowMs: number
): AuthOverview {
  const authPath = home ? join(home, ".grok", "auth.json") : "";
  const authStat = safeStat(authPath);
  const ageDays = authStat ? Math.floor((nowMs - authStat.mtimeMs) / 86_400_000) : null;
  const stale = ageDays !== null && ageDays > 7;
  const apiKeyConfigured = Boolean(env.GROK_API_KEY || env.XAI_API_KEY || cliValue(cli, "api-key"));
  const oidcConfigured = Boolean(env.GROK_OIDC_ISSUER || configString(files, ["auth.oidc.issuer", "auth.issuer"]));
  const providerCommand = env.GROK_AUTH_PROVIDER_COMMAND ?? configString(files, ["auth.auth_provider_command"]);
  const providerLabel = configString(files, ["auth.auth_provider_label"]) ?? (providerCommand ? "external provider" : null);
  const deviceAuth = cli.booleans.has("device-auth");
  const oauth = cli.booleans.has("oauth");
  const methods: AuthMethodMetadata[] = [
    authMethod("api-key", "API key", apiKeyConfigured ? "active" : "missing", apiKeyConfigured ? "env/CLI" : "not configured", ["Token value is never displayed."]),
    authMethod("oidc", "OIDC silent refresh", oidcConfigured ? "configured" : "available", oidcConfigured ? "env/config" : "not configured", ["Refresh tokens are not read by AgenCope."]),
    authMethod("external-provider", "External auth provider", providerCommand ? "configured" : "available", providerCommand ? "env/config" : "not configured", providerLabel ? [`Label ${redactDisplay(String(providerLabel), home)}`] : []),
    authMethod("browser", "Browser login", authStat ? stale ? "stale" : "active" : "missing", authPath ? displayPath(authPath, home) : "no home directory", ["Credential file contents were not read."]),
    authMethod("device-code", "Device code", deviceAuth ? "configured" : "available", deviceAuth ? "CLI --device-auth" : "manual login flow", []),
    authMethod("oauth", "OAuth login", oauth ? "configured" : "available", oauth ? "CLI --oauth" : "manual login flow", []),
    authMethod("hot-reload", "Auth hot reload", authStat ? "available" : "missing", authPath ? displayPath(authPath, home) : "no home directory", ["Grok picks up auth.json changes; AgenCope only reports metadata."]),
    authMethod("auto-refresh", "Automatic refresh", providerCommand || oidcConfigured ? "configured" : "available", providerCommand || oidcConfigured ? "auth provider/OIDC" : "browser token lifecycle", [])
  ];
  const failureStates = [
    ...(!apiKeyConfigured && !authStat && !providerCommand && !oidcConfigured ? ["No auth source detected. Run grok login or configure an enterprise auth provider."] : []),
    ...(stale ? ["Browser auth metadata is older than the documented token lifetime. Re-authentication may be needed."] : [])
  ];
  return {
    methods,
    freshness: {
      authFilePath: authPath ? displayPath(authPath, home) : null,
      exists: Boolean(authStat),
      modifiedAt: authStat ? new Date(authStat.mtimeMs).toISOString() : null,
      ageDays,
      reauthNeeded: stale || (!apiKeyConfigured && !authStat && !providerCommand && !oidcConfigured),
      tokenContentsRead: false,
      sourcePrecedence: ["API key", "OIDC silent refresh", "External auth provider", "Browser login", "Device code"]
    },
    providerMetadata: {
      providerCommand: providerCommand ? redactDisplay(providerCommand, home) : null,
      providerLabel: providerLabel ? redactDisplay(String(providerLabel), home) : null,
      tokenTtlSeconds: numberEntry(files, ["auth.auth_token_ttl"], null, "unconfigured").value,
      hotReload: Boolean(authStat)
    },
    failureStates
  };
}

function models(files: ConfigFileSnapshot[], activeModel: string): ModelMetadata[] {
  const customModels = customModelNames(files).map((name) => {
    const prefix = `model.${name}.`;
    const label = configString(files, [`${prefix}name`]) ?? name;
    const model = configString(files, [`${prefix}model`]) ?? name;
    const provider = configString(files, [`${prefix}provider`]) ?? "custom";
    const contextWindow = configNumber(files, [`${prefix}context_window`, `${prefix}contextWindow`]);
    return {
      id: name,
      label: redactDisplay(label, ""),
      provider: redactDisplay(provider, ""),
      model: redactDisplay(model, ""),
      builtIn: false,
      active: activeModel === name || activeModel === model,
      source: configSource(files, [`${prefix}model`, `${prefix}name`]) ?? "config.toml",
      contextWindow,
      redacted: true as const,
      supportsSwitch: false,
      switchAction: "fail-closed" as const,
      details: redactSecrets({
        baseUrl: configString(files, [`${prefix}base_url`, `${prefix}baseUrl`]) ?? null,
        apiKey: configString(files, [`${prefix}api_key`, `${prefix}apiKey`]) ?? null
      }) as Record<string, string | number | boolean | null>
    };
  });
  const builtIns = BUILT_IN_MODELS.map((model) => ({
    ...model,
    active: activeModel === model.id || activeModel === model.model
  }));
  return mergeModels([...builtIns, ...customModels]);
}

function projectRules(
  workspace: string,
  repoRoot: string,
  home: string,
  warnings: string[]
): ProjectRuleMetadata[] {
  const roots = [
    ...(home ? [{ directory: join(home, ".grok"), scope: "global" as const, precedence: 10 }] : []),
    ...directoriesFromRoot(repoRoot, workspace).map((directory, index) => ({
      directory,
      scope: index === 0 ? "repo" as const : directory === resolve(workspace) ? "workspace" as const : "nested" as const,
      precedence: 20 + index
    }))
  ];
  const ignoredPatterns = readGitignorePatterns(repoRoot);
  return roots.flatMap((root) =>
    PROJECT_RULE_FILENAMES.map((filename) => ruleMetadata(
      join(root.directory, filename),
      filename,
      root.scope,
      root.precedence,
      repoRoot,
      ignoredPatterns,
      home,
      warnings
    ))
  ).filter((rule) => rule.exists || rule.ignored);
}

function projectFeatures(_workspace: string, repoRoot: string, home: string): ProjectFeatureMetadata[] {
  const projectRoot = repoRoot;
  const features = [
    ["config", "Grok config", ".grok/config.toml"],
    ["skills", "Skills", ".grok/skills"],
    ["plugins", "Plugins", ".grok/plugins"],
    ["agents", "Agents", ".grok/agents"],
    ["hooks", "Hooks", ".grok/hooks"],
    ["lsp", "LSP", ".grok/lsp.json"],
    ["sandbox", "Sandbox", ".grok/sandbox.toml"]
  ] as const;
  return features.map(([id, label, relativePath]) => {
    const path = join(projectRoot, relativePath);
    const exists = existsSync(path);
    return {
      id,
      label,
      path: displayPath(path, home),
      exists,
      source: "project .grok",
      redacted: true,
      details: id === "sandbox" ? sandboxFeatureDetails(path, home) : featureDetails(path)
    };
  });
}

function themes(
  files: ConfigFileSnapshot[],
  activeTheme: string,
  compact: boolean | null,
  density: string
): ThemeMetadata[] {
  const active = normalizeTheme(activeTheme);
  const builtIns = BUILT_IN_THEMES.map((theme) => ({
    id: theme.id,
    label: theme.label,
    builtIn: true,
    active: theme.aliases.includes(active) || theme.id === active,
    source: "built-in",
    compact,
    density,
    syntaxStyle: theme.syntaxStyle,
    redacted: true as const
  }));
  const customNames = [...new Set(files.flatMap((file) =>
    file.parsed.sections.flatMap((section) =>
      section.startsWith("theme.") || section.startsWith("themes.")
        ? [section.split(".").slice(1).join(".")]
        : []
    )
  ))];
  const custom = customNames.map((name) => ({
    id: name,
    label: name,
    builtIn: false,
    active: normalizeTheme(name) === active,
    source: configSource(files, [`theme.${name}.name`, `themes.${name}.name`]) ?? "config.toml",
    compact,
    density,
    syntaxStyle: `${name}.tmTheme`,
    redacted: true as const
  }));
  const customWeb = {
    id: "custom-web-themes",
    label: "Custom web themes",
    builtIn: false,
    active: !builtIns.some((theme) => theme.active) && custom.length === 0,
    source: custom.length > 0 ? "config.toml" : "unconfigured",
    compact,
    density,
    syntaxStyle: "custom",
    redacted: true as const
  };
  return [...builtIns, ...custom, customWeb];
}

function notifications(files: ConfigFileSnapshot[]): NotificationMetadata[] {
  const enabled = booleanEntry(files, ["ui.notifications.enabled"], null, "unconfigured");
  const events = arrayEntry(files, ["ui.notifications.events"]).value.map(String);
  return [{
    id: "terminal-notifications",
    label: "Terminal notifications",
    enabled: enabled.value,
    source: enabled.source,
    events,
    redacted: true
  }];
}

interface TerminalEnvFlags {
  term: string;
  colorterm: string;
  insideTmux: boolean;
  insideSsh: boolean;
  insideZellij: boolean;
  insideByobu: boolean;
  byobuBackend: string | undefined;
  brand: { label: string; source: string } | null;
}

function readTerminalFlags(env: NodeJS.ProcessEnv): TerminalEnvFlags {
  return {
    term: env.TERM ?? "",
    colorterm: env.COLORTERM ?? "",
    insideTmux: Boolean(env.TMUX),
    insideSsh: Boolean(env.SSH_TTY || env.SSH_CONNECTION),
    insideZellij: Boolean(env.ZELLIJ || env.ZELLIJ_SESSION_NAME),
    insideByobu: Boolean(env.BYOBU_BACKEND || env.BYOBU_WINDOW_NAME),
    byobuBackend: env.BYOBU_BACKEND,
    brand: detectedTerminalBrand(env)
  };
}

function terminalSupport(env: NodeJS.ProcessEnv): TerminalSupportMetadata[] {
  const { term, colorterm, insideTmux, insideSsh, insideZellij, insideByobu, byobuBackend, brand } = readTerminalFlags(env);
  return [
    terminal(
      "truecolor",
      "Truecolor",
      colorterm.toLowerCase().includes("truecolor") || colorterm.toLowerCase().includes("24bit") ? "supported" : "unknown",
      "COLORTERM",
      [colorterm || "not set", insideTmux ? "tmux may require terminal-features RGB" : "no tmux RGB passthrough needed"]
    ),
    terminal("tmux", "tmux", insideTmux ? "supported" : "unavailable", "TMUX", [insideTmux ? "inside tmux" : "not detected"]),
    terminal("ssh", "SSH", insideSsh ? "supported" : "unavailable", "SSH_TTY/SSH_CONNECTION", [insideSsh ? "SSH session detected" : "not detected"]),
    terminal(
      "clipboard",
      "Clipboard",
      insideSsh ? "unknown" : "supported",
      "terminal",
      insideSsh
        ? ["remote clipboard support depends on terminal, tmux, and OSC 52 policy"]
        : ["local OS clipboard path assumed available"]
    ),
    terminal(
      "osc52",
      "OSC 52 clipboard",
      insideSsh || insideTmux ? "unknown" : "supported",
      "terminal",
      insideTmux
        ? ["tmux passthrough and set-clipboard policy determine support"]
        : insideSsh
          ? ["SSH OSC 52 support depends on the outer terminal"]
          : ["local terminal path"]
    ),
    terminal(
      "alternate-screen",
      "Alternate screen",
      term && term !== "dumb" && !insideZellij ? "supported" : "unknown",
      "TERM/ZELLIJ",
      [
        term || "TERM not set",
        insideZellij ? "Zellij may force inline mode" : "no Zellij inline-mode signal"
      ]
    ),
    terminal(
      "zellij",
      "Zellij",
      insideZellij ? "unknown" : "unavailable",
      "ZELLIJ/ZELLIJ_SESSION_NAME",
      [insideZellij ? "detected; keybindings can intercept TUI shortcuts" : "not detected"]
    ),
    terminal(
      "byobu",
      "Byobu",
      insideByobu ? byobuBackend === "tmux" ? "supported" : "unknown" : "unavailable",
      "BYOBU_BACKEND/BYOBU_WINDOW_NAME",
      [insideByobu ? `backend ${byobuBackend ?? "unknown"}` : "not detected"]
    ),
    terminal(
      "terminal-brand",
      "Terminal brand",
      brand ? "supported" : "unknown",
      brand?.source ?? "terminal env",
      [brand?.label ?? "not detected"]
    ),
    terminal("term", "TERM", term ? "supported" : "unknown", "TERM", [term || "not set"])
  ];
}

function detectedTerminalBrand(env: NodeJS.ProcessEnv): { label: string; source: string } | null {
  const termProgram = (env.TERM_PROGRAM ?? "").toLowerCase();
  const programMap: Record<string, string> = {
    "apple_terminal": "Apple Terminal",
    "iterm.app": "iTerm2",
    "vscode": "VS Code",
    "wezterm": "WezTerm",
    "warpterminal": "Warp"
  };
  if (programMap[termProgram]) {
    return { label: programMap[termProgram], source: "TERM_PROGRAM" };
  }
  if (env.GHOSTTY_RESOURCES_DIR || env.GHOSTTY_BIN_DIR) {
    return { label: "Ghostty", source: "GHOSTTY_*" };
  }
  if (env.WEZTERM_PANE) {
    return { label: "WezTerm", source: "WEZTERM_PANE" };
  }
  if (env.KITTY_WINDOW_ID) {
    return { label: "Kitty", source: "KITTY_WINDOW_ID" };
  }
  if (env.ALACRITTY_SOCKET) {
    return { label: "Alacritty", source: "ALACRITTY_SOCKET" };
  }
  if (env.WARP_IS_LOCAL_SHELL_SESSION || env.WARP_SESSION_ID) {
    return { label: "Warp", source: "WARP_*" };
  }
  if (env.VSCODE_INJECTION || env.TERM_PROGRAM === "vscode") {
    return { label: "VS Code", source: "VSCODE_INJECTION/TERM_PROGRAM" };
  }
  if (env.VTE_VERSION || env.GNOME_TERMINAL_SCREEN) {
    return { label: "VTE/GNOME Terminal", source: "VTE_VERSION/GNOME_TERMINAL_SCREEN" };
  }
  if (env.WT_SESSION) {
    return { label: "Windows Terminal", source: "WT_SESSION" };
  }
  return null;
}

function readConfigFiles(
  workspace: string,
  repoRoot: string,
  home: string,
  warnings: string[]
): ConfigFileSnapshot[] {
  return configPaths(workspace, repoRoot, home).map((entry) => {
    if (!existsSync(entry.path)) {
      return {
        ...entry,
        status: "missing" as const,
        parsed: { values: {}, sections: [], warnings: [] }
      };
    }
    try {
      const parsed = parseConfigOverviewToml(readFileSync(entry.path, "utf8"));
      if (parsed.warnings.length > 0) {
        warnings.push(...parsed.warnings.map((warning) => `${displayPath(entry.path, home)}: ${warning}`));
      }
      return {
        ...entry,
        status: parsed.warnings.length > 0 ? "invalid" as const : "active" as const,
        parsed
      };
    } catch {
      warnings.push(`Could not read ${displayPath(entry.path, home)}.`);
      return {
        ...entry,
        status: "invalid" as const,
        parsed: { values: {}, sections: [], warnings: ["unreadable"] }
      };
    }
  });
}

function configPaths(workspace: string, repoRoot: string, home: string): ConfigFileSnapshot[] {
  const user = home ? [{
    id: "user-config",
    label: "User config.toml",
    kind: "user-config" as const,
    path: join(home, ".grok", "config.toml"),
    precedence: 50,
    status: "missing" as ConfigSourceStatus,
    parsed: { values: {}, sections: [], warnings: [] }
  }] : [];
  const project = directoriesFromRoot(repoRoot, workspace).map((directory, index) => ({
    id: `project-config-${index}`,
    label: index === 0 ? "Repo config.toml" : "Nested config.toml",
    kind: "project-config" as const,
    path: join(directory, ".grok", "config.toml"),
    precedence: 60 + index,
    status: "missing" as ConfigSourceStatus,
    parsed: { values: {}, sections: [], warnings: [] }
  }));
  return [...user, ...project];
}

function sourceMetadata(files: ConfigFileSnapshot[], home: string): ConfigSourceMetadata[] {
  return files.map((file) => ({
    id: file.id,
    label: file.label,
    kind: file.kind,
    path: displayPath(file.path, home),
    status: file.status,
    precedence: file.precedence,
    redacted: true,
    message: file.status === "active"
      ? "Parsed metadata"
      : file.status === "invalid"
        ? "Config had parse or read warnings"
        : "Not present"
  }));
}

function defaultSource(): ConfigSourceMetadata {
  return {
    id: "defaults",
    label: "Defaults",
    kind: "default",
    path: null,
    status: "active",
    precedence: 0,
    redacted: true,
    message: "Built-in AgenCope and Grok defaults"
  };
}

function cliSource(args: string[]): ConfigSourceMetadata {
  return {
    id: "cli-flags",
    label: "CLI flags",
    kind: "cli",
    path: null,
    status: "active",
    precedence: 100,
    redacted: true,
    message: "Parsed AGENCOPE_GROK_ARGS"
  };
}

function envSource(env: NodeJS.ProcessEnv): ConfigSourceMetadata {
  const count = Object.keys(env).filter((key) => key.startsWith("AGENCOPE_") || key.startsWith("GROK_")).length;
  return {
    id: "env",
    label: "Environment",
    kind: "env",
    path: null,
    status: count > 0 ? "active" : "missing",
    precedence: 90,
    redacted: true,
    message: `${count} AgenCope/Grok env values detected`
  };
}

function remoteSource(): ConfigSourceMetadata {
  return {
    id: "remote-settings",
    label: "Remote settings",
    kind: "remote",
    path: null,
    status: "unavailable",
    precedence: 40,
    redacted: true,
    message: "Remote settings are not exposed through a safe AgenCope API yet"
  };
}

function parseCliFlags(args: string[]): CliFlags {
  const values: Record<string, string[]> = {};
  const booleans = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      continue;
    }
    const eq = arg.indexOf("=");
    const name = arg.slice(2, eq > -1 ? eq : undefined);
    const inline = eq > -1 ? arg.slice(eq + 1) : null;
    const next = args[index + 1];
    if (inline !== null) {
      values[name] = [...(values[name] ?? []), redactDisplay(inline, "")];
      continue;
    }
    if (next && !next.startsWith("--")) {
      values[name] = [...(values[name] ?? []), redactDisplay(next, "")];
      index += 1;
    } else {
      booleans.add(name);
    }
  }
  return { values, booleans };
}

function cliValue(cli: CliFlags, name: string): string | null {
  return cli.values[name]?.at(-1) ?? null;
}

function effectiveModel(files: ConfigFileSnapshot[], cli: CliFlags, env: NodeJS.ProcessEnv): ConfigEntry {
  const cliModel = cliValue(cli, "model");
  if (cliModel) {
    return { value: cliModel, source: "CLI --model", precedence: 100 };
  }
  if (env.GROK_MODEL) {
    return { value: redactDisplay(env.GROK_MODEL, ""), source: "GROK_MODEL", precedence: 90 };
  }
  return stringEntry(files, ["models.default", "model", "default_model"], "grok-build", "default");
}

function effectiveTheme(files: ConfigFileSnapshot[], cli: CliFlags, env: NodeJS.ProcessEnv): ConfigEntry {
  const cliTheme = cliValue(cli, "theme");
  if (cliTheme) {
    return { value: cliTheme, source: "CLI --theme", precedence: 100 };
  }
  if (env.GROK_THEME) {
    return { value: redactDisplay(env.GROK_THEME, ""), source: "GROK_THEME", precedence: 90 };
  }
  return stringEntry(files, ["ui.theme", "theme"], "groknight", "default");
}

function effectiveCompact(files: ConfigFileSnapshot[], cli: CliFlags, env: NodeJS.ProcessEnv): ConfigEntry {
  if (cli.booleans.has("compact") || cli.booleans.has("compact-mode")) {
    return { value: true, source: "CLI compact flag", precedence: 100 };
  }
  if (env.GROK_COMPACT_MODE) {
    return { value: truthy(env.GROK_COMPACT_MODE), source: "GROK_COMPACT_MODE", precedence: 90 };
  }
  return booleanEntry(files, ["ui.compact_mode", "ui.compact", "pager.compact"], false, "default");
}

function memoryState(files: ConfigFileSnapshot[], cli: CliFlags, env: NodeJS.ProcessEnv): ConfigEntry {
  if (cli.booleans.has("no-memory")) {
    return { value: "disabled", source: "CLI --no-memory", precedence: 100 };
  }
  if (cli.booleans.has("experimental-memory")) {
    return { value: "enabled", source: "CLI --experimental-memory", precedence: 100 };
  }
  if (env.GROK_MEMORY === "0") {
    return { value: "disabled", source: "GROK_MEMORY", precedence: 90 };
  }
  if (env.GROK_MEMORY === "1") {
    return { value: "enabled", source: "GROK_MEMORY", precedence: 90 };
  }
  const configured = booleanEntry(files, ["memory.enabled"], null, "unconfigured");
  return configured.value === null
    ? { value: "unknown", source: "unconfigured", precedence: 0 }
    : { value: configured.value ? "enabled" : "disabled", source: configured.source, precedence: configured.precedence };
}

function subagentState(files: ConfigFileSnapshot[], env: NodeJS.ProcessEnv): ConfigEntry {
  if (env.GROK_SUBAGENTS === "0") {
    return { value: false, source: "env", precedence: 90 };
  }
  if (env.GROK_SUBAGENTS === "1") {
    return { value: true, source: "env", precedence: 90 };
  }
  return booleanEntry(files, ["subagents.enabled"], true, "default");
}

function telemetryState(files: ConfigFileSnapshot[], env: NodeJS.ProcessEnv): ConfigEntry {
  if (env.GROK_TELEMETRY_ENABLED) {
    return { value: truthy(env.GROK_TELEMETRY_ENABLED), source: "GROK_TELEMETRY_ENABLED", precedence: 90 };
  }
  return booleanEntry(files, ["telemetry.enabled", "telemetry"], null, "unconfigured");
}

function stringEntry(
  files: ConfigFileSnapshot[],
  keys: string[],
  fallback: string,
  fallbackSource = "default"
): ConfigEntry & { value: string } {
  const found = configEntry(files, keys);
  return found && typeof found.value === "string"
    ? { ...found, value: redactDisplay(found.value, "") }
    : { value: fallback, source: fallbackSource, precedence: fallbackSource === "default" ? 0 : 90 };
}

function booleanEntry(
  files: ConfigFileSnapshot[],
  keys: string[],
  fallback: boolean | null,
  fallbackSource: string
): ConfigEntry & { value: boolean | null } {
  const found = configEntry(files, keys);
  return found && typeof found.value === "boolean"
    ? { ...found, value: found.value }
    : { value: fallback, source: fallbackSource, precedence: 0 };
}

function numberEntry(
  files: ConfigFileSnapshot[],
  keys: string[],
  fallback: number | null,
  fallbackSource: string
): ConfigEntry & { value: number | null } {
  const found = configEntry(files, keys);
  return found && typeof found.value === "number"
    ? { ...found, value: found.value }
    : { value: fallback, source: fallbackSource, precedence: 0 };
}

function arrayEntry(files: ConfigFileSnapshot[], keys: string[]): { value: unknown[]; source: string; precedence: number } {
  const found = configEntry(files, keys);
  return found && Array.isArray(found.value)
    ? { ...found, value: found.value.map((item) => typeof item === "string" ? redactDisplay(item, "") : item) }
    : { value: [], source: "unconfigured", precedence: 0 };
}

function configString(files: ConfigFileSnapshot[], keys: string[]): string | null {
  const found = configEntry(files, keys);
  return typeof found?.value === "string" ? found.value : null;
}

function configNumber(files: ConfigFileSnapshot[], keys: string[]): number | null {
  const found = configEntry(files, keys);
  return typeof found?.value === "number" ? found.value : null;
}

function configSource(files: ConfigFileSnapshot[], keys: string[]): string | null {
  return configEntry(files, keys)?.source ?? null;
}

function configEntry(files: ConfigFileSnapshot[], keys: string[]): ConfigEntry | null {
  const sorted = [...files].sort((left, right) => right.precedence - left.precedence);
  for (const file of sorted) {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(file.parsed.values, key)) {
        return {
          value: file.parsed.values[key] as string | number | boolean | null,
          source: file.label,
          precedence: file.precedence
        };
      }
    }
  }
  return null;
}

function customModelNames(files: ConfigFileSnapshot[]): string[] {
  return [...new Set(files.flatMap((file) =>
    file.parsed.sections.flatMap((section) =>
      section.startsWith("model.") ? [section.slice("model.".length)] : []
    )
  ))];
}

function ruleMetadata(
  path: string,
  filename: string,
  scope: ProjectRuleMetadata["scope"],
  precedence: number,
  repoRoot: string,
  ignoredPatterns: string[],
  home: string,
  warnings: string[]
): ProjectRuleMetadata {
  const ignored = scope !== "global" && isIgnored(path, repoRoot, ignoredPatterns);
  const stat = safeStat(path);
  let bytes: number | null = null;
  let tokenEstimate: number | null = null;
  let truncated = false;
  if (stat?.isFile()) {
    try {
      const content = readFileSync(path, "utf8");
      bytes = Buffer.byteLength(content, "utf8");
      tokenEstimate = Math.ceil(content.length / 4);
      truncated = content.length > PROJECT_RULE_MAX_CHARS;
    } catch {
      warnings.push(`Could not inspect project rules file ${displayPath(path, home)}.`);
    }
  }
  return {
    id: `rule:${scope}:${displayPath(path, home)}`,
    filename,
    path: displayPath(path, home),
    scope,
    precedence,
    exists: Boolean(stat?.isFile()),
    ignored,
    bytes,
    tokenEstimate,
    truncated,
    maxChars: PROJECT_RULE_MAX_CHARS,
    redacted: true
  };
}

function readGitignorePatterns(repoRoot: string): string[] {
  const path = join(repoRoot, ".gitignore");
  if (!existsSync(path)) {
    return [];
  }
  try {
    return readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
  } catch {
    return [];
  }
}

function isIgnored(path: string, repoRoot: string, patterns: string[]): boolean {
  const rel = relative(repoRoot, path).replaceAll("\\", "/");
  return patterns.some((pattern) => {
    const normalized = pattern.replace(/^\//, "").replace(/\/$/, "");
    if (!normalized) {
      return false;
    }
    if (normalized.includes("*")) {
      const regex = new RegExp(`^${normalized.split("*").map(escapeRegex).join(".*")}$`);
      return regex.test(rel) || regex.test(basename(path));
    }
    return rel === normalized || rel.startsWith(`${normalized}/`) || basename(path) === normalized;
  });
}

function featureDetails(path: string): string[] {
  const stat = safeStat(path);
  if (!stat) {
    return ["not configured"];
  }
  if (stat.isDirectory()) {
    return [`${safeReadDir(path).length} entries`];
  }
  return [`${stat.size} bytes`];
}

function sandboxFeatureDetails(path: string, home: string): string[] {
  const details = featureDetails(path);
  const stat = safeStat(path);
  if (stat && !stat.isDirectory()) {
    details.push(...sandboxConfigDetails(path, home));
  }
  details.push(sandboxEventLogDetail(home));
  return details;
}

function sandboxConfigDetails(path: string, home: string): string[] {
  try {
    const parsed = parseConfigOverviewToml(readFileSync(path, "utf8"));
    const entries = Object.entries(parsed.values);
    const profiles = parsed.sections
      .filter((section) => section.startsWith("profile.") || section.startsWith("profiles."))
      .map((section) => section.split(".").slice(1).join("."))
      .filter(Boolean);
    const profileDetails = profiles.slice(0, 6).map((profile) => {
      const prefix = `profiles.${profile}.`;
      const alternatePrefix = `profile.${profile}.`;
      const profileEntries = entries.filter(([key]) =>
        key.startsWith(prefix) || key.startsWith(alternatePrefix)
      );
      const network = profileEntries.find(([key]) => key.toLowerCase().includes("network"));
      const sensitive = profileEntries.filter(([key]) => sandboxSensitivePathKey(key)).length;
      const suffix = [
        `${profileEntries.length} fields`,
        network ? `network ${formatSandboxValue(network[1], home)}` : "",
        sensitive > 0 ? `${sensitive} sensitive path fields` : ""
      ].filter(Boolean).join(", ");
      return `profile ${redactDisplay(profile, home)}: ${suffix}`;
    });
    const networkDetails = entries
      .filter(([key]) => key.toLowerCase().includes("network"))
      .slice(0, 6)
      .map(([key, value]) => `network ${redactDisplay(key, home)}: ${formatSandboxValue(value, home)}`);
    const sensitiveDetails = entries
      .filter(([key]) => sandboxSensitivePathKey(key))
      .slice(0, 6)
      .map(([key, value]) => `sensitive path ${redactDisplay(key, home)}: ${formatSandboxValue(value, home)}`);
    const fieldDetails = entries
      .filter(([key]) =>
        !key.toLowerCase().includes("network") &&
        !sandboxSensitivePathKey(key)
      )
      .slice(0, 6)
      .map(([key, value]) => `field ${redactDisplay(key, home)}: ${formatSandboxValue(value, home)}`);
    return [...profileDetails, ...networkDetails, ...sensitiveDetails, ...fieldDetails];
  } catch {
    return ["sandbox config unreadable"];
  }
}

function sandboxSensitivePathKey(key: string): boolean {
  return /sensitive|protect|private|read.?only|deny.?path|allow.?path/i.test(key);
}

function formatSandboxValue(value: unknown, home: string): string {
  const raw = Array.isArray(value)
    ? value.map((item) => formatSandboxValue(item, home)).join(", ")
    : String(value);
  const redacted = redactDisplay(raw, home);
  return redacted.length > 160 ? `${redacted.slice(0, 157)}...` : redacted;
}

function sandboxEventLogDetail(home: string): string {
  if (!home) {
    return "event log: home unavailable";
  }
  const path = join(home, ".grok", "sandbox-events.jsonl");
  if (!existsSync(path)) {
    return "event log: missing";
  }
  try {
    const lines = readFileSync(path, "utf8").split(/\r?\n/).filter((line) => line.trim());
    const summary = lines.reduce((current, line) => {
      const parsed = parseSandboxEventLine(line);
      return {
        violations: current.violations + (parsed.violation ? 1 : 0),
        lastEventAt: parsed.timestamp ?? current.lastEventAt
      };
    }, { violations: 0, lastEventAt: null as string | null });
    return [
      `event log ${displayPath(path, home)}:`,
      `${lines.length} entries,`,
      `${summary.violations} violations`,
      summary.lastEventAt ? `last ${redactDisplay(summary.lastEventAt, home)}` : ""
    ].filter(Boolean).join(" ");
  } catch {
    return `event log ${displayPath(path, home)}: unreadable`;
  }
}

function parseSandboxEventLine(line: string): { violation: boolean; timestamp: string | null } {
  try {
    const event = JSON.parse(line) as unknown;
    if (!event || typeof event !== "object") {
      return { violation: /violation|denied|blocked/i.test(line), timestamp: null };
    }
    const record = event as Record<string, unknown>;
    const text = JSON.stringify(redactSecrets(record));
    return {
      violation: /violation|denied|blocked/i.test(text),
      timestamp: typeof record.timestamp === "string"
        ? record.timestamp
        : typeof record.time === "string"
          ? record.time
          : null
    };
  } catch {
    return { violation: /violation|denied|blocked/i.test(line), timestamp: null };
  }
}

function mergeModels(modelsToMerge: ModelMetadata[]): ModelMetadata[] {
  const byId = new Map<string, ModelMetadata>();
  for (const model of modelsToMerge) {
    byId.set(model.id, { ...byId.get(model.id), ...model });
  }
  return [...byId.values()];
}

function builtInModel(id: string, label: string, provider: string, contextWindow: number): ModelMetadata {
  return {
    id,
    label,
    provider,
    model: id,
    builtIn: true,
    active: false,
    source: "built-in",
    contextWindow,
    redacted: true,
    supportsSwitch: false,
    switchAction: "fail-closed",
    details: {}
  };
}

function setting(
  id: string,
  label: string,
  category: ConfigSettingCategory,
  value: string | number | boolean | null,
  source: string,
  precedence: number,
  details: string[]
): EffectiveConfigSetting {
  return {
    id,
    label,
    category,
    value: typeof value === "string" ? redactDisplay(value, "") : value,
    source,
    precedence,
    redacted: true,
    details: details.map((detail) => redactDisplay(detail, ""))
  };
}

function authMethod(
  id: string,
  label: string,
  status: AuthMethodMetadata["status"],
  source: string,
  details: string[]
): AuthMethodMetadata {
  return {
    id,
    label,
    status,
    source,
    redacted: true,
    details
  };
}

function terminal(
  id: string,
  label: string,
  status: TerminalSupportMetadata["status"],
  source: string,
  details: string[]
): TerminalSupportMetadata {
  return {
    id,
    label,
    status,
    source,
    details
  };
}

function normalizeTheme(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function truthy(value: string): boolean {
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function stripTomlComment(value: string): string {
  let quoted = false;
  let quote = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if ((char === "\"" || char === "'") && (!quoted || quote === char)) {
      quoted = !quoted;
      quote = quoted ? char : "";
    }
    if (char === "#" && !quoted) {
      return value.slice(0, index);
    }
  }
  return value;
}

function splitTomlAssignment(value: string): [string, string] | null {
  const index = findTopLevelSeparator(value, "=");
  if (index < 1) {
    return null;
  }
  return [unquoteTomlKey(value.slice(0, index)), value.slice(index + 1).trim()];
}

function splitTomlPath(value: string): string[] {
  return splitTopLevel(value, ".").map(unquoteTomlKey);
}

function parseTomlValue(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed.startsWith("\"") || trimmed.startsWith("'")) {
    throw new Error("unterminated string");
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    return inner ? splitTopLevel(inner, ",").map(parseTomlValue) : [];
  }
  return trimmed;
}

function splitTopLevel(value: string, separator: string): string[] {
  const parts: string[] = [];
  let start = 0;
  while (true) {
    const index = findTopLevelSeparator(value, separator, start);
    if (index < 0) {
      parts.push(value.slice(start).trim());
      return parts;
    }
    parts.push(value.slice(start, index).trim());
    start = index + separator.length;
  }
}

function findTopLevelSeparator(value: string, separator: string, offset = 0): number {
  let quoted = false;
  let quote = "";
  let depth = 0;
  for (let index = offset; index < value.length; index += 1) {
    const char = value[index];
    if ((char === "\"" || char === "'") && (!quoted || quote === char)) {
      quoted = !quoted;
      quote = quoted ? char : "";
      continue;
    }
    if (!quoted && (char === "[" || char === "{")) {
      depth += 1;
      continue;
    }
    if (!quoted && (char === "]" || char === "}")) {
      depth -= 1;
      continue;
    }
    if (!quoted && depth === 0 && value.startsWith(separator, index)) {
      return index;
    }
  }
  return -1;
}

function unquoteTomlKey(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return String(parseTomlValue(trimmed));
  }
  return trimmed;
}

function findRepoRoot(workspace: string): string {
  let current = resolve(workspace);
  while (true) {
    if (existsSync(join(current, ".git"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return resolve(workspace);
    }
    current = parent;
  }
}

function directoriesFromRoot(root: string, workspace: string): string[] {
  const resolvedRoot = resolve(root);
  const directories: string[] = [];
  let current = resolve(workspace);
  while (current !== resolvedRoot) {
    directories.unshift(current);
    current = dirname(current);
  }
  directories.unshift(resolvedRoot);
  return directories;
}

function safeStat(path: string) {
  try {
    return statSync(path);
  } catch {
    return null;
  }
}

function safeReadDir(path: string): string[] {
  return readdirSync(path);
}

function displayPath(path: string, home: string): string {
  return home && path.startsWith(home) ? `~${path.slice(home.length)}` : path;
}

function redactDisplay(value: string, home: string): string {
  const withoutHome = home ? value.replaceAll(home, "~") : value;
  return redactSecrets(withoutHome);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
