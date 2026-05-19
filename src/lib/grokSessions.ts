import { httpApiUrl } from "./client";

export const AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION = 1;
export const GROK_SESSION_RENDER_LIMIT = 20;

export type GrokSessionSummaryStatus = "ready" | "warning";

export interface GrokSessionTokenUsage {
  input?: number;
  output?: number;
  total?: number;
}

export interface GrokSessionSummary {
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

export interface GrokSessionsApiSnapshot {
  schemaVersion: typeof AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION;
  root: string;
  sessions: GrokSessionSummary[];
  warnings: string[];
}

type GrokSessionsApiResult =
  | { ok: true; snapshot: GrokSessionsApiSnapshot }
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

function sessionSummaries(value: unknown[]): GrokSessionSummary[] | null {
  const sessions: GrokSessionSummary[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !hasOnlyKeys(entry, [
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
