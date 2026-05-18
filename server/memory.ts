import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import type { Dirent, Stats } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { redactSecrets, type AgentScopeConfig } from "./config";

export const AGENTSCOPE_MEMORY_API_SCHEMA_VERSION = 1;
export const MEMORY_PREVIEW_MAX_BYTES = 12 * 1024;

export type MemoryStatus = "enabled" | "disabled" | "unknown";
export type MemoryItemKind = "global" | "workspace" | "sessions" | "index";
export type MemoryActionPolicy = "fail-closed";
export type MemoryPreviewPolicy = "redacted-preview";

export interface MemoryMetadataItem {
  id: string;
  kind: MemoryItemKind;
  scope: string;
  title: string;
  path: string;
  exists: boolean;
  bytes: number | null;
  modifiedAt: string | null;
  entries: number | null;
  redacted: true;
  previewAvailable: boolean;
  stale: boolean;
  staleReason: string | null;
}

export interface MemorySettingsSnapshot {
  env: "enabled" | "disabled" | "unset";
  cli: "enabled" | "disabled" | "unset";
  configEnabled: boolean | null;
  watcherEnabled: boolean | null;
  initialInjectionEnabled: boolean | null;
  searchMaxResults: number | null;
  retentionDays: number | null;
  configSources: string[];
}

export type MemoryStaleIndexState = "current" | "stale" | "missing" | "unknown";

export interface MemoryStateSnapshot {
  disabledByPolicy: boolean;
  disabledByPolicyReasons: string[];
  retention: "configured" | "default" | "unknown";
  retentionDays: number | null;
  staleIndex: MemoryStaleIndexState;
}

export interface MemoryApiSnapshot {
  schemaVersion: number;
  enabled: boolean;
  status: MemoryStatus;
  root: string | null;
  enabledReasons: string[];
  disabledReasons: string[];
  warnings: string[];
  settings: MemorySettingsSnapshot;
  states: MemoryStateSnapshot;
  items: MemoryMetadataItem[];
  actions: {
    open: MemoryPreviewPolicy;
    preview: MemoryPreviewPolicy;
    edit: MemoryActionPolicy;
    delete: MemoryActionPolicy;
    search: "metadata-only";
    clear: MemoryActionPolicy;
    export: "metadata-json";
    import: MemoryActionPolicy;
    rebuildIndex: MemoryActionPolicy;
  };
}

export interface MemoryPreviewApiResponse {
  schemaVersion: number;
  itemId: string;
  title: string;
  sourcePath: string;
  content: string;
  redacted: boolean;
  truncated: boolean;
  originalBytes: number;
  maxBytes: number;
}

interface MemoryItemSource {
  item: MemoryMetadataItem;
  absolutePath: string;
}

interface MemoryTomlSettings {
  enabled: boolean | null;
  watcherEnabled: boolean | null;
  initialInjectionEnabled: boolean | null;
  searchMaxResults: number | null;
  retentionDays: number | null;
  sources: string[];
}

const EMPTY_TOML_SETTINGS: MemoryTomlSettings = {
  enabled: null,
  watcherEnabled: null,
  initialInjectionEnabled: null,
  searchMaxResults: null,
  retentionDays: null,
  sources: []
};
const MEMORY_STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

export function inspectMemory(
  config: AgentScopeConfig,
  env: NodeJS.ProcessEnv = memoryEnvFromConfig(config)
): MemoryApiSnapshot {
  const home = env.HOME || env.USERPROFILE || "";
  const root = home ? join(home, ".grok", "memory") : "";
  const toml = discoverMemoryTomlSettings(home, config.workspace);
  const disabledReasons = memoryDisabledReasons(config.grokArgs, env, toml);
  const enabledReasons = memoryEnabledReasons(config.grokArgs, env, toml);
  const enabled = disabledReasons.length === 0 && enabledReasons.length > 0;
  const warnings: string[] = [];

  if (!home) {
    warnings.push("Home directory is unavailable; Grok memory metadata cannot be inspected.");
  } else if (!existsSync(root)) {
    warnings.push("Grok memory directory is not present.");
  }
  const itemSources = root ? discoverMemoryItemSources(root, home, warnings) : [];

  return {
    schemaVersion: AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
    enabled,
    status: disabledReasons.length > 0 ? "disabled" : enabled ? "enabled" : "unknown",
    root: root ? displayPath(root, home) : null,
    enabledReasons,
    disabledReasons,
    warnings,
    settings: {
      env: memoryEnvState(env.GROK_MEMORY),
      cli: config.grokArgs.includes("--experimental-memory")
        ? "enabled"
        : config.grokArgs.includes("--no-memory") ? "disabled" : "unset",
      configEnabled: toml.enabled,
      watcherEnabled: toml.watcherEnabled,
      initialInjectionEnabled: toml.initialInjectionEnabled,
      searchMaxResults: toml.searchMaxResults,
      retentionDays: toml.retentionDays,
      configSources: toml.sources.map((source) => displayPath(source, home))
    },
    states: {
      disabledByPolicy: disabledReasons.length > 0,
      disabledByPolicyReasons: disabledReasons,
      retention: toml.retentionDays !== null ? "configured" : home ? "default" : "unknown",
      retentionDays: toml.retentionDays,
      staleIndex: memoryStaleIndexState(itemSources.map((source) => source.item))
    },
    items: itemSources.map((source) => source.item),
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
    }
  };
}

export function previewMemoryContent(
  config: AgentScopeConfig,
  itemId: string,
  env: NodeJS.ProcessEnv = memoryEnvFromConfig(config)
): MemoryPreviewApiResponse | null {
  const home = env.HOME || env.USERPROFILE || "";
  const root = home ? join(home, ".grok", "memory") : "";
  const source = root
    ? discoverMemoryItemSources(root, home).find((entry) => entry.item.id === itemId)
    : undefined;
  if (!source || !source.item.previewAvailable) {
    return null;
  }

  const preview = readBoundedUtf8(source.absolutePath, MEMORY_PREVIEW_MAX_BYTES);
  if (!preview) {
    return null;
  }
  const redactedContent = redactMemoryPreview(preview.content, home, config.workspace);
  return {
    schemaVersion: AGENTSCOPE_MEMORY_API_SCHEMA_VERSION,
    itemId,
    title: source.item.title,
    sourcePath: source.item.path,
    content: redactedContent,
    redacted: redactedContent !== preview.content,
    truncated: preview.truncated,
    originalBytes: preview.originalBytes,
    maxBytes: MEMORY_PREVIEW_MAX_BYTES
  };
}

function memoryEnvFromConfig(config: AgentScopeConfig): NodeJS.ProcessEnv {
  return {
    HOME: config.home,
    USERPROFILE: config.home,
    GROK_MEMORY: config.grokMemoryEnv
  };
}

function memoryDisabledReasons(
  grokArgs: string[],
  env: NodeJS.ProcessEnv,
  toml: MemoryTomlSettings
): string[] {
  const cliEnabled = grokArgs.includes("--experimental-memory");
  const envState = memoryEnvState(env.GROK_MEMORY);
  const envEnabled = envState === "enabled";
  return [
    grokArgs.includes("--no-memory") ? "--no-memory" : "",
    envState === "disabled" ? "GROK_MEMORY=0" : "",
    !cliEnabled && !envEnabled && envState === "unset" && toml.enabled === false
      ? "config.toml [memory].enabled=false"
      : ""
  ].filter(Boolean);
}

function memoryEnabledReasons(
  grokArgs: string[],
  env: NodeJS.ProcessEnv,
  toml: MemoryTomlSettings
): string[] {
  return [
    grokArgs.includes("--experimental-memory") ? "--experimental-memory" : "",
    memoryEnvState(env.GROK_MEMORY) === "enabled" ? "GROK_MEMORY=1" : "",
    toml.enabled === true ? "config.toml [memory].enabled" : ""
  ].filter(Boolean);
}

function memoryEnvState(value: string | undefined): MemorySettingsSnapshot["env"] {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "1" || normalized === "true") {
    return "enabled";
  }
  if (normalized === "0" || normalized === "false") {
    return "disabled";
  }
  return "unset";
}

function discoverMemoryItems(root: string, home: string): MemoryMetadataItem[] {
  return discoverMemoryItemSources(root, home).map((source) => source.item);
}

function discoverMemoryItemSources(root: string, home: string, warnings: string[] = []): MemoryItemSource[] {
  if (!existsSync(root)) {
    return [];
  }

  const items = [
    memoryItemSource("global-memory", "global", "global", "Global MEMORY.md", join(root, "MEMORY.md"), home)
  ];

  for (const entry of safeReadDir(root)) {
    const entryPath = join(root, entry.name);
    if (entry.isDirectory()) {
      items.push(
        memoryItemSource(
          `workspace-${entry.name}`,
          "workspace",
          entry.name,
          `${entry.name} MEMORY.md`,
          join(entryPath, "MEMORY.md"),
          home
        )
      );
      items.push(
        memoryItemSource(
          `sessions-${entry.name}`,
          "sessions",
          entry.name,
          `${entry.name} session summaries`,
          join(entryPath, "sessions"),
          home
        )
      );
      warnings.push(...malformedSessionLogWarnings(join(entryPath, "sessions"), entry.name));
    } else if (/\.(?:db|sqlite|sqlite3)$/i.test(entry.name)) {
      items.push(memoryItemSource(`index-${entry.name}`, "index", "global", entry.name, entryPath, home));
    }
  }

  return items;
}

function malformedSessionLogWarnings(path: string, scope: string): string[] {
  const entries = safeReadDir(path);
  return entries
    .filter((entry) => !entry.isFile() || !/\.(?:md|markdown|json)$/i.test(entry.name))
    .map((entry) => `Malformed session log metadata in ${scope}: ${entry.name}`);
}

function memoryItemSource(
  id: string,
  kind: MemoryItemKind,
  scope: string,
  title: string,
  path: string,
  home: string
): MemoryItemSource {
  return {
    item: metadataItem(id, kind, scope, title, path, home),
    absolutePath: path
  };
}

function metadataItem(
  id: string,
  kind: MemoryItemKind,
  scope: string,
  title: string,
  path: string,
  home: string
): MemoryMetadataItem {
  const stats = safeStat(path);
  const stale = isStale(stats);
  return {
    id,
    kind,
    scope,
    title,
    path: displayPath(path, home),
    exists: Boolean(stats),
    bytes: stats?.size ?? null,
    modifiedAt: stats?.mtime.toISOString() ?? null,
    entries: stats?.isDirectory() ? safeReadDir(path).length : null,
    redacted: true,
    previewAvailable: Boolean(stats?.isFile()),
    stale,
    staleReason: stale ? "Memory metadata is older than 30 days." : null
  };
}

function readBoundedUtf8(
  path: string,
  maxBytes: number
): { content: string; truncated: boolean; originalBytes: number } | null {
  const stats = safeStat(path);
  if (!stats?.isFile()) {
    return null;
  }

  const bytesToRead = Math.min(stats.size, maxBytes + 1);
  const buffer = Buffer.alloc(bytesToRead);
  let fd: number | null = null;
  try {
    fd = openSync(path, "r");
    const bytesRead = readSync(fd, buffer, 0, bytesToRead, 0);
    const truncated = stats.size > maxBytes || bytesRead > maxBytes;
    return {
      content: buffer.subarray(0, Math.min(bytesRead, maxBytes)).toString("utf8"),
      truncated,
      originalBytes: stats.size
    };
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      closeSync(fd);
    }
  }
}

function redactMemoryPreview(value: string, home: string, workspace: string): string {
  let redacted = redactSecrets(value);
  if (home) {
    redacted = redacted.split(home).join("~");
  }
  if (workspace) {
    redacted = redacted.split(workspace).join("[workspace]");
  }
  return redacted;
}

function isStale(stats: Stats | null): boolean {
  if (!stats) {
    return false;
  }
  return Date.now() - stats.mtime.getTime() > MEMORY_STALE_AFTER_MS;
}

function discoverMemoryTomlSettings(home: string, workspace: string): MemoryTomlSettings {
  const settings: MemoryTomlSettings = { ...EMPTY_TOML_SETTINGS, sources: [] };
  for (const path of memoryConfigPaths(home, workspace)) {
    if (!existsSync(path)) {
      continue;
    }
    const parsed = parseMemoryToml(readFileSync(path, "utf8"));
    settings.sources.push(path);
    settings.enabled = parsed.enabled ?? settings.enabled;
    settings.watcherEnabled = parsed.watcherEnabled ?? settings.watcherEnabled;
    settings.initialInjectionEnabled = parsed.initialInjectionEnabled ?? settings.initialInjectionEnabled;
    settings.searchMaxResults = parsed.searchMaxResults ?? settings.searchMaxResults;
    settings.retentionDays = parsed.retentionDays ?? settings.retentionDays;
  }
  return settings;
}

function memoryConfigPaths(home: string, workspace: string): string[] {
  return [
    ...(home ? [join(home, ".grok", "config.toml")] : []),
    ...directoriesFromRoot(findRepoRoot(workspace), workspace).map((directory) =>
      join(directory, ".grok", "config.toml")
    )
  ];
}

export function parseMemoryToml(value: string): Omit<MemoryTomlSettings, "sources"> {
  const settings: Omit<MemoryTomlSettings, "sources"> = {
    enabled: null,
    watcherEnabled: null,
    initialInjectionEnabled: null,
    searchMaxResults: null,
    retentionDays: null
  };
  let section = "";

  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    const sectionMatch = line.match(/^\[([^\]]+)]$/);
    if (sectionMatch) {
      section = sectionMatch[1];
      continue;
    }
    const assignment = line.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
    if (!assignment) {
      continue;
    }
    const key = assignment[1];
    const valuePart = assignment[2].trim();
    const booleanValue = valuePart === "true" ? true : valuePart === "false" ? false : null;
    const numberValue = /^\d+$/.test(valuePart) ? Number(valuePart) : null;

    if (section === "memory" && key === "enabled") {
      settings.enabled = booleanValue;
    }
    if (section === "memory.watcher" && key === "enabled") {
      settings.watcherEnabled = booleanValue;
    }
    if (section === "memory.initial_injection" && key === "enabled") {
      settings.initialInjectionEnabled = booleanValue;
    }
    if (section === "memory.search" && key === "max_results") {
      settings.searchMaxResults = numberValue;
    }
    if (section === "memory.retention" && (key === "days" || key === "retention_days")) {
      settings.retentionDays = numberValue;
    }
  }

  return settings;
}

function memoryStaleIndexState(items: MemoryMetadataItem[]): MemoryStaleIndexState {
  const indexes = items.filter((item) => item.kind === "index");
  if (indexes.length === 0) {
    return "missing";
  }
  if (indexes.some((item) => item.stale)) {
    return "stale";
  }
  if (indexes.every((item) => item.exists)) {
    return "current";
  }
  return "unknown";
}

function safeReadDir(path: string): Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeStat(path: string): Stats | null {
  try {
    return statSync(path);
  } catch {
    return null;
  }
}

function stripTomlComment(value: string): string {
  return value.replace(/\s+#.*$/, "");
}

function displayPath(path: string, home: string): string {
  const normalized = resolve(path);
  const normalizedHome = resolve(home);
  return normalized === normalizedHome || normalized.startsWith(`${normalizedHome}/`)
    ? `~${normalized.slice(normalizedHome.length)}`
    : normalized;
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
