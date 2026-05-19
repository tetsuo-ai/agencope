import { httpApiUrl } from "./client";
import { migrateAgentScopeEvent, type AgentScopeEvent, type PlanEntry } from "./events";

export const AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION = 1;
export const GROK_SESSION_RENDER_LIMIT = 20;

export type GrokSessionSummaryStatus = "ready" | "warning";

export interface GrokSessionTokenUsage {
  input?: number;
  output?: number;
  total?: number;
}

export interface GrokSessionSummary {
  sessionKey: string;
  sessionId: string;
  workspace: string;
  encodedWorkspace: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number | null;
  parentSessionId: string | null;
  turnCount: number | null;
  tokenUsage: GrokSessionTokenUsage | null;
  diskBytes: number;
  status: GrokSessionSummaryStatus;
  warnings: string[];
}

export interface GrokSessionReplayProgress {
  bytesRead: number;
  totalBytes: number;
  entriesRead: number;
  eventsRead: number;
  truncated: boolean;
  limitBytes: number;
  limitEntries: number;
}

export interface GrokSessionReplayQuarantineEntry {
  file: "updates.jsonl" | "chat_history.jsonl" | "rewind_points.jsonl" | "plan.json";
  line: number | null;
  reason: string;
}

export interface GrokSessionChatEntry {
  id: string;
  line: number;
  role: string;
  text: string;
  syntheticReason: string | null;
}

export interface GrokSessionRewindPoint {
  id: string;
  line: number;
  promptIndex: number | null;
  createdAt: string | null;
  fileSnapshotCount: number;
  afterSnapshotCount: number;
  status: "available" | "warning";
  warnings: string[];
}

export interface GrokSessionReplayPlanState {
  source: "updates.jsonl" | "plan.json" | "none";
  entries: PlanEntry[];
}

export interface GrokSessionReplaySnapshot {
  schemaVersion: typeof AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION;
  sessionKey: string;
  sessionId: string;
  workspace: string;
  status: GrokSessionSummaryStatus;
  events: AgentScopeEvent[];
  chatHistory: GrokSessionChatEntry[];
  plan: GrokSessionReplayPlanState;
  rewindPoints: GrokSessionRewindPoint[];
  progress: GrokSessionReplayProgress;
  quarantine: GrokSessionReplayQuarantineEntry[];
  warnings: string[];
}

export interface GrokSessionsApiSnapshot {
  schemaVersion: typeof AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION;
  root: string;
  sessions: GrokSessionSummary[];
  warnings: string[];
}

type GrokSessionsApiResult =
  | { ok: true; snapshot: GrokSessionsApiSnapshot }
  | { ok: false; error: string };

type GrokSessionReplayApiResult =
  | { ok: true; snapshot: GrokSessionReplaySnapshot }
  | { ok: false; error: string };

export async function fetchGrokSessionsSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<GrokSessionsApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/grok-sessions", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Grok sessions request failed with HTTP ${response.status}.`);
  }

  const parsed = validateGrokSessionsApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export async function fetchGrokSessionReplaySnapshot(
  sessionKey: string,
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<GrokSessionReplaySnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/grok-sessions/replay", configuredWebSocketUrl), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({ sessionKey })
  });
  if (!response.ok) {
    throw new Error(`Grok session replay request failed with HTTP ${response.status}.`);
  }

  const parsed = validateGrokSessionReplayApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateGrokSessionsApiResponse(value: unknown): GrokSessionsApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, ["schemaVersion", "root", "sessions", "warnings"])) {
    return { ok: false, error: "Grok sessions response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION) {
    return { ok: false, error: "Grok sessions response schema is unsupported." };
  }
  if (typeof value.root !== "string" || !stringArray(value.warnings) || !Array.isArray(value.sessions)) {
    return { ok: false, error: "Grok sessions response fields are malformed." };
  }

  const sessions = sessionSummaries(value.sessions);
  if (!sessions) {
    return { ok: false, error: "Grok sessions summaries are malformed." };
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION,
      root: value.root,
      sessions,
      warnings: value.warnings
    }
  };
}

export function validateGrokSessionReplayApiResponse(value: unknown): GrokSessionReplayApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "sessionKey",
    "sessionId",
    "workspace",
    "status",
    "events",
    "chatHistory",
    "plan",
    "rewindPoints",
    "progress",
    "quarantine",
    "warnings"
  ])) {
    return { ok: false, error: "Grok session replay response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION) {
    return { ok: false, error: "Grok session replay response schema is unsupported." };
  }
  if (
    typeof value.sessionKey !== "string" ||
    typeof value.sessionId !== "string" ||
    typeof value.workspace !== "string" ||
    !sessionStatus(value.status) ||
    !Array.isArray(value.events) ||
    !Array.isArray(value.chatHistory) ||
    !replayPlan(value.plan) ||
    !Array.isArray(value.rewindPoints) ||
    !replayProgress(value.progress) ||
    !Array.isArray(value.quarantine) ||
    !stringArray(value.warnings)
  ) {
    return { ok: false, error: "Grok session replay response fields are malformed." };
  }

  const events = value.events.map((event) => migrateAgentScopeEvent(event));
  if (events.some((event) => event === null)) {
    return { ok: false, error: "Grok session replay events are malformed." };
  }
  if (!value.chatHistory.every(chatEntry) || !value.rewindPoints.every(rewindPoint)) {
    return { ok: false, error: "Grok session replay metadata is malformed." };
  }
  if (!value.quarantine.every(quarantineEntry)) {
    return { ok: false, error: "Grok session replay quarantine is malformed." };
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION,
      sessionKey: value.sessionKey,
      sessionId: value.sessionId,
      workspace: value.workspace,
      status: value.status,
      events: events as AgentScopeEvent[],
      chatHistory: value.chatHistory,
      plan: value.plan,
      rewindPoints: value.rewindPoints,
      progress: value.progress,
      quarantine: value.quarantine,
      warnings: value.warnings
    }
  };
}

function sessionSummaries(value: unknown[]): GrokSessionSummary[] | null {
  const sessions: GrokSessionSummary[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, [
      "sessionKey",
      "sessionId",
      "workspace",
      "encodedWorkspace",
      "title",
      "model",
      "createdAt",
      "updatedAt",
      "messageCount",
      "parentSessionId",
      "turnCount",
      "tokenUsage",
      "diskBytes",
      "status",
      "warnings"
    ])) {
      return null;
    }
    if (
      typeof entry.sessionKey !== "string" ||
      typeof entry.sessionId !== "string" ||
      typeof entry.workspace !== "string" ||
      typeof entry.encodedWorkspace !== "string" ||
      typeof entry.title !== "string" ||
      typeof entry.model !== "string" ||
      typeof entry.createdAt !== "string" ||
      typeof entry.updatedAt !== "string" ||
      !optionalNumberOrNull(entry.messageCount) ||
      !optionalStringOrNull(entry.parentSessionId) ||
      !optionalNumberOrNull(entry.turnCount) ||
      !tokenUsageOrNull(entry.tokenUsage) ||
      typeof entry.diskBytes !== "number" ||
      !sessionStatus(entry.status) ||
      !stringArray(entry.warnings)
    ) {
      return null;
    }
    sessions.push({
      sessionKey: entry.sessionKey,
      sessionId: entry.sessionId,
      workspace: entry.workspace,
      encodedWorkspace: entry.encodedWorkspace,
      title: entry.title,
      model: entry.model,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      messageCount: entry.messageCount,
      parentSessionId: entry.parentSessionId,
      turnCount: entry.turnCount,
      tokenUsage: entry.tokenUsage,
      diskBytes: entry.diskBytes,
      status: entry.status,
      warnings: entry.warnings
    });
  }
  return sessions;
}

function replayProgress(value: unknown): value is GrokSessionReplayProgress {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "bytesRead",
      "totalBytes",
      "entriesRead",
      "eventsRead",
      "truncated",
      "limitBytes",
      "limitEntries"
    ]) &&
    typeof value.bytesRead === "number" &&
    typeof value.totalBytes === "number" &&
    typeof value.entriesRead === "number" &&
    typeof value.eventsRead === "number" &&
    typeof value.truncated === "boolean" &&
    typeof value.limitBytes === "number" &&
    typeof value.limitEntries === "number";
}

function replayPlan(value: unknown): value is GrokSessionReplayPlanState {
  return isRecord(value) &&
    hasOnlyKeys(value, ["source", "entries"]) &&
    (value.source === "updates.jsonl" || value.source === "plan.json" || value.source === "none") &&
    Array.isArray(value.entries) &&
    value.entries.every(planEntry);
}

function planEntry(value: unknown): value is PlanEntry {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "text", "status"]) &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    optionalString(value.status);
}

function chatEntry(value: unknown): value is GrokSessionChatEntry {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "line", "role", "text", "syntheticReason"]) &&
    typeof value.id === "string" &&
    typeof value.line === "number" &&
    typeof value.role === "string" &&
    typeof value.text === "string" &&
    optionalStringOrNull(value.syntheticReason);
}

function rewindPoint(value: unknown): value is GrokSessionRewindPoint {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "id",
      "line",
      "promptIndex",
      "createdAt",
      "fileSnapshotCount",
      "afterSnapshotCount",
      "status",
      "warnings"
    ]) &&
    typeof value.id === "string" &&
    typeof value.line === "number" &&
    optionalNumberOrNull(value.promptIndex) &&
    optionalStringOrNull(value.createdAt) &&
    typeof value.fileSnapshotCount === "number" &&
    typeof value.afterSnapshotCount === "number" &&
    (value.status === "available" || value.status === "warning") &&
    stringArray(value.warnings);
}

function quarantineEntry(value: unknown): value is GrokSessionReplayQuarantineEntry {
  return isRecord(value) &&
    hasOnlyKeys(value, ["file", "line", "reason"]) &&
    (
      value.file === "updates.jsonl" ||
      value.file === "chat_history.jsonl" ||
      value.file === "rewind_points.jsonl" ||
      value.file === "plan.json"
    ) &&
    optionalNumberOrNull(value.line) &&
    typeof value.reason === "string";
}

function tokenUsageOrNull(value: unknown): value is GrokSessionTokenUsage | null {
  if (value === null) {
    return true;
  }
  if (!isRecord(value) || !hasOnlyKeys(value, ["input", "output", "total"])) {
    return false;
  }
  return optionalNumber(value.input) && optionalNumber(value.output) && optionalNumber(value.total);
}

function sessionStatus(value: unknown): value is GrokSessionSummaryStatus {
  return value === "ready" || value === "warning";
}

function optionalNumber(value: unknown): value is number | undefined {
  return value === undefined || typeof value === "number";
}

function optionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function optionalNumberOrNull(value: unknown): value is number | null {
  return value === null || typeof value === "number";
}

function optionalStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
