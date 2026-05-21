import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type { AgenCopeConfig } from "./config";
import { redactSecrets } from "./config";

export const AGENCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION = 1;

export type HookPluginScope = "user" | "project" | "cli" | "installed" | "config" | "plugin";
export type HookPluginTrust = "trusted" | "untrusted" | "unknown";
export type HookTransport = "command" | "http" | "unknown";
export type HookPluginActionPolicy = "fail-closed";

export interface HookMetadata {
  id: string;
  event: string;
  matcher: string | null;
  transport: HookTransport;
  command: string | null;
  url: string | null;
  timeoutSec: number | null;
  source: HookPluginScope;
  sourcePath: string;
  trusted: boolean;
  enabled: boolean;
  status: "enabled" | "disabled";
  lastResult: string | null;
  pluginName: string | null;
  redacted: boolean;
  failurePolicy: "fail-open-except-explicit-deny";
  stdinEnvelope: string;
  stdoutDecision: string;
  exitCodeBehavior: string;
  failOpenBehavior: string;
  reloadState: string;
  trustState: string;
}

export interface PluginMetadata {
  id: string;
  name: string;
  version: string | null;
  description: string | null;
  scope: HookPluginScope;
  path: string;
  enabled: boolean;
  trust: HookPluginTrust;
  trustRequired: boolean;
  skills: string[];
  agents: string[];
  hooks: string[];
  mcpServers: string[];
  lspServers: string[];
  conflicts: string[];
  source: string;
}

export interface MarketplaceSourceMetadata {
  name: string;
  type: "git" | "path" | "unknown";
  location: string;
  sourcePath: string;
  autoUpdate: boolean | null;
}

export type MarketplaceStateKind =
  | "unavailable"
  | "offline"
  | "duplicate_plugin"
  | "unsigned_or_untrusted"
  | "version_mismatch"
  | "update_conflict";

export interface MarketplaceStateMetadata {
  id: string;
  state: MarketplaceStateKind;
  severity: "info" | "warning" | "blocked";
  summary: string;
  pluginName: string | null;
  source: string | null;
}

export interface HookPluginSettingsSnapshot {
  pluginsUiEnabled: boolean;
  disabledPlugins: string[];
  extraPluginPaths: string[];
  cliPluginDirs: string[];
  configSources: string[];
}

export interface HookPluginApiSnapshot {
  schemaVersion: number;
  hooks: HookMetadata[];
  plugins: PluginMetadata[];
  marketplaceSources: MarketplaceSourceMetadata[];
  marketplaceStates: MarketplaceStateMetadata[];
  settings: HookPluginSettingsSnapshot;
  actions: {
    reloadHooks: HookPluginActionPolicy;
    addHook: HookPluginActionPolicy;
    removeHook: HookPluginActionPolicy;
    enablePlugin: HookPluginActionPolicy;
    disablePlugin: HookPluginActionPolicy;
    trustPlugin: HookPluginActionPolicy;
    untrustPlugin: HookPluginActionPolicy;
    installPlugin: HookPluginActionPolicy;
    updatePlugin: HookPluginActionPolicy;
    uninstallPlugin: HookPluginActionPolicy;
    reloadPlugins: HookPluginActionPolicy;
  };
  warnings: string[];
}

interface PluginConfig {
  paths: string[];
  disabled: string[];
  marketplaceSources: MarketplaceSourceMetadata[];
  configSources: string[];
}

interface PluginDiscovery {
  plugins: PluginMetadata[];
  hooks: HookMetadata[];
  warnings: string[];
}

export function inspectHooksPlugins(
  config: AgenCopeConfig,
  env: NodeJS.ProcessEnv = process.env
): HookPluginApiSnapshot {
  const home = env.HOME || env.USERPROFILE || "";
  const warnings: string[] = [];
  const pluginConfig = readPluginConfig(config.workspace, home, warnings);
  const pagerSettings = readPagerSettings(home, warnings);
  const cliPluginDirs = pluginDirsFromArgs(config.grokArgs).map((path) => normalizePath(path, home));
  const disabledPlugins = new Set(pluginConfig.disabled);
  const discoveries = [
    ...pluginRoots(home, config.workspace, pluginConfig.paths, cliPluginDirs, warnings)
      .flatMap((root) => discoverPluginsFromRoot(root, disabledPlugins)),
    ...(home ? discoverInstalledPlugins(home, disabledPlugins, warnings) : [])
  ];
  const discoveredPlugins = discoveries.flatMap((discovery) => discovery.plugins);
  const plugins = uniquePlugins(discoveredPlugins);
  const hooks = [
    ...discoverStandaloneHooks(home, config.workspace, warnings),
    ...discoveries.flatMap((discovery) => discovery.hooks)
  ];

  return {
    schemaVersion: AGENCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION,
    hooks,
    plugins,
    marketplaceSources: pluginConfig.marketplaceSources,
    marketplaceStates: marketplaceStatesFor(pluginConfig.marketplaceSources, discoveredPlugins),
    settings: {
      pluginsUiEnabled: !pagerSettings.disablePlugins,
      disabledPlugins: [...disabledPlugins],
      extraPluginPaths: pluginConfig.paths.map((path) => displayPath(path, home)),
      cliPluginDirs: cliPluginDirs.map((path) => displayPath(path, home)),
      configSources: pluginConfig.configSources.map((path) => displayPath(path, home))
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
    warnings: [...warnings, ...discoveries.flatMap((discovery) => discovery.warnings)]
  };
}

function applyPluginsAssignment(config: PluginConfig, key: string, parsed: unknown): void {
  if (key === "paths" && Array.isArray(parsed)) {
    config.paths.push(...parsed.filter((entry): entry is string => typeof entry === "string"));
    return;
  }
  if (key === "disabled" && Array.isArray(parsed)) {
    config.disabled.push(...parsed.filter((entry): entry is string => typeof entry === "string"));
  }
}

function applyMarketplaceAssignment(
  current: Partial<MarketplaceSourceMetadata>,
  key: string,
  parsed: unknown
): void {
  if (key === "name" && typeof parsed === "string") {
    current.name = parsed;
    return;
  }
  if ((key === "git" || key === "path") && typeof parsed === "string") {
    current.type = key;
    current.location = redactLocation(parsed);
    return;
  }
  if (key === "auto_update" && typeof parsed === "boolean") {
    current.autoUpdate = parsed;
  }
}

export function parseHookPluginToml(
  value: string,
  sourcePath = "config.toml"
): PluginConfig {
  const config: PluginConfig = {
    paths: [],
    disabled: [],
    marketplaceSources: [],
    configSources: [sourcePath]
  };
  let section: "plugins" | "marketplace" | null = null;
  let currentMarketplace: Partial<MarketplaceSourceMetadata> | null = null;

  const flushMarketplace = () => {
    if (!currentMarketplace) {
      return;
    }
    config.marketplaceSources.push({
      name: currentMarketplace.name ?? "unnamed",
      type: currentMarketplace.type ?? "unknown",
      location: currentMarketplace.location ?? "",
      sourcePath,
      autoUpdate: currentMarketplace.autoUpdate ?? null
    });
    currentMarketplace = null;
  };

  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    if (line === "[plugins]") {
      flushMarketplace();
      section = "plugins";
      continue;
    }
    if (line === "[[marketplace.sources]]") {
      flushMarketplace();
      section = "marketplace";
      currentMarketplace = {};
      continue;
    }
    const assignment = splitTomlAssignment(line);
    if (!assignment) {
      continue;
    }
    const [key, rawValue] = assignment;
    const parsed = parseTomlValue(rawValue);
    if (section === "plugins") {
      applyPluginsAssignment(config, key, parsed);
    } else if (section === "marketplace" && currentMarketplace) {
      applyMarketplaceAssignment(currentMarketplace, key, parsed);
    }
  }
  flushMarketplace();
  return config;
}

function readPluginConfig(workspace: string, home: string, warnings: string[]): PluginConfig {
  const combined: PluginConfig = { paths: [], disabled: [], marketplaceSources: [], configSources: [] };
  for (const path of pluginConfigPaths(workspace, home)) {
    if (!existsSync(path)) {
      continue;
    }
    const text = safeReadText(path, warnings);
    if (text === null) {
      continue;
    }
    const parsed = parseHookPluginToml(text, path);
    combined.paths.push(...parsed.paths.map((entry) => normalizePath(entry, home)));
    combined.disabled.push(...parsed.disabled);
    combined.marketplaceSources.push(...parsed.marketplaceSources);
    combined.configSources.push(path);
  }
  for (const path of settingsPaths(home)) {
    const settings = safeReadJson(path, warnings);
    if (!settings) {
      continue;
    }
    combined.marketplaceSources.push(...marketplacesFromSettings(settings, path));
    combined.configSources.push(path);
  }
  return combined;
}

function readPagerSettings(home: string, warnings: string[]): { disablePlugins: boolean } {
  const path = home ? join(home, ".grok", "pager.toml") : "";
  if (!path || !existsSync(path)) {
    return { disablePlugins: false };
  }
  const text = safeReadText(path, warnings);
  return { disablePlugins: text ? /\bdisable_plugins\s*=\s*true\b/.test(text) : false };
}

function pluginConfigPaths(workspace: string, home: string): string[] {
  return [
    ...(home ? [join(home, ".grok", "config.toml")] : []),
    ...directoriesFromRoot(findRepoRoot(workspace), workspace)
      .map((directory) => join(directory, ".grok", "config.toml"))
  ];
}

function settingsPaths(home: string): string[] {
  return home
    ? [join(home, ".grok", "settings.json"), join(home, ".claude", "settings.json")]
    : [];
}

function pluginRoots(
  home: string,
  workspace: string,
  extraPaths: string[],
  cliPluginDirs: string[],
  warnings: string[]
): Array<{ path: string; scope: HookPluginScope; source: string }> {
  const roots = [
    { path: join(workspace, ".grok", "plugins"), scope: "project" as const, source: "project .grok/plugins" },
    ...(home ? [
      { path: join(home, ".grok", "plugins"), scope: "user" as const, source: "user .grok/plugins" },
      { path: join(home, ".claude", "plugins"), scope: "user" as const, source: "Claude-compatible user plugins" }
    ] : []),
    ...extraPaths.map((path) => ({ path, scope: "config" as const, source: "config [plugins].paths" })),
    ...cliPluginDirs.map((path) => ({ path, scope: "cli" as const, source: "--plugin-dir" }))
  ];
  return roots.filter((root) => {
    if (!existsSync(root.path)) {
      return false;
    }
    if (!safeStat(root.path, warnings)?.isDirectory()) {
      warnings.push(`Plugin path is not a directory: ${displayPath(root.path, home)}`);
      return false;
    }
    return true;
  });
}

function discoverInstalledPlugins(
  home: string,
  disabledPlugins: Set<string>,
  warnings: string[]
): PluginDiscovery[] {
  const root = join(home, ".grok", "installed-plugins");
  if (!existsSync(root)) {
    return [];
  }
  void safeReadJson(join(root, "registry.json"), warnings);
  return discoverPluginsFromRoot({
    path: root,
    scope: "installed",
    source: "installed plugin registry"
  }, disabledPlugins);
}

function discoverPluginsFromRoot(
  root: { path: string; scope: HookPluginScope; source: string },
  disabledPlugins: Set<string>
): PluginDiscovery[] {
  const warnings: string[] = [];
  const direct = pluginFromDirectory(root.path, root.scope, root.source, disabledPlugins, warnings);
  if (direct) {
    return [direct];
  }
  return safeReadDir(root.path, warnings)
    .map((entry) => join(root.path, entry))
    .filter((path) => safeStat(path, warnings)?.isDirectory())
    .map((path) => pluginFromDirectory(path, root.scope, root.source, disabledPlugins, warnings))
    .filter((entry): entry is PluginDiscovery => Boolean(entry));
}

function pluginFromDirectory(
  path: string,
  scope: HookPluginScope,
  source: string,
  disabledPlugins: Set<string>,
  warnings: string[]
): PluginDiscovery | null {
  if (!looksLikePlugin(path)) {
    return null;
  }
  const manifest = readPluginManifest(path, warnings);
  const name = stringValue(manifest?.name) ?? basename(path);
  const version = stringValue(manifest?.version);
  const pluginId = `${scope}:${basename(path)}:${name}`;
  const hookFiles = hookJsonFiles(join(path, "hooks"), warnings);
  const hooks = hookFiles.flatMap((file) =>
    hooksFromJsonFile(file, scope, scope !== "project", name, warnings)
  );
  const skills = componentNames(join(path, "skills"), "SKILL.md", warnings);
  const agents = componentNames(join(path, "agents"), ".md", warnings);
  const mcpServers = namesFromComponentConfig(join(path, ".mcp.json"), "mcpServers", warnings);
  const lspServers = namesFromComponentConfig(join(path, ".lsp.json"), "lspServers", warnings);
  const enabled = !disabledPlugins.has(pluginId) && !disabledPlugins.has(name) && !disabledPlugins.has(basename(path));
  const trust = scope === "project" ? "untrusted" : "unknown";
  return {
    plugins: [{
      id: pluginId,
      name,
      version: version ?? null,
      description: stringValue(manifest?.description) ?? null,
      scope,
      path: displayPath(path),
      enabled,
      trust,
      trustRequired: hooks.length > 0 || mcpServers.length > 0,
      skills,
      agents,
      hooks: [...new Set(hooks.map((hook) => hook.event))],
      mcpServers,
      lspServers,
      conflicts: [],
      source
    }],
    hooks,
    warnings
  };
}

function discoverStandaloneHooks(
  home: string,
  workspace: string,
  warnings: string[]
): HookMetadata[] {
  return [
    ...(home ? hookJsonFiles(join(home, ".grok", "hooks"), warnings)
      .flatMap((path) => hooksFromJsonFile(path, "user", true, null, warnings)) : []),
    ...(home ? hooksFromSettings(join(home, ".claude", "settings.json"), "user", true, warnings) : []),
    ...hookJsonFiles(join(workspace, ".grok", "hooks"), warnings)
      .flatMap((path) => hooksFromJsonFile(path, "project", false, null, warnings)),
    ...hooksFromSettings(join(workspace, ".claude", "settings.json"), "project", false, warnings)
  ];
}

function hooksFromSettings(
  path: string,
  scope: HookPluginScope,
  trusted: boolean,
  warnings: string[]
): HookMetadata[] {
  const settings = safeReadJson(path, warnings);
  const hooks = settings && isRecord(settings.hooks) ? { hooks: settings.hooks } : null;
  return hooks ? hooksFromRecord(hooks, path, scope, trusted, null, warnings) : [];
}

function hooksFromJsonFile(
  path: string,
  scope: HookPluginScope,
  trusted: boolean,
  pluginName: string | null,
  warnings: string[]
): HookMetadata[] {
  const json = safeReadJson(path, warnings);
  return json ? hooksFromRecord(json, path, scope, trusted, pluginName, warnings) : [];
}

function hooksFromRecord(
  value: unknown,
  sourcePath: string,
  scope: HookPluginScope,
  trusted: boolean,
  pluginName: string | null,
  warnings: string[]
): HookMetadata[] {
  const root = isRecord(value) && isRecord(value.hooks) ? value.hooks : null;
  if (!root) {
    warnings.push(`Hook file has no hooks object: ${sourcePath}`);
    return [];
  }
  const hooks: HookMetadata[] = [];
  for (const [event, groups] of Object.entries(root)) {
    if (!Array.isArray(groups)) {
      warnings.push(`Hook event ${event} is not a list in ${sourcePath}`);
      continue;
    }
    for (const [groupIndex, group] of groups.entries()) {
      const matcher = isRecord(group) && typeof group.matcher === "string" ? group.matcher : null;
      const entries = isRecord(group) && Array.isArray(group.hooks) ? group.hooks : [];
      for (const [hookIndex, entry] of entries.entries()) {
        if (!isRecord(entry)) {
          continue;
        }
        const type = entry.type === "command" || entry.type === "http" ? entry.type : "unknown";
        const command = typeof entry.command === "string" ? redactLocation(entry.command) : null;
        const url = typeof entry.url === "string" ? redactLocation(entry.url) : null;
        hooks.push({
          id: `${sourcePath}:${event}:${groupIndex}:${hookIndex}`,
          event,
          matcher,
          transport: type,
          command,
          url,
          timeoutSec: typeof entry.timeout === "number" && Number.isFinite(entry.timeout)
            ? entry.timeout
            : null,
          source: scope,
          sourcePath: displayPath(sourcePath),
          trusted,
          enabled: entry.enabled !== false,
          status: entry.enabled === false ? "disabled" : "enabled",
          lastResult: null,
          pluginName,
          redacted: command === "[redacted]" || url === "[redacted]" || command?.includes("redacted") === true || url?.includes("redacted") === true,
          failurePolicy: "fail-open-except-explicit-deny",
          stdinEnvelope: type === "http" ? "full hook event JSON POST body" : "full hook event JSON on stdin",
          stdoutDecision: stdoutDecisionForHook(event),
          exitCodeBehavior: exitCodeBehaviorForHook(event),
          failOpenBehavior: "timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies",
          reloadState: "manual reload available; AgenCope reload control fails closed",
          trustState: trusted ? "trusted" : "requires project trust"
        });
      }
    }
  }
  return hooks;
}

function stdoutDecisionForHook(eventName: string): string {
  return eventName === "PreToolUse"
    ? "stdout JSON allow/deny decision is respected"
    : "stdout is ignored for passive hooks";
}

function exitCodeBehaviorForHook(eventName: string): string {
  return eventName === "PreToolUse"
    ? "0 allows; 2 denies; other nonzero exits fail open"
    : "0 records success; nonzero exits fail open";
}

function marketplacesFromSettings(value: unknown, sourcePath: string): MarketplaceSourceMetadata[] {
  const root = isRecord(value) && isRecord(value.extraKnownMarketplaces)
    ? value.extraKnownMarketplaces
    : {};
  return Object.entries(root).map(([name, entry]) => {
    const source = isRecord(entry) && isRecord(entry.source) ? entry.source : {};
    const rawType = stringValue(source.source);
    const rawLocation = stringValue(source.url) ?? stringValue(source.path);
    return {
      name,
      type: rawType === "git" || rawType === "path" ? rawType : "unknown",
      location: rawLocation ? redactLocation(rawLocation) : "",
      sourcePath,
      autoUpdate: isRecord(entry) && typeof entry.autoUpdate === "boolean" ? entry.autoUpdate : null
    };
  });
}

function readPluginManifest(path: string, warnings: string[]): Record<string, unknown> | null {
  for (const candidate of [
    join(path, ".codex-plugin", "plugin.json"),
    join(path, ".claude-plugin", "plugin.json"),
    join(path, "plugin.json"),
    join(path, "package.json")
  ]) {
    const manifest = safeReadJson(candidate, warnings);
    if (manifest) {
      return manifest;
    }
  }
  return null;
}

function looksLikePlugin(path: string): boolean {
  return [
    join(path, ".codex-plugin", "plugin.json"),
    join(path, ".claude-plugin", "plugin.json"),
    join(path, "plugin.json"),
    join(path, "package.json"),
    join(path, "skills"),
    join(path, "agents"),
    join(path, "hooks"),
    join(path, ".mcp.json"),
    join(path, ".lsp.json")
  ].some((candidate) => existsSync(candidate));
}

function hookJsonFiles(path: string, warnings: string[]): string[] {
  if (!existsSync(path)) {
    return [];
  }
  return safeReadDir(path, warnings)
    .filter((entry) => entry.endsWith(".json"))
    .map((entry) => join(path, entry));
}

function componentNames(path: string, marker: "SKILL.md" | ".md", warnings: string[]): string[] {
  if (!existsSync(path)) {
    return [];
  }
  return safeReadDir(path, warnings)
    .flatMap((entry) => {
      const fullPath = join(path, entry);
      const stat = safeStat(fullPath, warnings);
      if (stat?.isDirectory() && marker === "SKILL.md" && existsSync(join(fullPath, marker))) {
        return [entry];
      }
      if (stat?.isFile() && marker === ".md" && entry.endsWith(marker)) {
        return [entry.replace(/\.md$/, "")];
      }
      return [];
    });
}

function namesFromComponentConfig(path: string, key: string, warnings: string[]): string[] {
  const json = safeReadJson(path, warnings);
  if (!json) {
    return [];
  }
  const entries = isRecord(json[key]) ? Object.keys(json[key]) : Array.isArray(json[key])
    ? json[key].flatMap((entry) => isRecord(entry) && typeof entry.name === "string" ? [entry.name] : [])
    : [];
  return entries;
}

function uniquePlugins(plugins: PluginMetadata[]): PluginMetadata[] {
  const byId = new Map<string, PluginMetadata>();
  for (const plugin of plugins) {
    byId.set(plugin.id, plugin);
  }
  return [...byId.values()];
}

function noSourcesState(sources: MarketplaceSourceMetadata[]): MarketplaceStateMetadata[] {
  if (sources.length > 0) {
    return [];
  }
  return [{
    id: "marketplace-unavailable:none",
    state: "unavailable",
    severity: "warning",
    summary: "No marketplace sources are configured.",
    pluginName: null,
    source: null
  }];
}

function sourceStates(source: MarketplaceSourceMetadata): MarketplaceStateMetadata[] {
  const states: MarketplaceStateMetadata[] = [];
  if (source.type === "unknown" || source.location.length === 0) {
    states.push({
      id: `marketplace-unavailable:${source.name}`,
      state: "unavailable",
      severity: "warning",
      summary: `Marketplace source ${source.name} is unavailable or incomplete.`,
      pluginName: null,
      source: source.name
    });
  }
  if (source.type === "git") {
    states.push({
      id: `marketplace-offline:${source.name}`,
      state: "offline",
      severity: "info",
      summary: `Marketplace source ${source.name} is remote; AgenCope keeps network refresh fail-closed in metadata mode.`,
      pluginName: null,
      source: source.name
    });
  }
  return states;
}

function untrustedPluginState(plugin: PluginMetadata): MarketplaceStateMetadata | null {
  if (!plugin.trustRequired || plugin.trust === "trusted") {
    return null;
  }
  return {
    id: `unsigned-or-untrusted:${plugin.id}`,
    state: "unsigned_or_untrusted",
    severity: "blocked",
    summary: `${plugin.name} has executable components and is not trusted.`,
    pluginName: plugin.name,
    source: plugin.source
  };
}

function duplicatePluginStates(plugins: PluginMetadata[]): MarketplaceStateMetadata[] {
  const byName = new Map<string, PluginMetadata[]>();
  for (const plugin of plugins) {
    const key = plugin.name.toLowerCase();
    byName.set(key, [...(byName.get(key) ?? []), plugin]);
  }
  const states: MarketplaceStateMetadata[] = [];
  for (const duplicates of byName.values()) {
    if (duplicates.length < 2) {
      continue;
    }
    const [first] = duplicates;
    const locations = duplicates.map((plugin) => plugin.source).join(", ");
    states.push({
      id: `duplicate-plugin:${first.name}`,
      state: "duplicate_plugin",
      severity: "warning",
      summary: `${first.name} is discovered from multiple plugin sources: ${locations}.`,
      pluginName: first.name,
      source: locations
    });
    states.push({
      id: `update-conflict:${first.name}`,
      state: "update_conflict",
      severity: "blocked",
      summary: `${first.name} has multiple installed candidates; update actions stay fail-closed.`,
      pluginName: first.name,
      source: locations
    });
    const versions = new Set(duplicates.map((plugin) => plugin.version).filter(Boolean));
    if (versions.size > 1) {
      states.push({
        id: `version-mismatch:${first.name}`,
        state: "version_mismatch",
        severity: "warning",
        summary: `${first.name} has conflicting versions: ${[...versions].join(", ")}.`,
        pluginName: first.name,
        source: locations
      });
    }
  }
  return states;
}

function marketplaceStatesFor(
  sources: MarketplaceSourceMetadata[],
  plugins: PluginMetadata[]
): MarketplaceStateMetadata[] {
  return [
    ...noSourcesState(sources),
    ...sources.flatMap(sourceStates),
    ...plugins.map(untrustedPluginState).filter((state): state is MarketplaceStateMetadata => state !== null),
    ...duplicatePluginStates(plugins)
  ];
}

function pluginDirsFromArgs(args: string[]): string[] {
  const dirs: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--plugin-dir" && args[index + 1]) {
      dirs.push(args[index + 1]);
      index += 1;
    }
  }
  return dirs;
}

function normalizePath(path: string, home: string): string {
  if (path.startsWith("~/") && home) {
    return join(home, path.slice(2));
  }
  return resolve(path);
}

function safeReadText(path: string, warnings: string[]): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    warnings.push(`Could not read ${path}.`);
    return null;
  }
}

function safeReadJson(path: string, warnings: string[]): Record<string, unknown> | null {
  if (!existsSync(path)) {
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    return isRecord(parsed) ? parsed : null;
  } catch {
    warnings.push(`Could not parse JSON metadata: ${path}`);
    return null;
  }
}

function safeReadDir(path: string, warnings: string[]): string[] {
  try {
    return readdirSync(path);
  } catch {
    warnings.push(`Could not list directory: ${path}`);
    return [];
  }
}

function safeStat(path: string, warnings: string[]): ReturnType<typeof statSync> | null {
  try {
    return statSync(path);
  } catch {
    warnings.push(`Could not inspect path: ${path}`);
    return null;
  }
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

function stripTomlComment(value: string): string {
  let quoted = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "\"") {
      quoted = !quoted;
      continue;
    }
    if (char === "#" && !quoted) {
      return value.slice(0, index);
    }
  }
  return value;
}

function splitTomlAssignment(value: string): [string, string] | null {
  const index = value.indexOf("=");
  return index < 0 ? null : [value.slice(0, index).trim(), value.slice(index + 1).trim()];
}

function parseTomlValue(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    return inner
      ? inner.split(",").map((entry) => parseTomlValue(entry.trim()))
      : [];
  }
  if ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  return trimmed;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function redactLocation(value: string): string {
  try {
    const parsed = new URL(value);
    if (parsed.username || parsed.password) {
      parsed.username = "redacted";
      parsed.password = "redacted";
    }
    return redactSecrets(parsed.toString());
  } catch {
    return redactSecrets(value);
  }
}

function displayPath(path: string, home = process.env.HOME || process.env.USERPROFILE || ""): string {
  return home && path.startsWith(home) ? `~${path.slice(home.length)}` : path;
}
