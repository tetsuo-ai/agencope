import { httpApiUrl } from "./client";

export const AGENTSCOPE_LOCAL_STATE_API_SCHEMA_VERSION = 1;
export const AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION = 2;
export const LOCAL_STATE_SESSION_RENDER_LIMIT = 5;

export interface LocalStateRetentionPolicy {
  maxRecentSessions: number;
  maxReplayEvents: number;
}

export interface LocalStateSessionRecord {
  sessionId: string;
  workspace: string;
  updatedAt: string;
  loadedFromEnv?: boolean;
  model?: string;
}

export interface LocalStateWorkspaceSessionIndex {
  workspace: string;
  sessionCount: number;
  latestUpdatedAt: string;
  sessionIds: string[];
}

export interface LocalStateSessionIndex {
  updatedAt: string;
  totalSessions: number;
  workspaces: LocalStateWorkspaceSessionIndex[];
}

export interface LocalStatePrivacyControls {
  scope: "workspace";
  stateDirectory: string;
  rawPayloads: "disabled";
  clearHistory: "recent-sessions-and-replay-events";
}

export interface LocalStateReplayEvent {
  id: string;
  type: string;
  timestamp: string;
  sequence?: number;
  correlationId?: string;
  parentId?: string;
  targetClientId?: string;
  source?: string;
  event: unknown;
}

export interface AgentScopeLocalStateSnapshot {
  schemaVersion: number;
  updatedAt: string;
  retention: LocalStateRetentionPolicy;
  sessionIndex: LocalStateSessionIndex;
  privacy: LocalStatePrivacyControls;
  recentSessions: LocalStateSessionRecord[];
  replayEvents: LocalStateReplayEvent[];
}

export interface LocalStateApiSnapshot {
  schemaVersion: number;
  enabled: boolean;
  state: AgentScopeLocalStateSnapshot;
  warnings: string[];
}

export interface ClearLocalStateHistorySnapshot {
  state: AgentScopeLocalStateSnapshot;
  warnings: string[];
}

type LocalStateApiResult =
  | { ok: true; snapshot: LocalStateApiSnapshot }
  | { ok: false; error: string };

type DeleteLocalStateResult =
  | { ok: true }
  | { ok: false; error: string };

type ClearLocalStateHistoryResult =
  | { ok: true; snapshot: ClearLocalStateHistorySnapshot }
  | { ok: false; error: string };

type LocalStateSnapshotResult =
  | { ok: true; state: AgentScopeLocalStateSnapshot }
  | { ok: false; error: string };

export async function fetchLocalStateSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<LocalStateApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/local-state", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Local state request failed with HTTP ${response.status}.`);
  }

  const parsed = validateLocalStateApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export async function deleteLocalStateSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<void> {
  const response = await fetchImpl(httpApiUrl("/api/local-state", configuredWebSocketUrl), {
    method: "DELETE",
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Local state delete failed with HTTP ${response.status}.`);
  }

  const parsed = validateDeleteLocalStateResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
}

export async function clearLocalStateHistory(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<ClearLocalStateHistorySnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/local-state/history", configuredWebSocketUrl), {
    method: "DELETE",
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Local state history clear failed with HTTP ${response.status}.`);
  }

  const parsed = validateClearLocalStateHistoryResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateLocalStateApiResponse(value: unknown): LocalStateApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, ["schemaVersion", "enabled", "state", "warnings"])) {
    return { ok: false, error: "Local state response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_LOCAL_STATE_API_SCHEMA_VERSION) {
    return { ok: false, error: "Local state response schema is unsupported." };
  }
  if (typeof value.enabled !== "boolean" || !stringArray(value.warnings)) {
    return { ok: false, error: "Local state response fields are malformed." };
  }

  const state = validateLocalStateSnapshot(value.state);
  if (!state.ok) {
    return state;
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_LOCAL_STATE_API_SCHEMA_VERSION,
      enabled: value.enabled,
      state: state.state,
      warnings: value.warnings
    }
  };
}

export function validateDeleteLocalStateResponse(value: unknown): DeleteLocalStateResult {
  if (!isRecord(value) || !hasOnlyKeys(value, ["schemaVersion", "ok"])) {
    return { ok: false, error: "Local state delete response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_LOCAL_STATE_API_SCHEMA_VERSION) {
    return { ok: false, error: "Local state delete response schema is unsupported." };
  }
  return value.ok === true
    ? { ok: true }
    : { ok: false, error: "Local state delete response was not successful." };
}

export function validateClearLocalStateHistoryResponse(value: unknown): ClearLocalStateHistoryResult {
  if (!isRecord(value) || !hasOnlyKeys(value, ["schemaVersion", "ok", "state", "warnings"])) {
    return { ok: false, error: "Local state history clear response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_LOCAL_STATE_API_SCHEMA_VERSION) {
    return { ok: false, error: "Local state history clear response schema is unsupported." };
  }
  if (value.ok !== true || !stringArray(value.warnings)) {
    return { ok: false, error: "Local state history clear response fields are malformed." };
  }
  const state = validateLocalStateSnapshot(value.state);
  if (!state.ok) {
    return state;
  }
  return {
    ok: true,
    snapshot: {
      state: state.state,
      warnings: value.warnings
    }
  };
}

function validateLocalStateSnapshot(value: unknown): LocalStateSnapshotResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "updatedAt",
    "retention",
    "sessionIndex",
    "privacy",
    "recentSessions",
    "replayEvents"
  ])) {
    return { ok: false, error: "Local state payload has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION) {
    return { ok: false, error: "Local state payload schema is unsupported." };
  }
  if (typeof value.updatedAt !== "string") {
    return { ok: false, error: "Local state updatedAt is malformed." };
  }

  const retention = retentionPolicy(value.retention);
  if (!retention) {
    return { ok: false, error: "Local state retention policy is malformed." };
  }
  const index = sessionIndex(value.sessionIndex);
  if (!index) {
    return { ok: false, error: "Local state session index is malformed." };
  }
  const privacy = privacyControls(value.privacy);
  if (!privacy) {
    return { ok: false, error: "Local state privacy controls are malformed." };
  }
  const sessions = sessionRecords(value.recentSessions);
  if (!sessions) {
    return { ok: false, error: "Local state recent sessions are malformed." };
  }
  const events = replayEvents(value.replayEvents);
  if (!events) {
    return { ok: false, error: "Local state replay events are malformed." };
  }

  return {
    ok: true,
    state: {
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      updatedAt: value.updatedAt,
      retention,
      sessionIndex: index,
      privacy,
      recentSessions: sessions,
      replayEvents: events
    }
  };
}

function retentionPolicy(value: unknown): LocalStateRetentionPolicy | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["maxRecentSessions", "maxReplayEvents"])) {
    return null;
  }
  if (!positiveInteger(value.maxRecentSessions) || !positiveInteger(value.maxReplayEvents)) {
    return null;
  }
  return {
    maxRecentSessions: value.maxRecentSessions,
    maxReplayEvents: value.maxReplayEvents
  };
}

function sessionIndex(value: unknown): LocalStateSessionIndex | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["updatedAt", "totalSessions", "workspaces"])) {
    return null;
  }
  if (typeof value.updatedAt !== "string" || !nonNegativeInteger(value.totalSessions) || !Array.isArray(value.workspaces)) {
    return null;
  }
  const workspaces: LocalStateWorkspaceSessionIndex[] = [];
  for (const entry of value.workspaces) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, ["workspace", "sessionCount", "latestUpdatedAt", "sessionIds"])) {
      return null;
    }
    if (
      typeof entry.workspace !== "string" ||
      !positiveInteger(entry.sessionCount) ||
      typeof entry.latestUpdatedAt !== "string" ||
      !stringArray(entry.sessionIds)
    ) {
      return null;
    }
    workspaces.push({
      workspace: entry.workspace,
      sessionCount: entry.sessionCount,
      latestUpdatedAt: entry.latestUpdatedAt,
      sessionIds: entry.sessionIds
    });
  }
  return {
    updatedAt: value.updatedAt,
    totalSessions: value.totalSessions,
    workspaces
  };
}

function privacyControls(value: unknown): LocalStatePrivacyControls | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["scope", "stateDirectory", "rawPayloads", "clearHistory"])) {
    return null;
  }
  if (
    value.scope !== "workspace" ||
    typeof value.stateDirectory !== "string" ||
    value.rawPayloads !== "disabled" ||
    value.clearHistory !== "recent-sessions-and-replay-events"
  ) {
    return null;
  }
  return {
    scope: "workspace",
    stateDirectory: value.stateDirectory,
    rawPayloads: "disabled",
    clearHistory: "recent-sessions-and-replay-events"
  };
}

function sessionRecords(value: unknown): LocalStateSessionRecord[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const sessions: LocalStateSessionRecord[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, [
      "sessionId",
      "workspace",
      "updatedAt",
      "loadedFromEnv",
      "model"
    ])) {
      return null;
    }
    if (
      typeof entry.sessionId !== "string" ||
      typeof entry.workspace !== "string" ||
      typeof entry.updatedAt !== "string" ||
      !optionalBoolean(entry.loadedFromEnv) ||
      !optionalString(entry.model)
    ) {
      return null;
    }
    sessions.push({
      sessionId: entry.sessionId,
      workspace: entry.workspace,
      updatedAt: entry.updatedAt,
      loadedFromEnv: entry.loadedFromEnv,
      model: entry.model
    });
  }
  return sessions;
}

function replayEvents(value: unknown): LocalStateReplayEvent[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const events: LocalStateReplayEvent[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, [
      "id",
      "type",
      "timestamp",
      "sequence",
      "correlationId",
      "parentId",
      "targetClientId",
      "source",
      "event"
    ])) {
      return null;
    }
    if (
      typeof entry.id !== "string" ||
      typeof entry.type !== "string" ||
      typeof entry.timestamp !== "string" ||
      !optionalNumber(entry.sequence) ||
      !optionalString(entry.correlationId) ||
      !optionalString(entry.parentId) ||
      !optionalString(entry.targetClientId) ||
      !optionalString(entry.source)
    ) {
      return null;
    }
    events.push({
      id: entry.id,
      type: entry.type,
      timestamp: entry.timestamp,
      sequence: entry.sequence,
      correlationId: entry.correlationId,
      parentId: entry.parentId,
      targetClientId: entry.targetClientId,
      source: entry.source,
      event: entry.event
    });
  }
  return events;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function nonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function optionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === "boolean";
}

function optionalNumber(value: unknown): value is number | undefined {
  return value === undefined || typeof value === "number";
}

function optionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
