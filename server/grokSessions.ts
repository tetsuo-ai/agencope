import {
  closeSync,
  existsSync,
  openSync,
  lstatSync,
  readSync,
  readFileSync,
  readdirSync
} from "node:fs";
import { createHash } from "node:crypto";
import type { Dirent, Stats } from "node:fs";
import { join } from "node:path";
import type { AgentScopeEvent, PlanEntry } from "../src/lib/events";
import { migrateAgentScopeEvent } from "../src/lib/events";
import { redactSecrets, sanitizeForDisplay, type AgentScopeConfig } from "./config";
import type { JsonRpcNotification } from "./acp/AcpTypes";
import { normalizeUpdate } from "./acp/normalizeUpdate";

export const AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION = 1;
export const GROK_SESSION_SUMMARY_MAX_BYTES = 128 * 1024;
export const GROK_SESSION_SIGNALS_MAX_BYTES = 64 * 1024;
export const GROK_SESSION_DISCOVERY_LIMIT = 200;
export const GROK_SESSION_DISK_ENTRY_LIMIT = 2_000;
export const GROK_SESSION_REPLAY_MAX_BYTES = 5 * 1024 * 1024;
export const GROK_SESSION_REPLAY_MAX_LINES = 5_000;
export const GROK_SESSION_CHAT_HISTORY_MAX_BYTES = 512 * 1024;
export const GROK_SESSION_CHAT_HISTORY_MAX_LINES = 200;
export const GROK_SESSION_REWIND_MAX_BYTES = 256 * 1024;
export const GROK_SESSION_REWIND_MAX_LINES = 100;
export const GROK_SESSION_PLAN_MAX_BYTES = 128 * 1024;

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

export type GrokSessionReplayRequestValidation =
  | { ok: true; sessionKey: string }
  | { ok: false; error: string };

export interface GrokSessionsApiSnapshot {
  schemaVersion: typeof AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION;
  root: string;
  sessions: GrokSessionSummary[];
  warnings: string[];
}

interface BoundedJsonResult {
  value: Record<string, unknown> | null;
  warning: string | null;
}

interface DiskUsageResult {
  bytes: number;
  truncated: boolean;
}

interface TextPrefixResult {
  text: string;
  bytesRead: number;
  totalBytes: number;
  truncated: boolean;
  warning: string | null;
}

interface JsonlLinesResult {
  lines: Array<{ lineNumber: number; text: string }>;
  progress: GrokSessionReplayProgress;
  quarantine: GrokSessionReplayQuarantineEntry[];
  warnings: string[];
}

interface ReplaySessionEntry {
  sessionKey: string;
  encodedWorkspace: string;
  workspaceDir: string;
  sessionId: string;
  sessionDir: string;
  workspace: string;
  warnings: string[];
}

interface GrokSessionFileSystem {
  existsSync: (path: string) => boolean;
  lstatSync: (path: string) => Stats;
  readFileSync: (path: string, encoding: BufferEncoding) => string;
  readdirSync: (path: string, options: { withFileTypes: true }) => Dirent[];
  openSync?: typeof openSync;
  readSync?: typeof readSync;
  closeSync?: typeof closeSync;
}

const nodeFileSystem: GrokSessionFileSystem = {
  closeSync,
  existsSync,
  lstatSync,
  openSync,
  readSync,
  readFileSync,
  readdirSync
};

export function inspectGrokSessions(
  config: Pick<AgentScopeConfig, "home">,
  fileSystem: GrokSessionFileSystem = nodeFileSystem
): GrokSessionsApiSnapshot {
  const root = config.home ? join(config.home, ".grok", "sessions") : "";
  const warnings: string[] = [];
  if (!config.home) {
    warnings.push("Home directory is unavailable; Grok sessions cannot be inspected.");
    return snapshot(root, [], warnings);
  }
  if (!fileSystem.existsSync(root)) {
    warnings.push("Grok sessions directory is not present.");
    return snapshot(displayPath(root, config.home), [], warnings);
  }

  const sessions = discoverSessionDirs(root, warnings, fileSystem)
    .map((entry) => summarizeSession(entry, config.home, fileSystem))
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, GROK_SESSION_DISCOVERY_LIMIT);

  return snapshot(displayPath(root, config.home), sessions, warnings);
}

export function validateGrokSessionReplayRequest(value: unknown): GrokSessionReplayRequestValidation {
  if (!isRecord(value) || !hasOnlyKeys(value, ["sessionKey"])) {
    return { ok: false, error: "Grok session replay request has an unsupported shape." };
  }
  if (typeof value.sessionKey !== "string" || !/^[a-f0-9]{32}$/.test(value.sessionKey)) {
    return { ok: false, error: "Grok session replay requires a valid sessionKey." };
  }
  return { ok: true, sessionKey: value.sessionKey };
}

export function inspectGrokSessionReplay(
  config: Pick<AgentScopeConfig, "home">,
  sessionKey: string,
  fileSystem: GrokSessionFileSystem = nodeFileSystem
): GrokSessionReplaySnapshot | null {
  const session = findReplaySession(config, sessionKey, fileSystem);
  if (!session) {
    return null;
  }

  const warnings = [...session.warnings];
  const summary = readBoundedJson(
    join(session.sessionDir, "summary.json"),
    "summary.json",
    GROK_SESSION_SUMMARY_MAX_BYTES,
    fileSystem
  );
  pushWarning(warnings, summary.warning);
  warnForUnsupportedSummarySchema(summary.value ?? {}, warnings);

  const updateReplay = readUpdateReplay(session, fileSystem);
  const chatHistory = readChatHistory(session, fileSystem);
  const rewindPoints = readRewindPoints(session, fileSystem);
  const plan = replayPlanState(session, updateReplay.events, fileSystem);
  const allWarnings = [
    ...warnings,
    ...updateReplay.warnings,
    ...chatHistory.warnings,
    ...rewindPoints.warnings,
    ...plan.warnings
  ].map(safeDisplayString);

  return {
    schemaVersion: AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION,
    sessionKey,
    sessionId: safeDisplayString(session.sessionId),
    workspace: session.workspace,
    status: allWarnings.length > 0 || updateReplay.quarantine.length > 0 ? "warning" : "ready",
    events: updateReplay.events,
    chatHistory: chatHistory.entries,
    plan: {
      source: plan.source,
      entries: plan.entries
    },
    rewindPoints: rewindPoints.points,
    progress: updateReplay.progress,
    quarantine: [
      ...updateReplay.quarantine,
      ...chatHistory.quarantine,
      ...rewindPoints.quarantine,
      ...plan.quarantine
    ],
    warnings: allWarnings
  };
}

export function createGrokSessionKey(encodedWorkspace: string, sessionId: string): string {
  return createHash("sha256")
    .update(encodedWorkspace)
    .update("\0")
    .update(sessionId)
    .digest("hex")
    .slice(0, 32);
}

function snapshot(
  root: string,
  sessions: GrokSessionSummary[],
  warnings: string[]
): GrokSessionsApiSnapshot {
  return {
    schemaVersion: AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION,
    root,
    sessions,
    warnings
  };
}

function discoverSessionDirs(
  root: string,
  warnings: string[],
  fileSystem: GrokSessionFileSystem
): Array<{ encodedWorkspace: string; workspaceDir: string; sessionId: string; sessionDir: string }> {
  const entries: Array<{ encodedWorkspace: string; workspaceDir: string; sessionId: string; sessionDir: string }> = [];
  for (const workspace of safeReadDir(root, fileSystem)) {
    if (!workspace.isDirectory()) {
      continue;
    }
    const workspaceDir = join(root, workspace.name);
    for (const session of safeReadDir(workspaceDir, fileSystem)) {
      if (session.isDirectory()) {
        entries.push({
          encodedWorkspace: workspace.name,
          workspaceDir,
          sessionId: session.name,
          sessionDir: join(workspaceDir, session.name)
        });
      }
    }
  }
  if (entries.length > GROK_SESSION_DISCOVERY_LIMIT) {
    warnings.push(`Grok session discovery was limited to ${GROK_SESSION_DISCOVERY_LIMIT} recent sessions.`);
  }
  return entries;
}

function summarizeSession(
  entry: { encodedWorkspace: string; sessionId: string; sessionDir: string },
  home: string,
  fileSystem: GrokSessionFileSystem
): GrokSessionSummary {
  const warnings: string[] = [];
  const stats = safeStat(entry.sessionDir, fileSystem);
  const summary = readBoundedJson(
    join(entry.sessionDir, "summary.json"),
    "summary.json",
    GROK_SESSION_SUMMARY_MAX_BYTES,
    fileSystem
  );
  const signals = readBoundedJson(
    join(entry.sessionDir, "signals.json"),
    "signals.json",
    GROK_SESSION_SIGNALS_MAX_BYTES,
    fileSystem
  );
  const disk = diskUsage(entry.sessionDir, fileSystem);
  const decodedWorkspace = decodeWorkspace(entry.encodedWorkspace, warnings);
  const workspace = displayPath(safeDisplayString(decodedWorkspace), home);
  const summaryRecord = summary.value ?? {};
  const signalsRecord = signals.value ?? {};

  pushWarning(warnings, summary.warning);
  pushWarning(warnings, signals.warning);
  if (disk.truncated) {
    warnings.push(`Disk footprint was truncated after ${GROK_SESSION_DISK_ENTRY_LIMIT} entries.`);
  }

  return {
    sessionKey: createGrokSessionKey(entry.encodedWorkspace, entry.sessionId),
    sessionId: safeDisplayString(entry.sessionId),
    workspace,
    encodedWorkspace: encodeURIComponent(workspace),
    title: safeDisplayString(stringField(summaryRecord, ["title"]) ?? "Untitled session"),
    model: safeDisplayString(stringField(summaryRecord, ["model"]) ?? "unknown"),
    createdAt: isoTime(stringField(summaryRecord, ["created_at", "createdAt"]), stats),
    updatedAt: isoTime(stringField(summaryRecord, ["updated_at", "updatedAt"]), stats),
    messageCount: numberField(summaryRecord, ["message_count", "messageCount"]),
    parentSessionId: nullableDisplayString(stringField(summaryRecord, ["parent_session_id", "parentSessionId"])),
    turnCount: numberField(signalsRecord, ["turn_count", "turnCount", "turns"]),
    tokenUsage: tokenUsage(signalsRecord),
    diskBytes: disk.bytes,
    status: warnings.length > 0 ? "warning" : "ready",
    warnings
  };
}

function findReplaySession(
  config: Pick<AgentScopeConfig, "home">,
  sessionKey: string,
  fileSystem: GrokSessionFileSystem
): ReplaySessionEntry | null {
  if (!config.home) {
    return null;
  }
  const root = join(config.home, ".grok", "sessions");
  if (!fileSystem.existsSync(root)) {
    return null;
  }

  for (const entry of discoverSessionDirs(root, [], fileSystem)) {
    if (createGrokSessionKey(entry.encodedWorkspace, entry.sessionId) !== sessionKey) {
      continue;
    }
    const warnings: string[] = [];
    const decodedWorkspace = decodeWorkspace(entry.encodedWorkspace, warnings);
    return {
      ...entry,
      sessionKey,
      workspace: displayPath(safeDisplayString(decodedWorkspace), config.home),
      warnings
    };
  }
  return null;
}

function warnForUnsupportedSummarySchema(record: Record<string, unknown>, warnings: string[]): void {
  const chatFormatVersion = numberField(record, ["chat_format_version", "chatFormatVersion"]);
  if (chatFormatVersion !== null && chatFormatVersion !== 1) {
    warnings.push(`Unsupported chat history schema version ${chatFormatVersion}; replay is best-effort.`);
  }
}

function readUpdateReplay(
  session: ReplaySessionEntry,
  fileSystem: GrokSessionFileSystem
): {
  events: AgentScopeEvent[];
  progress: GrokSessionReplayProgress;
  quarantine: GrokSessionReplayQuarantineEntry[];
  warnings: string[];
} {
  const lines = readJsonlLines(
    join(session.sessionDir, "updates.jsonl"),
    "updates.jsonl",
    GROK_SESSION_REPLAY_MAX_BYTES,
    GROK_SESSION_REPLAY_MAX_LINES,
    fileSystem
  );
  const events: AgentScopeEvent[] = [];
  const quarantine = [...lines.quarantine];

  for (const line of lines.lines) {
    try {
      const parsed = JSON.parse(line.text) as unknown;
      const normalized = normalizeReplayEntry(parsed, session, line.lineNumber);
      normalized.forEach((event, eventIndex) => {
        events.push(stabilizeReplayEvent(event, session, line.lineNumber, eventIndex, parsed));
      });
    } catch (error) {
      quarantine.push({
        file: "updates.jsonl",
        line: line.lineNumber,
        reason: error instanceof Error ? error.message : "Replay update could not be parsed."
      });
    }
  }

  return {
    events,
    progress: {
      ...lines.progress,
      eventsRead: events.length
    },
    quarantine,
    warnings: lines.warnings
  };
}

function normalizeReplayEntry(
  value: unknown,
  session: ReplaySessionEntry,
  lineNumber: number
): AgentScopeEvent[] {
  const migrated = migrateReplayEvent(value) ?? migrateReplayEvent(asRecord(value).event);
  if (migrated) {
    return [redactReplayEvent(migrated)];
  }
  if (isUnsupportedAgentScopeEvent(value) || isUnsupportedAgentScopeEvent(asRecord(value).event)) {
    throw new Error("Unsupported AgentScope replay event schema version.");
  }

  const notification = replayNotification(value, session.sessionId);
  const normalized = normalizeUpdate(notification, {
    debugRaw: false,
    workspace: session.workspace
  }).map(redactReplayEvent);
  return normalized;
}

function replayNotification(value: unknown, sessionId: string): JsonRpcNotification {
  const record = asRecord(value);
  if (typeof record.method === "string") {
    return {
      jsonrpc: "2.0",
      method: record.method,
      params: record.params ?? { sessionId, update: record }
    };
  }
  if (typeof record.type === "string" || typeof record.kind === "string") {
    return {
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId,
        update: record
      }
    };
  }
  throw new Error("Unsupported update entry shape.");
}

function migrateReplayEvent(value: unknown): AgentScopeEvent | null {
  const event = migrateAgentScopeEvent(value);
  return event ? redactReplayEvent(event) : null;
}

function isUnsupportedAgentScopeEvent(value: unknown): boolean {
  const record = asRecord(value);
  return typeof record.type === "string" &&
    typeof record.id === "string" &&
    typeof record.timestamp === "string" &&
    typeof record.schemaVersion === "number";
}

function stabilizeReplayEvent(
  event: AgentScopeEvent,
  session: ReplaySessionEntry,
  lineNumber: number,
  eventIndex: number,
  source: unknown
): AgentScopeEvent {
  const timestamp = replayTimestamp(source, event.timestamp, lineNumber);
  return {
    ...event,
    id: `${session.sessionKey}-${lineNumber}-${eventIndex}-${event.type}`,
    timestamp,
    sequence: event.sequence ?? lineNumber,
    correlationId: event.correlationId ?? `${session.sessionId}:${lineNumber}`,
    source: "grok",
    raw: undefined
  };
}

function replayTimestamp(source: unknown, eventTimestamp: string, lineNumber: number): string {
  const record = asRecord(source);
  const update = asRecord(asRecord(record.params).update);
  const candidates = [
    record.timestamp,
    update.timestamp,
    update.created_at,
    update.createdAt,
    eventTimestamp
  ];
  for (const value of candidates) {
    if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
      return new Date(Date.parse(value)).toISOString();
    }
  }
  return new Date(lineNumber).toISOString();
}

function redactReplayEvent(event: AgentScopeEvent): AgentScopeEvent {
  const redacted = redactSecrets(event) as AgentScopeEvent;
  if (redacted.type === "raw_acp_event") {
    return {
      ...redacted,
      payload: undefined,
      raw: undefined
    };
  }
  return {
    ...redacted,
    raw: undefined
  };
}

function readChatHistory(
  session: ReplaySessionEntry,
  fileSystem: GrokSessionFileSystem
): {
  entries: GrokSessionChatEntry[];
  quarantine: GrokSessionReplayQuarantineEntry[];
  warnings: string[];
} {
  const lines = readJsonlLines(
    join(session.sessionDir, "chat_history.jsonl"),
    "chat_history.jsonl",
    GROK_SESSION_CHAT_HISTORY_MAX_BYTES,
    GROK_SESSION_CHAT_HISTORY_MAX_LINES,
    fileSystem
  );
  const entries: GrokSessionChatEntry[] = [];
  const quarantine = [...lines.quarantine];

  for (const line of lines.lines) {
    try {
      const parsed = asRecord(JSON.parse(line.text) as unknown);
      const text = chatText(parsed);
      entries.push({
        id: `${session.sessionKey}-chat-${line.lineNumber}`,
        line: line.lineNumber,
        role: safeDisplayString(String(parsed.type ?? parsed.role ?? "unknown")),
        text,
        syntheticReason: nullableDisplayString(stringField(parsed, ["synthetic_reason", "syntheticReason"]))
      });
    } catch {
      quarantine.push({
        file: "chat_history.jsonl",
        line: line.lineNumber,
        reason: "Chat history entry could not be parsed."
      });
    }
  }

  return {
    entries,
    quarantine,
    warnings: lines.warnings
  };
}

function chatText(record: Record<string, unknown>): string {
  const content = record.content;
  if (typeof content === "string") {
    return safeDisplayString(content);
  }
  if (Array.isArray(content)) {
    return safeDisplayString(content.map((entry) => {
      const nested = asRecord(entry);
      return typeof nested.text === "string" ? nested.text : "";
    }).filter(Boolean).join("\n"));
  }
  const contentRecord = asRecord(content);
  if (typeof contentRecord.text === "string") {
    return safeDisplayString(contentRecord.text);
  }
  if (typeof record.text === "string") {
    return safeDisplayString(record.text);
  }
  return "";
}

function readRewindPoints(
  session: ReplaySessionEntry,
  fileSystem: GrokSessionFileSystem
): {
  points: GrokSessionRewindPoint[];
  quarantine: GrokSessionReplayQuarantineEntry[];
  warnings: string[];
} {
  const lines = readJsonlLines(
    join(session.sessionDir, "rewind_points.jsonl"),
    "rewind_points.jsonl",
    GROK_SESSION_REWIND_MAX_BYTES,
    GROK_SESSION_REWIND_MAX_LINES,
    fileSystem
  );
  const points: GrokSessionRewindPoint[] = [];
  const quarantine = [...lines.quarantine];

  for (const line of lines.lines) {
    try {
      const parsed = asRecord(JSON.parse(line.text) as unknown);
      const warnings: string[] = [];
      const createdAt = isoStringOrNull(parsed.created_at ?? parsed.createdAt, warnings);
      points.push({
        id: `${session.sessionKey}-rewind-${line.lineNumber}`,
        line: line.lineNumber,
        promptIndex: nonNegativeNumberOrNull(parsed.prompt_index ?? parsed.promptIndex),
        createdAt,
        fileSnapshotCount: collectionSize(parsed.file_snapshots ?? parsed.fileSnapshots),
        afterSnapshotCount: collectionSize(parsed.after_snapshots ?? parsed.afterSnapshots),
        status: warnings.length > 0 ? "warning" : "available",
        warnings
      });
    } catch {
      quarantine.push({
        file: "rewind_points.jsonl",
        line: line.lineNumber,
        reason: "Rewind point entry could not be parsed."
      });
    }
  }

  return {
    points,
    quarantine,
    warnings: lines.warnings
  };
}

function replayPlanState(
  session: ReplaySessionEntry,
  events: AgentScopeEvent[],
  fileSystem: GrokSessionFileSystem
): GrokSessionReplayPlanState & {
  warnings: string[];
  quarantine: GrokSessionReplayQuarantineEntry[];
} {
  const fromEvents = [...events].reverse().find((event): event is AgentScopeEvent & { type: "plan_updated" } =>
    event.type === "plan_updated"
  );
  if (fromEvents) {
    return {
      source: "updates.jsonl",
      entries: fromEvents.entries,
      warnings: [],
      quarantine: []
    };
  }

  const planPath = join(session.sessionDir, "plan.json");
  const plan = readBoundedJson(planPath, "plan.json", GROK_SESSION_PLAN_MAX_BYTES, fileSystem);
  const warnings: string[] = [];
  pushWarning(warnings, plan.warning);
  if (!plan.value) {
    return {
      source: "none",
      entries: [],
      warnings,
      quarantine: []
    };
  }
  const entries = planEntriesFromUnknown(plan.value.entries ?? plan.value.plan);
  if (!entries) {
    return {
      source: "none",
      entries: [],
      warnings,
      quarantine: [{
        file: "plan.json",
        line: null,
        reason: "plan.json did not contain supported plan entries."
      }]
    };
  }
  return {
    source: "plan.json",
    entries,
    warnings,
    quarantine: []
  };
}

function planEntriesFromUnknown(value: unknown): PlanEntry[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.map((entry, index) => {
    if (typeof entry === "string") {
      return { id: String(index), text: safeDisplayString(entry) };
    }
    const record = asRecord(entry);
    return {
      id: safeDisplayString(String(record.id ?? index)),
      text: safeDisplayString(String(record.text ?? record.content ?? record.title ?? "")),
      status: nullableDisplayString(stringField(record, ["status", "state"])) ?? undefined
    };
  });
}

function readJsonlLines(
  path: string,
  label: "updates.jsonl" | "chat_history.jsonl" | "rewind_points.jsonl",
  maxBytes: number,
  maxLines: number,
  fileSystem: GrokSessionFileSystem
): JsonlLinesResult {
  const text = readTextPrefix(path, label, maxBytes, fileSystem);
  const quarantine: GrokSessionReplayQuarantineEntry[] = [];
  const warnings: string[] = [];
  pushWarning(warnings, text.warning);
  if (!text.text) {
    return {
      lines: [],
      progress: replayProgress(text, 0, 0, maxBytes, maxLines),
      quarantine,
      warnings
    };
  }

  const ended = /\r?\n$/.test(text.text);
  const rawLines = text.text.split(/\r?\n/);
  if (ended) {
    rawLines.pop();
  }
  if (text.truncated && !ended) {
    rawLines.pop();
    quarantine.push({
      file: label,
      line: null,
      reason: `${label} was truncated in the middle of a line.`
    });
  }
  const selected = rawLines.slice(0, maxLines);
  if (rawLines.length > maxLines) {
    warnings.push(`${label} replay was limited to ${maxLines} entries.`);
  }

  return {
    lines: selected.map((line, index) => ({ lineNumber: index + 1, text: line })),
    progress: replayProgress(text, selected.length, 0, maxBytes, maxLines, rawLines.length > maxLines),
    quarantine,
    warnings
  };
}

function readTextPrefix(
  path: string,
  label: string,
  maxBytes: number,
  fileSystem: GrokSessionFileSystem
): TextPrefixResult {
  const stats = safeStat(path, fileSystem);
  if (!stats) {
    return {
      text: "",
      bytesRead: 0,
      totalBytes: 0,
      truncated: false,
      warning: `${label} is missing.`
    };
  }
  if (!stats.isFile()) {
    return {
      text: "",
      bytesRead: 0,
      totalBytes: stats.size,
      truncated: false,
      warning: `${label} is not a file.`
    };
  }

  const bytesToRead = Math.min(stats.size, maxBytes);
  try {
    const descriptorFileSystem = descriptorReader(fileSystem);
    const text = stats.size <= maxBytes || !descriptorFileSystem
      ? fileSystem.readFileSync(path, "utf8").slice(0, bytesToRead)
      : readTextPrefixWithDescriptor(path, bytesToRead, descriptorFileSystem);
    return {
      text,
      bytesRead: Buffer.byteLength(text, "utf8"),
      totalBytes: stats.size,
      truncated: stats.size > maxBytes,
      warning: stats.size > maxBytes ? `${label} exceeded ${maxBytes} bytes and was partially replayed.` : null
    };
  } catch {
    return {
      text: "",
      bytesRead: 0,
      totalBytes: stats.size,
      truncated: false,
      warning: `${label} could not be read; check local file permissions.`
    };
  }
}

function descriptorReader(
  fileSystem: GrokSessionFileSystem
): Required<Pick<GrokSessionFileSystem, "openSync" | "readSync" | "closeSync">> | null {
  return fileSystem.openSync && fileSystem.readSync && fileSystem.closeSync
    ? {
        openSync: fileSystem.openSync,
        readSync: fileSystem.readSync,
        closeSync: fileSystem.closeSync
      }
    : null;
}

function readTextPrefixWithDescriptor(
  path: string,
  bytesToRead: number,
  fileSystem: Required<Pick<GrokSessionFileSystem, "openSync" | "readSync" | "closeSync">>
): string {
  const fd = fileSystem.openSync(path, "r");
  try {
    const buffer = Buffer.alloc(bytesToRead);
    const bytesRead = fileSystem.readSync(fd, buffer, 0, bytesToRead, 0);
    return buffer.subarray(0, bytesRead).toString("utf8");
  } finally {
    fileSystem.closeSync(fd);
  }
}

function replayProgress(
  text: TextPrefixResult,
  entriesRead: number,
  eventsRead: number,
  limitBytes: number,
  limitEntries: number,
  entriesTruncated = false
): GrokSessionReplayProgress {
  return {
    bytesRead: text.bytesRead,
    totalBytes: text.totalBytes,
    entriesRead,
    eventsRead,
    truncated: text.truncated || entriesTruncated,
    limitBytes,
    limitEntries
  };
}

function readBoundedJson(
  path: string,
  label: string,
  maxBytes: number,
  fileSystem: GrokSessionFileSystem
): BoundedJsonResult {
  const stats = safeStat(path, fileSystem);
  if (!stats) {
    return { value: null, warning: null };
  }
  if (!stats.isFile()) {
    return { value: null, warning: `${label} is not a file.` };
  }
  if (stats.size > maxBytes) {
    return { value: null, warning: `${label} exceeds the ${maxBytes} byte metadata limit.` };
  }
  try {
    const parsed = JSON.parse(fileSystem.readFileSync(path, "utf8")) as unknown;
    return isRecord(parsed)
      ? { value: parsed, warning: null }
      : { value: null, warning: `${label} did not contain a JSON object.` };
  } catch {
    return { value: null, warning: `${label} could not be parsed.` };
  }
}

function diskUsage(path: string, fileSystem: GrokSessionFileSystem): DiskUsageResult {
  const stack = [path];
  let bytes = 0;
  let entries = 0;
  let truncated = false;
  while (stack.length > 0) {
    const current = stack.pop() as string;
    const stats = safeStat(current, fileSystem);
    if (!stats) {
      continue;
    }
    bytes += stats.size;
    entries += 1;
    if (entries >= GROK_SESSION_DISK_ENTRY_LIMIT) {
      truncated = stack.length > 0;
      stack.length = 0;
      continue;
    }
    if (stats.isDirectory()) {
      for (const child of safeReadDir(current, fileSystem)) {
        stack.push(join(current, child.name));
      }
    }
  }
  return { bytes, truncated };
}

function tokenUsage(record: Record<string, unknown>): GrokSessionTokenUsage | null {
  const source = recordField(record, ["token_usage", "tokenUsage", "usage"]);
  const usage = isRecord(source) ? source : record;
  const input = numberField(usage, ["input", "input_tokens", "prompt_tokens"]);
  const output = numberField(usage, ["output", "output_tokens", "completion_tokens"]);
  const total = numberField(usage, ["total", "total_tokens"]);
  const result: GrokSessionTokenUsage = {};
  if (input !== null) {
    result.input = input;
  }
  if (output !== null) {
    result.output = output;
  }
  if (total !== null) {
    result.total = total;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function isoTime(value: string | null, stats: Stats | null): string {
  const parsed = value ? Date.parse(value) : Number.NaN;
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString();
  }
  return (stats?.mtime ?? new Date(0)).toISOString();
}

function decodeWorkspace(encodedWorkspace: string, warnings: string[]): string {
  try {
    return decodeURIComponent(encodedWorkspace);
  } catch {
    warnings.push("Workspace path encoding could not be decoded.");
    return encodedWorkspace;
  }
}

function stringField(record: Record<string, unknown>, keys: string[]): string | null {
  const value = recordField(record, keys);
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function numberField(record: Record<string, unknown>, keys: string[]): number | null {
  const value = recordField(record, keys);
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function recordField(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      return record[key];
    }
  }
  return null;
}

function nullableDisplayString(value: string | null): string | null {
  return value === null ? null : safeDisplayString(value);
}

function safeDisplayString(value: string): string {
  const safe = sanitizeForDisplay(value, 512);
  return typeof safe === "string" ? safe : safe.preview;
}

function displayPath(path: string, home: string): string {
  return safeDisplayString(path.replace(home, "~"));
}

function pushWarning(warnings: string[], warning: string | null): void {
  if (warning) {
    warnings.push(safeDisplayString(warning));
  }
}

function safeReadDir(path: string, fileSystem: GrokSessionFileSystem): Dirent[] {
  try {
    return fileSystem.readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

function isoStringOrNull(value: unknown, warnings: string[]): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    warnings.push("Timestamp could not be parsed.");
    return null;
  }
  return new Date(parsed).toISOString();
}

function nonNegativeNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function collectionSize(value: unknown): number {
  if (Array.isArray(value)) {
    return value.length;
  }
  if (isRecord(value)) {
    return Object.keys(value).length;
  }
  return 0;
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key));
}

function safeStat(path: string, fileSystem: GrokSessionFileSystem): Stats | null {
  try {
    return fileSystem.lstatSync(path);
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
