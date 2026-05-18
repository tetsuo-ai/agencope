import type { MemoryApiSnapshot, MemoryMetadataItem } from "../../server/memory";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_MEMORY_API_SCHEMA_VERSION = 1;

type MemoryApiResult =
  | { ok: true; snapshot: MemoryApiSnapshot }
  | { ok: false; error: string };

export async function fetchMemorySnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<MemoryApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/memory", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Memory request failed with HTTP ${response.status}.`);
  }

  const parsed = validateMemoryApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateMemoryApiResponse(value: unknown): MemoryApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "enabled",
    "status",
    "root",
    "enabledReasons",
    "disabledReasons",
    "warnings",
    "settings",
    "items",
    "actions"
  ])) {
    return { ok: false, error: "Memory response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_MEMORY_API_SCHEMA_VERSION) {
    return { ok: false, error: "Memory response schema is unsupported." };
  }
  if (
    typeof value.enabled !== "boolean" ||
    !memoryStatus(value.status) ||
    !nullableString(value.root) ||
    !stringArray(value.enabledReasons) ||
    !stringArray(value.disabledReasons) ||
    !stringArray(value.warnings) ||
    !memorySettings(value.settings) ||
    !memoryItems(value.items) ||
    !memoryActions(value.actions)
  ) {
    return { ok: false, error: "Memory response fields are malformed." };
  }
  return { ok: true, snapshot: value as unknown as MemoryApiSnapshot };
}

function memorySettings(value: unknown): boolean {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "env",
      "cli",
      "configEnabled",
      "watcherEnabled",
      "initialInjectionEnabled",
      "searchMaxResults",
      "configSources"
    ]) &&
    memorySettingState(value.env) &&
    memorySettingState(value.cli) &&
    nullableBoolean(value.configEnabled) &&
    nullableBoolean(value.watcherEnabled) &&
    nullableBoolean(value.initialInjectionEnabled) &&
    nullableNumber(value.searchMaxResults) &&
    stringArray(value.configSources);
}

function memoryItems(value: unknown): value is MemoryMetadataItem[] {
  return Array.isArray(value) && value.every((item) =>
    isRecord(item) &&
    hasOnlyKeys(item, [
      "id",
      "kind",
      "scope",
      "title",
      "path",
      "exists",
      "bytes",
      "modifiedAt",
      "entries",
      "redacted",
      "previewAvailable",
      "stale",
      "staleReason"
    ]) &&
    typeof item.id === "string" &&
    memoryKind(item.kind) &&
    typeof item.scope === "string" &&
    typeof item.title === "string" &&
    typeof item.path === "string" &&
    typeof item.exists === "boolean" &&
    nullableNumber(item.bytes) &&
    nullableString(item.modifiedAt) &&
    nullableNumber(item.entries) &&
    item.redacted === true &&
    item.previewAvailable === false &&
    typeof item.stale === "boolean" &&
    nullableString(item.staleReason)
  );
}

function memoryActions(value: unknown): boolean {
  return isRecord(value) &&
    hasOnlyKeys(value, ["preview", "delete", "search"]) &&
    value.preview === "fail-closed" &&
    value.delete === "fail-closed" &&
    value.search === "metadata-only";
}

function memoryStatus(value: unknown): boolean {
  return value === "enabled" || value === "disabled" || value === "unknown";
}

function memoryKind(value: unknown): boolean {
  return value === "global" || value === "workspace" || value === "sessions" || value === "index";
}

function memorySettingState(value: unknown): boolean {
  return value === "enabled" || value === "disabled" || value === "unset";
}

function nullableBoolean(value: unknown): boolean {
  return value === null || typeof value === "boolean";
}

function nullableNumber(value: unknown): boolean {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function nullableString(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key)) &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}
