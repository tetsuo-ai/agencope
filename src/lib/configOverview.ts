import type {
  AuthFreshnessMetadata,
  AuthMethodMetadata,
  AuthOverview,
  BrowserSupportSettings,
  ConfigOverviewSnapshot,
  ConfigSourceMetadata,
  EffectiveConfigSetting,
  ModelMetadata,
  NotificationMetadata,
  ProjectFeatureMetadata,
  ProjectRuleMetadata,
  TerminalSupportMetadata,
  ThemeMetadata
} from "../../server/configOverview";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION = 1;

type ConfigOverviewApiResult =
  | { ok: true; snapshot: ConfigOverviewSnapshot }
  | { ok: false; error: string };

export async function fetchConfigOverviewSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<ConfigOverviewSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/config-overview", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Config overview request failed with HTTP ${response.status}.`);
  }

  const parsed = validateConfigOverviewApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateConfigOverviewApiResponse(value: unknown): ConfigOverviewApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "sources",
    "effectiveSettings",
    "auth",
    "models",
    "projectRules",
    "projectFeatures",
    "themes",
    "notifications",
    "terminal",
    "browser",
    "actions",
    "warnings"
  ])) {
    return { ok: false, error: "Config overview response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION) {
    return { ok: false, error: "Config overview response schema is unsupported." };
  }

  const sources = list(value.sources, sourceMetadata);
  const settings = list(value.effectiveSettings, effectiveSetting);
  const auth = authOverview(value.auth);
  const models = list(value.models, modelMetadata);
  const rules = list(value.projectRules, projectRule);
  const features = list(value.projectFeatures, projectFeature);
  const themes = list(value.themes, themeMetadata);
  const notifications = list(value.notifications, notificationMetadata);
  const terminal = list(value.terminal, terminalSupport);
  const browser = browserSettings(value.browser);
  const actions = actionPolicies(value.actions);

  if (
    !sources ||
    !settings ||
    !auth ||
    !models ||
    !rules ||
    !features ||
    !themes ||
    !notifications ||
    !terminal ||
    !browser ||
    !actions ||
    !stringList(value.warnings)
  ) {
    return { ok: false, error: "Config overview response contains malformed metadata." };
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_CONFIG_OVERVIEW_API_SCHEMA_VERSION,
      sources,
      effectiveSettings: settings,
      auth,
      models,
      projectRules: rules,
      projectFeatures: features,
      themes,
      notifications,
      terminal,
      browser,
      actions,
      warnings: value.warnings
    }
  };
}

function sourceMetadata(value: unknown): ConfigSourceMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "kind", "path", "status", "precedence", "redacted", "message"]) &&
    stringFields(value, ["id", "label", "kind", "status", "message"]) &&
    nullableString(value.path) &&
    oneOf(value.kind, ["default", "cli", "env", "user-config", "project-config", "remote", "runtime"]) &&
    oneOf(value.status, ["active", "missing", "invalid", "unavailable"]) &&
    typeof value.precedence === "number" &&
    value.redacted === true
    ? value as unknown as ConfigSourceMetadata
    : null;
}

function effectiveSetting(value: unknown): EffectiveConfigSetting | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "category", "value", "source", "precedence", "redacted", "details"]) &&
    stringFields(value, ["id", "label", "category", "source"]) &&
    oneOf(value.category, ["model", "ui", "features", "session", "tools", "mcp", "memory", "subagents", "skills", "plugins", "notifications", "telemetry", "enterprise"]) &&
    scalar(value.value) &&
    typeof value.precedence === "number" &&
    value.redacted === true &&
    stringList(value.details)
    ? value as unknown as EffectiveConfigSetting
    : null;
}

function authOverview(value: unknown): AuthOverview | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["methods", "freshness", "providerMetadata", "failureStates"])) {
    return null;
  }
  const methods = list(value.methods, authMethod);
  const freshness = authFreshness(value.freshness);
  if (!methods || !freshness || !providerRecord(value.providerMetadata) || !stringList(value.failureStates)) {
    return null;
  }
  return {
    methods,
    freshness,
    providerMetadata: value.providerMetadata,
    failureStates: value.failureStates
  };
}

function authMethod(value: unknown): AuthMethodMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "status", "source", "redacted", "details"]) &&
    stringFields(value, ["id", "label", "status", "source"]) &&
    oneOf(value.status, ["active", "configured", "available", "missing", "stale", "unsupported"]) &&
    value.redacted === true &&
    stringList(value.details)
    ? value as unknown as AuthMethodMetadata
    : null;
}

function authFreshness(value: unknown): AuthFreshnessMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["authFilePath", "exists", "modifiedAt", "ageDays", "reauthNeeded", "tokenContentsRead", "sourcePrecedence"]) &&
    nullableString(value.authFilePath) &&
    nullableString(value.modifiedAt) &&
    nullableNumber(value.ageDays) &&
    typeof value.exists === "boolean" &&
    typeof value.reauthNeeded === "boolean" &&
    value.tokenContentsRead === false &&
    stringList(value.sourcePrecedence)
    ? value as unknown as AuthFreshnessMetadata
    : null;
}

function modelMetadata(value: unknown): ModelMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "provider", "model", "builtIn", "active", "source", "contextWindow", "redacted", "supportsSwitch", "switchAction", "details"]) &&
    stringFields(value, ["id", "label", "provider", "model", "source", "switchAction"]) &&
    typeof value.builtIn === "boolean" &&
    typeof value.active === "boolean" &&
    nullableNumber(value.contextWindow) &&
    value.redacted === true &&
    typeof value.supportsSwitch === "boolean" &&
    value.switchAction === "fail-closed" &&
    providerRecord(value.details)
    ? value as unknown as ModelMetadata
    : null;
}

function projectRule(value: unknown): ProjectRuleMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "filename", "path", "scope", "precedence", "exists", "ignored", "bytes", "tokenEstimate", "truncated", "maxChars", "redacted"]) &&
    stringFields(value, ["id", "filename", "path", "scope"]) &&
    oneOf(value.scope, ["global", "repo", "workspace", "nested"]) &&
    typeof value.precedence === "number" &&
    typeof value.exists === "boolean" &&
    typeof value.ignored === "boolean" &&
    nullableNumber(value.bytes) &&
    nullableNumber(value.tokenEstimate) &&
    typeof value.truncated === "boolean" &&
    typeof value.maxChars === "number" &&
    value.redacted === true
    ? value as unknown as ProjectRuleMetadata
    : null;
}

function projectFeature(value: unknown): ProjectFeatureMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "path", "exists", "source", "redacted", "details"]) &&
    stringFields(value, ["id", "label", "path", "source"]) &&
    typeof value.exists === "boolean" &&
    value.redacted === true &&
    stringList(value.details)
    ? value as unknown as ProjectFeatureMetadata
    : null;
}

function themeMetadata(value: unknown): ThemeMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "builtIn", "active", "source", "compact", "density", "syntaxStyle", "redacted"]) &&
    stringFields(value, ["id", "label", "source", "density", "syntaxStyle"]) &&
    typeof value.builtIn === "boolean" &&
    typeof value.active === "boolean" &&
    (typeof value.compact === "boolean" || value.compact === null) &&
    value.redacted === true
    ? value as unknown as ThemeMetadata
    : null;
}

function notificationMetadata(value: unknown): NotificationMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "enabled", "source", "events", "redacted"]) &&
    stringFields(value, ["id", "label", "source"]) &&
    (typeof value.enabled === "boolean" || value.enabled === null) &&
    stringList(value.events) &&
    value.redacted === true
    ? value as unknown as NotificationMetadata
    : null;
}

function terminalSupport(value: unknown): TerminalSupportMetadata | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "label", "status", "source", "details"]) &&
    stringFields(value, ["id", "label", "status", "source"]) &&
    oneOf(value.status, ["supported", "unavailable", "unknown"]) &&
    stringList(value.details)
    ? value as unknown as TerminalSupportMetadata
    : null;
}

function browserSettings(value: unknown): BrowserSupportSettings | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["density", "theme", "reducedMotion", "rawDebugVisible", "defaultPanelLayout", "localStateReset", "source", "redacted"]) &&
    stringFields(value, ["density", "theme", "reducedMotion", "defaultPanelLayout", "localStateReset", "source"]) &&
    typeof value.rawDebugVisible === "boolean" &&
    oneOf(value.localStateReset, ["available", "disabled"]) &&
    value.redacted === true
    ? value as unknown as BrowserSupportSettings
    : null;
}

function actionPolicies(value: unknown): ConfigOverviewSnapshot["actions"] | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["switchModel", "switchTheme", "resetLocalState"]) &&
    value.switchModel === "fail-closed" &&
    value.switchTheme === "fail-closed" &&
    (value.resetLocalState === "local-api" || value.resetLocalState === "fail-closed")
    ? value as unknown as ConfigOverviewSnapshot["actions"]
    : null;
}

function list<T>(value: unknown, parse: (entry: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const parsed = value.map(parse);
  return parsed.every((entry): entry is T => entry !== null) ? parsed : null;
}

function stringFields(value: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === "string");
}

function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function nullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function nullableNumber(value: unknown): value is number | null {
  return typeof value === "number" || value === null;
}

function scalar(value: unknown): value is string | number | boolean | null {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null;
}

function providerRecord(value: unknown): value is Record<string, string | number | boolean | null> {
  return isRecord(value) && Object.values(value).every(scalar);
}

function oneOf<T extends string>(value: unknown, allowed: T[]): value is T {
  return typeof value === "string" && allowed.includes(value as T);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key)) && keys.every((key) => key in value);
}
