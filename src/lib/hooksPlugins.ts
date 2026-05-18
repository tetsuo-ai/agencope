import type {
  HookMetadata,
  HookPluginApiSnapshot,
  HookPluginSettingsSnapshot,
  MarketplaceStateMetadata,
  MarketplaceSourceMetadata,
  PluginMetadata
} from "../../server/hooksPlugins";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION = 1;

type HookPluginApiResult =
  | { ok: true; snapshot: HookPluginApiSnapshot }
  | { ok: false; error: string };

export async function fetchHookPluginSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<HookPluginApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/hooks-plugins", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Hooks/plugins request failed with HTTP ${response.status}.`);
  }

  const parsed = validateHookPluginApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateHookPluginApiResponse(value: unknown): HookPluginApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "hooks",
    "plugins",
    "marketplaceSources",
    "marketplaceStates",
    "settings",
    "actions",
    "warnings"
  ])) {
    return { ok: false, error: "Hooks/plugins response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION) {
    return { ok: false, error: "Hooks/plugins response schema is unsupported." };
  }
  const hooks = hookList(value.hooks);
  const plugins = pluginList(value.plugins);
  const marketplaceSources = marketplaceList(value.marketplaceSources);
  const marketplaceStates = marketplaceStateList(value.marketplaceStates);
  const settings = settingsSnapshot(value.settings);
  if (!hooks || !plugins || !marketplaceSources || !marketplaceStates || !settings || !actions(value.actions) || !stringArray(value.warnings)) {
    return { ok: false, error: "Hooks/plugins metadata is malformed." };
  }
  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_HOOK_PLUGIN_API_SCHEMA_VERSION,
      hooks,
      plugins,
      marketplaceSources,
      marketplaceStates,
      settings,
      actions: value.actions,
      warnings: value.warnings
    }
  };
}

function hookList(value: unknown): HookMetadata[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const hooks: HookMetadata[] = [];
  for (const entry of value) {
    const hook = hookMetadata(entry);
    if (!hook) {
      return null;
    }
    hooks.push(hook);
  }
  return hooks;
}

function hookMetadata(value: unknown): HookMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "id",
    "event",
    "matcher",
    "transport",
    "command",
    "url",
    "timeoutSec",
    "source",
    "sourcePath",
    "trusted",
    "enabled",
    "status",
    "lastResult",
    "pluginName",
    "redacted",
    "failurePolicy",
    "stdinEnvelope",
    "stdoutDecision",
    "exitCodeBehavior",
    "failOpenBehavior",
    "reloadState",
    "trustState"
  ])) {
    return null;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.event !== "string" ||
    !nullableString(value.matcher) ||
    !hookTransport(value.transport) ||
    !nullableString(value.command) ||
    !nullableString(value.url) ||
    !nullableNumber(value.timeoutSec) ||
    !scope(value.source) ||
    typeof value.sourcePath !== "string" ||
    typeof value.trusted !== "boolean" ||
    typeof value.enabled !== "boolean" ||
    !(value.status === "enabled" || value.status === "disabled") ||
    !nullableString(value.lastResult) ||
    !nullableString(value.pluginName) ||
    typeof value.redacted !== "boolean" ||
    value.failurePolicy !== "fail-open-except-explicit-deny" ||
    typeof value.stdinEnvelope !== "string" ||
    typeof value.stdoutDecision !== "string" ||
    typeof value.exitCodeBehavior !== "string" ||
    typeof value.failOpenBehavior !== "string" ||
    typeof value.reloadState !== "string" ||
    typeof value.trustState !== "string"
  ) {
    return null;
  }
  return value as unknown as HookMetadata;
}

function pluginList(value: unknown): PluginMetadata[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const plugins: PluginMetadata[] = [];
  for (const entry of value) {
    const plugin = pluginMetadata(entry);
    if (!plugin) {
      return null;
    }
    plugins.push(plugin);
  }
  return plugins;
}

function pluginMetadata(value: unknown): PluginMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "id",
    "name",
    "version",
    "description",
    "scope",
    "path",
    "enabled",
    "trust",
    "trustRequired",
    "skills",
    "agents",
    "hooks",
    "mcpServers",
    "lspServers",
    "conflicts",
    "source"
  ])) {
    return null;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !nullableString(value.version) ||
    !nullableString(value.description) ||
    !scope(value.scope) ||
    typeof value.path !== "string" ||
    typeof value.enabled !== "boolean" ||
    !trust(value.trust) ||
    typeof value.trustRequired !== "boolean" ||
    !stringArray(value.skills) ||
    !stringArray(value.agents) ||
    !stringArray(value.hooks) ||
    !stringArray(value.mcpServers) ||
    !stringArray(value.lspServers) ||
    !stringArray(value.conflicts) ||
    typeof value.source !== "string"
  ) {
    return null;
  }
  return value as unknown as PluginMetadata;
}

function marketplaceList(value: unknown): MarketplaceSourceMetadata[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const sources: MarketplaceSourceMetadata[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, ["name", "type", "location", "sourcePath", "autoUpdate"])) {
      return null;
    }
    if (
      typeof entry.name !== "string" ||
      !(entry.type === "git" || entry.type === "path" || entry.type === "unknown") ||
      typeof entry.location !== "string" ||
      typeof entry.sourcePath !== "string" ||
      !(entry.autoUpdate === null || typeof entry.autoUpdate === "boolean")
    ) {
      return null;
    }
    sources.push(entry as unknown as MarketplaceSourceMetadata);
  }
  return sources;
}

function marketplaceStateList(value: unknown): MarketplaceStateMetadata[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const states: MarketplaceStateMetadata[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, ["id", "state", "severity", "summary", "pluginName", "source"])) {
      return null;
    }
    if (
      typeof entry.id !== "string" ||
      !marketplaceState(entry.state) ||
      !(entry.severity === "info" || entry.severity === "warning" || entry.severity === "blocked") ||
      typeof entry.summary !== "string" ||
      !nullableString(entry.pluginName) ||
      !nullableString(entry.source)
    ) {
      return null;
    }
    states.push(entry as unknown as MarketplaceStateMetadata);
  }
  return states;
}

function settingsSnapshot(value: unknown): HookPluginSettingsSnapshot | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "pluginsUiEnabled",
    "disabledPlugins",
    "extraPluginPaths",
    "cliPluginDirs",
    "configSources"
  ])) {
    return null;
  }
  return typeof value.pluginsUiEnabled === "boolean" &&
    stringArray(value.disabledPlugins) &&
    stringArray(value.extraPluginPaths) &&
    stringArray(value.cliPluginDirs) &&
    stringArray(value.configSources)
    ? value as unknown as HookPluginSettingsSnapshot
    : null;
}

function actions(value: unknown): value is HookPluginApiSnapshot["actions"] {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "reloadHooks",
      "addHook",
      "removeHook",
      "enablePlugin",
      "disablePlugin",
      "trustPlugin",
      "untrustPlugin",
      "installPlugin",
      "updatePlugin",
      "uninstallPlugin",
      "reloadPlugins"
    ]) &&
    Object.values(value).every((entry) => entry === "fail-closed");
}

function scope(value: unknown): value is PluginMetadata["scope"] {
  return value === "user" ||
    value === "project" ||
    value === "cli" ||
    value === "installed" ||
    value === "config" ||
    value === "plugin";
}

function trust(value: unknown): value is PluginMetadata["trust"] {
  return value === "trusted" || value === "untrusted" || value === "unknown";
}

function marketplaceState(value: unknown): value is MarketplaceStateMetadata["state"] {
  return value === "unavailable" ||
    value === "offline" ||
    value === "duplicate_plugin" ||
    value === "unsigned_or_untrusted" ||
    value === "version_mismatch" ||
    value === "update_conflict";
}

function hookTransport(value: unknown): value is HookMetadata["transport"] {
  return value === "command" || value === "http" || value === "unknown";
}

function nullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function nullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
