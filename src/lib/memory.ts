import type { MemoryApiSnapshot, MemoryMetadataItem, MemoryPreviewApiResponse } from "../../server/memory";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_MEMORY_API_SCHEMA_VERSION = 1;

type MemoryApiResult =
  | { ok: true; snapshot: MemoryApiSnapshot }
  | { ok: false; error: string };

type MemoryPreviewApiResult =
  | { ok: true; preview: MemoryPreviewApiResponse }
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

export async function fetchMemoryPreview(
  itemId: string,
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<MemoryPreviewApiResponse> {
  const response = await fetchImpl(httpApiUrl("/api/memory/preview", configuredWebSocketUrl), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({ itemId })
  });
  if (!response.ok) {
    throw new Error(`Memory preview request failed with HTTP ${response.status}.`);
  }

  const parsed = validateMemoryPreviewApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.preview;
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
    "states",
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
    !memoryStates(value.states) ||
    !memoryItems(value.items) ||
    !memoryActions(value.actions)
  ) {
    return { ok: false, error: "Memory response fields are malformed." };
  }
  return { ok: true, snapshot: value as unknown as MemoryApiSnapshot };
}

export function validateMemoryPreviewApiResponse(value: unknown): MemoryPreviewApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "itemId",
    "title",
    "sourcePath",
    "content",
    "redacted",
    "truncated",
    "originalBytes",
    "maxBytes"
  ])) {
    return { ok: false, error: "Memory preview response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_MEMORY_API_SCHEMA_VERSION) {
    return { ok: false, error: "Memory preview response schema is unsupported." };
  }
  if (
    typeof value.itemId !== "string" ||
    typeof value.title !== "string" ||
    typeof value.sourcePath !== "string" ||
    typeof value.content !== "string" ||
    typeof value.redacted !== "boolean" ||
    typeof value.truncated !== "boolean" ||
    typeof value.originalBytes !== "number" ||
    !Number.isFinite(value.originalBytes) ||
    value.originalBytes < 0 ||
    typeof value.maxBytes !== "number" ||
    !Number.isFinite(value.maxBytes) ||
    value.maxBytes <= 0
  ) {
    return { ok: false, error: "Memory preview metadata is malformed." };
  }
  return { ok: true, preview: value as unknown as MemoryPreviewApiResponse };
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
      "retentionDays",
      "configSources"
    ]) &&
    memorySettingState(value.env) &&
    memorySettingState(value.cli) &&
    nullableBoolean(value.configEnabled) &&
    nullableBoolean(value.watcherEnabled) &&
    nullableBoolean(value.initialInjectionEnabled) &&
    nullableNumber(value.searchMaxResults) &&
    nullableNumber(value.retentionDays) &&
    stringArray(value.configSources);
}

function memoryStates(value: unknown): boolean {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "disabledByPolicy",
      "disabledByPolicyReasons",
      "retention",
      "retentionDays",
      "staleIndex"
    ]) &&
    typeof value.disabledByPolicy === "boolean" &&
    stringArray(value.disabledByPolicyReasons) &&
    ["configured", "default", "unknown"].includes(String(value.retention)) &&
    nullableNumber(value.retentionDays) &&
    ["current", "stale", "missing", "unknown"].includes(String(value.staleIndex));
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
    typeof item.previewAvailable === "boolean" &&
    typeof item.stale === "boolean" &&
    nullableString(item.staleReason)
  );
}

function memoryActions(value: unknown): boolean {
  return isRecord(value) &&
    hasOnlyKeys(value, ["open", "preview", "edit", "delete", "search", "clear", "export", "import", "rebuildIndex"]) &&
    value.open === "redacted-preview" &&
    value.preview === "redacted-preview" &&
    value.edit === "fail-closed" &&
    value.delete === "fail-closed" &&
    value.search === "metadata-only" &&
    value.clear === "fail-closed" &&
    value.export === "metadata-json" &&
    value.import === "fail-closed" &&
    value.rebuildIndex === "fail-closed";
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
