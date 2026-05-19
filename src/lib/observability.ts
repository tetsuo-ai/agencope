import {
  AGENTSCOPE_EVENT_SCHEMA_VERSION,
  AGENTSCOPE_RELEASE_SCHEMA_VERSION,
  migrateAgentScopeEvent,
  type AgentScopeEvent,
  type AgentScopeState,
  type SessionMetadata
} from "./events";
import { httpApiUrl } from "./client";
import { isSecretLikeKey, redactSecretText } from "./redaction";
import { AGENTSCOPE_REPLAY_IMPORT_MAX_BYTES, encodedBytes } from "./security";
import type { TimelineFilterState } from "./timeline";

export const AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION = 1;
export const AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION = 1;
export const OBSERVABILITY_EXPORT_EVENT_LIMIT = 200;
export const OBSERVABILITY_IMPORT_MAX_BYTES = AGENTSCOPE_REPLAY_IMPORT_MAX_BYTES;
export const OBSERVABILITY_TEXT_LIMIT = 4_000;

export type ObservabilitySeverity = "info" | "warning" | "error";

export interface EventLogEntry {
  id: string;
  type: string;
  label: string;
  timestamp: string;
  durationMs: number | null;
  sequence: number | null;
  source: string;
  severity: ObservabilitySeverity;
  correlationId: string | null;
  rawAvailable: boolean;
  payload: AgentScopeEvent;
}

export interface ClientDiagnosticsSnapshot {
  schemaVersion: typeof AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION;
  generatedAt: string;
  eventBacklog: number;
  selectedEventId: string | null;
  currentQuery: string;
  enabledFilters: string[];
  renderErrorCount: number;
  storageWarning: string | null;
}

export interface AgentScopeDiagnosticsSnapshot {
  schemaVersion: typeof AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION;
  generatedAt: string;
  startedAt: string;
  process: {
    connection: AgentScopeState["connection"];
    promptStatus: AgentScopeState["promptStatus"];
    sessionId: string | null;
    eventSequence: number;
    errorCount: number;
    reconnectAttempts: number;
  };
  websocket: {
    activeClients: number;
    listenerCount: number;
    rejectedMessages: number;
    droppedMessages: number;
  };
  http: {
    localOnly: boolean;
    debugRaw: boolean;
  };
  localState: {
    enabled: boolean;
  };
}

export interface ReplayBundle {
  schemaVersion: typeof AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION;
  eventSchemaVersion: typeof AGENTSCOPE_EVENT_SCHEMA_VERSION;
  exportedAt: string;
  session: SessionMetadata;
  events: AgentScopeEvent[];
  diagnostics: {
    eventCount: number;
    exportedEventCount: number;
    truncated: boolean;
  };
  redaction: {
    rawPayloads: "omitted" | "redacted";
    secretValues: "redacted";
  };
  warnings: string[];
}

export interface MarkdownTranscriptExport {
  schemaVersion: typeof AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION;
  eventSchemaVersion: typeof AGENTSCOPE_EVENT_SCHEMA_VERSION;
  exportedAt: string;
  session: SessionMetadata;
  markdown: string;
  redaction: {
    rawPayloads: "omitted";
    secretValues: "redacted";
  };
  warnings: string[];
}

export type ReplayValidationResult =
  | { ok: true; bundle: ReplayBundle; warnings: string[] }
  | { ok: false; error: string };

export type TranscriptExportValidationResult =
  | { ok: true; transcript: MarkdownTranscriptExport; warnings: string[] }
  | { ok: false; error: string };

export type DiagnosticsApiResult =
  | { ok: true; snapshot: AgentScopeDiagnosticsSnapshot }
  | { ok: false; error: string };

export async function fetchDiagnosticsSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<AgentScopeDiagnosticsSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/diagnostics", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Diagnostics request failed with HTTP ${response.status}.`);
  }

  const parsed = validateDiagnosticsSnapshot(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateDiagnosticsSnapshot(value: unknown): DiagnosticsApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "generatedAt",
    "startedAt",
    "process",
    "websocket",
    "http",
    "localState"
  ])) {
    return { ok: false, error: "Diagnostics response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION) {
    return { ok: false, error: "Diagnostics response schema is unsupported." };
  }
  if (
    typeof value.generatedAt !== "string" ||
    typeof value.startedAt !== "string" ||
    !diagnosticProcess(value.process) ||
    !diagnosticWebSocket(value.websocket) ||
    !diagnosticHttp(value.http) ||
    !diagnosticLocalState(value.localState)
  ) {
    return { ok: false, error: "Diagnostics response is malformed." };
  }
  return {
    ok: true,
    snapshot: value as unknown as AgentScopeDiagnosticsSnapshot
  };
}

export function buildEventLogEntries(events: AgentScopeEvent[]): EventLogEntry[] {
  return events.map((event, index) => {
    const previous = index > 0 ? events[index - 1] : null;
    return {
      id: event.id,
      type: event.type,
      label: eventLabel(event),
      timestamp: event.timestamp,
      durationMs: durationBetween(previous?.timestamp, event.timestamp),
      sequence: typeof event.sequence === "number" ? event.sequence : null,
      source: event.source ?? "unknown",
      severity: eventSeverity(event),
      correlationId: event.correlationId ?? null,
      rawAvailable: event.raw !== undefined,
      payload: event
    };
  });
}

export function filterEventLogEntries(
  entries: EventLogEntry[],
  query: string,
  severities: ObservabilitySeverity[]
): EventLogEntry[] {
  const normalizedQuery = query.trim().toLowerCase();
  const allowed = new Set(severities);
  return entries.filter((entry) =>
    allowed.has(entry.severity) &&
    (
      normalizedQuery.length === 0 ||
      [
        entry.id,
        entry.type,
        entry.label,
        entry.source,
        entry.correlationId,
        JSON.stringify(entry.payload)
      ].filter(Boolean).join(" ").toLowerCase().includes(normalizedQuery)
    )
  );
}

export function createClientDiagnostics(
  events: AgentScopeEvent[],
  selectedEventId: string | null,
  query: string,
  filters: TimelineFilterState,
  renderErrors: string[],
  storageWarning: string | null,
  now = new Date().toISOString()
): ClientDiagnosticsSnapshot {
  return {
    schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
    generatedAt: now,
    eventBacklog: events.length,
    selectedEventId,
    currentQuery: query,
    enabledFilters: Object.entries(filters)
      .filter(([, enabled]) => enabled)
      .map(([filter]) => filter),
    renderErrorCount: renderErrors.length,
    storageWarning
  };
}

export function createMarkdownTranscript(events: AgentScopeEvent[], state: AgentScopeState): string {
  const lines = [
    "# AgentScope Transcript",
    "",
    `- Transcript schema: ${AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION}`,
    `- Event schema: ${AGENTSCOPE_EVENT_SCHEMA_VERSION}`,
    `- Session: ${state.session.sessionId ?? "none"}`,
    `- Workspace: ${safeText(state.session.workspace)}`,
    `- Connection: ${state.connection}`,
    `- Raw payloads: omitted`,
    ""
  ];

  for (const event of events.map((entry) => redactEventForExport(entry, false))) {
    lines.push(`## ${eventLabel(event)}`);
    lines.push(`- Time: ${event.timestamp}`);
    if (typeof event.sequence === "number") {
      lines.push(`- Sequence: ${event.sequence}`);
    }
    if (event.correlationId) {
      lines.push(`- Correlation: ${safeText(event.correlationId)}`);
    }
    lines.push("");
    lines.push(markdownBody(event));
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

export function createMarkdownTranscriptExport(
  events: AgentScopeEvent[],
  state: AgentScopeState,
  now = new Date().toISOString()
): MarkdownTranscriptExport {
  return {
    schemaVersion: AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
    eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
    exportedAt: now,
    session: {
      ...state.session,
      workspace: safeText(state.session.workspace)
    },
    markdown: createMarkdownTranscript(events, state),
    redaction: {
      rawPayloads: "omitted",
      secretValues: "redacted"
    },
    warnings: []
  };
}

export function createReplayBundle(
  events: AgentScopeEvent[],
  state: AgentScopeState,
  includeRaw = false,
  now = new Date().toISOString()
): ReplayBundle {
  const truncated = events.length > OBSERVABILITY_EXPORT_EVENT_LIMIT;
  const exportedEvents = events
    .slice(-OBSERVABILITY_EXPORT_EVENT_LIMIT)
    .map((event) => redactEventForExport(event, includeRaw));
  return {
    schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
    eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
    exportedAt: now,
    session: {
      ...state.session,
      workspace: safeText(state.session.workspace)
    },
    events: exportedEvents,
    diagnostics: {
      eventCount: events.length,
      exportedEventCount: exportedEvents.length,
      truncated
    },
    redaction: {
      rawPayloads: includeRaw ? "redacted" : "omitted",
      secretValues: "redacted"
    },
    warnings: truncated
      ? [`Export limited to the most recent ${OBSERVABILITY_EXPORT_EVENT_LIMIT} events.`]
      : []
  };
}

export function validateReplayBundleText(value: string): ReplayValidationResult {
  if (encodedBytes(value) > OBSERVABILITY_IMPORT_MAX_BYTES) {
    return { ok: false, error: "Replay bundle import is too large." };
  }
  try {
    return validateReplayBundle(JSON.parse(value) as unknown);
  } catch {
    return { ok: false, error: "Replay bundle JSON is malformed." };
  }
}

export function validateReplayBundle(value: unknown): ReplayValidationResult {
  if (!isRecord(value)) {
    return { ok: false, error: "Replay bundle must be an object." };
  }
  if (value.schemaVersion === undefined || value.schemaVersion === 0) {
    return migrateLegacyReplayBundle(value);
  }
  if (value.schemaVersion !== AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION) {
    return { ok: false, error: "Unsupported replay bundle schema version." };
  }
  if (value.eventSchemaVersion !== AGENTSCOPE_EVENT_SCHEMA_VERSION) {
    return { ok: false, error: "Unsupported replay event schema version." };
  }
  if (!isSession(value.session)) {
    return { ok: false, error: "Replay bundle session is malformed." };
  }
  if (!Array.isArray(value.events)) {
    return { ok: false, error: "Replay bundle events are malformed." };
  }

  const parsedEvents = validateReplayEvents(value.events);
  if (!parsedEvents.ok) {
    return parsedEvents;
  }
  const events = parsedEvents.events;

  const warnings = Array.isArray(value.warnings) && value.warnings.every((entry) => typeof entry === "string")
    ? value.warnings
    : [];
  return {
    ok: true,
    bundle: {
      schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
      eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
      exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : "",
      session: value.session,
      events,
      diagnostics: isDiagnostics(value.diagnostics)
        ? value.diagnostics
        : { eventCount: events.length, exportedEventCount: events.length, truncated: false },
      redaction: isRecord(value.redaction) && value.redaction.rawPayloads === "redacted"
        ? { rawPayloads: "redacted", secretValues: "redacted" }
        : { rawPayloads: "omitted", secretValues: "redacted" },
      warnings
    },
    warnings
  };
}

export function validateMarkdownTranscriptExport(value: unknown): TranscriptExportValidationResult {
  if (typeof value === "string") {
    return migrateLegacyMarkdownTranscript(value);
  }
  if (!isRecord(value)) {
    return { ok: false, error: "Transcript export must be an object or legacy markdown string." };
  }
  if (value.schemaVersion === undefined || value.schemaVersion === 0) {
    return typeof value.markdown === "string"
      ? migrateLegacyMarkdownTranscript(value.markdown)
      : { ok: false, error: "Legacy transcript export markdown is malformed." };
  }
  if (value.schemaVersion !== AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION) {
    return { ok: false, error: "Unsupported transcript export schema version." };
  }
  if (value.eventSchemaVersion !== AGENTSCOPE_EVENT_SCHEMA_VERSION) {
    return { ok: false, error: "Unsupported transcript event schema version." };
  }
  if (!isSession(value.session)) {
    return { ok: false, error: "Transcript export session is malformed." };
  }
  if (typeof value.markdown !== "string") {
    return { ok: false, error: "Transcript export markdown is malformed." };
  }
  const warnings = Array.isArray(value.warnings) && value.warnings.every((entry) => typeof entry === "string")
    ? value.warnings
    : [];
  return {
    ok: true,
    transcript: {
      schemaVersion: AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
      eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
      exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : "",
      session: value.session,
      markdown: value.markdown,
      redaction: { rawPayloads: "omitted", secretValues: "redacted" },
      warnings
    },
    warnings
  };
}

function migrateLegacyReplayBundle(value: Record<string, unknown>): ReplayValidationResult {
  if (!Array.isArray(value.events)) {
    return { ok: false, error: "Replay bundle events are malformed." };
  }
  const parsedEvents = validateReplayEvents(value.events);
  if (!parsedEvents.ok) {
    return parsedEvents;
  }
  const events = parsedEvents.events;
  const warnings = ["Migrated legacy replay bundle to the current schema."];
  return {
    ok: true,
    bundle: {
      schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
      eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
      exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : "",
      session: isSession(value.session) ? value.session : { sessionId: null, workspace: "unknown" },
      events,
      diagnostics: isDiagnostics(value.diagnostics)
        ? value.diagnostics
        : { eventCount: events.length, exportedEventCount: events.length, truncated: false },
      redaction: { rawPayloads: "omitted", secretValues: "redacted" },
      warnings
    },
    warnings
  };
}

function migrateLegacyMarkdownTranscript(markdown: string): TranscriptExportValidationResult {
  const warnings = ["Migrated legacy markdown transcript to the current schema."];
  return {
    ok: true,
    transcript: {
      schemaVersion: AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
      eventSchemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
      exportedAt: "",
      session: { sessionId: null, workspace: "unknown" },
      markdown,
      redaction: { rawPayloads: "omitted", secretValues: "redacted" },
      warnings
    },
    warnings
  };
}

function validateReplayEvents(events: unknown[]): { ok: true; events: AgentScopeEvent[] } | { ok: false; error: string } {
  const parsedEvents: AgentScopeEvent[] = [];
  for (const event of events) {
    const migrated = migrateAgentScopeEvent(event);
    if (!migrated) {
      return { ok: false, error: "Replay bundle contains an invalid event." };
    }
    parsedEvents.push(migrated);
  }
  return { ok: true, events: parsedEvents };
}

export function replayEventsFromBundle(bundle: ReplayBundle): AgentScopeEvent[] {
  return bundle.events.map((event) => ({ ...event }));
}

export function createStaticReplayHtml(bundle: ReplayBundle): string {
  const transcript = createMarkdownTranscript(bundle.events, {
    connection: "idle",
    promptStatus: "idle",
    session: bundle.session,
    release: {
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: "0.0.0",
      buildMode: "test",
      debugRaw: false,
      acpProtocolVersion: null,
      grokVersion: null
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: []
  });
  return [
    "<!doctype html>",
    "<html lang=\"en\">",
    "<meta charset=\"utf-8\">",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    "<title>AgentScope Replay</title>",
    "<style>",
    staticReplayStyles(),
    "</style>",
    "<body class=\"static-replay\">",
    "<main class=\"static-replay-shell\" aria-label=\"AgentScope static replay\">",
    "<pre class=\"markdown-transcript transcript-export\">",
    escapeHtml(transcript),
    "</pre>",
    "</main>",
    "</body>",
    "</html>"
  ].join("");
}

function staticReplayStyles(): string {
  return [
    ":root{color-scheme:light;}",
    "body.static-replay{margin:0;background:#f8fafc;color:#111827;font:14px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;}",
    ".static-replay-shell{max-width:960px;margin:0 auto;padding:32px;}",
    ".markdown-transcript{margin:0;border:1px solid #d1d5db;border-radius:8px;background:#ffffff;padding:24px;color:#111827;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;}",
    "@media (max-width:640px){.static-replay-shell{padding:12px;}.markdown-transcript{padding:12px;border-radius:6px;}}",
    "@media print{body.static-replay{background:#ffffff;color:#111827;}.static-replay-shell{max-width:none;padding:0;}.markdown-transcript{border:0;border-radius:0;padding:0;background:#ffffff;color:#111827;white-space:pre-wrap;overflow:visible;break-inside:auto;}}"
  ].join("");
}

export function deterministicReplayFixture(now = "2026-01-01T00:00:00.000Z"): AgentScopeEvent[] {
  return [
    { id: "session", type: "session_ready", timestamp: now, session: { sessionId: "fixture", workspace: "/repo" } },
    { id: "user-prompt", type: "user_prompt", timestamp: now, sessionId: "fixture", text: "Summarize this repository.", summary: "Submitted 1 prompt part: Summarize this repository.", partCount: 1, attachmentCount: 0 },
    { id: "message", type: "agent_message_chunk", timestamp: now, text: "Hello" },
    { id: "thought", type: "agent_thought_chunk", timestamp: now, text: "Thinking" },
    { id: "tool", type: "tool_call", timestamp: now, name: "x.ai/fs/read_file", status: "done", risk: "read", category: "filesystem" },
    { id: "hook-failure", type: "hook_failure", timestamp: now, sessionId: "fixture", hookName: "safe-shell", hookEvent: "PreToolUse", status: "fail-open", summary: "safe-shell failed open.", failOpen: true, output: { stderr: "sanitized" } },
    { id: "memory", type: "memory_runtime", timestamp: now, sessionId: "fixture", kind: "status", status: "enabled", summary: "Memory runtime is enabled.", resultCount: 1 },
    { id: "plan", type: "plan_updated", timestamp: now, entries: [{ id: "p1", text: "Inspect", status: "done" }] },
    { id: "permission", type: "permission_requested", timestamp: now, requestId: "req", method: "x.ai/fs/write", status: "pending", summary: "Write", workspace: "/repo", risk: "write" },
    { id: "unsupported", type: "unsupported_request", timestamp: now, requestId: "bad", method: "x.ai/unknown", summary: "Blocked", workspace: "/repo", risk: "unknown" },
    { id: "extension-audit", type: "extension_audit", timestamp: now, requestId: "bad", method: "x.ai/terminal/create", category: "terminal", status: "blocked", summary: "Blocked terminal extension.", risk: "execute" },
    { id: "audit", type: "permission_audit", timestamp: now, requestId: "req", method: "x.ai/fs/write", status: "denied", summary: "Denied" },
    { id: "runtime", type: "runtime_activity", timestamp: now, kind: "diff", status: "completed", label: "Diff", summary: "Diff completed for src/App.tsx.", target: "src/App.tsx", risk: "write" },
    { id: "session-notification", type: "session_notification", timestamp: now, sessionId: "fixture", kind: "turn_complete", severity: "info", summary: "Turn completed." },
    { id: "prompt-result", type: "prompt_result", timestamp: now, sessionId: "fixture", requestId: 1, status: "complete", summary: "Prompt completed.", result: { ok: true } },
    { id: "safety", type: "safety_audit", timestamp: now, action: "export", target: "JSON replay bundle", status: "copied", summary: "Copied replay export.", risk: "read" },
    { id: "process", type: "process_lifecycle", timestamp: now, phase: "ready", summary: "Ready" },
    { id: "raw", type: "raw_acp_event", timestamp: now, method: "session/update", label: "Raw", payload: { ok: true } },
    { id: "error", type: "error", timestamp: now, message: "Recoverable", code: "FIXTURE", recoverable: true }
  ];
}

export function redactEventForExport(event: AgentScopeEvent, includeRaw: boolean): AgentScopeEvent {
  return redactValue(includeRaw ? event : { ...event, raw: undefined }, "event") as AgentScopeEvent;
}

function eventSeverity(event: AgentScopeEvent): ObservabilitySeverity {
  if (event.type === "error") {
    return "error";
  }
  if (
    event.type === "unsupported_request" ||
    event.type === "extension_audit" ||
    event.type === "permission_requested" ||
    (event.type === "runtime_activity" && ["blocked", "cancelled"].includes(event.status)) ||
    (event.type === "session_notification" && event.severity === "warning") ||
    (event.type === "safety_audit" && ["blocked", "denied", "failed"].includes(event.status)) ||
    (event.type === "process_lifecycle" && ["stderr", "exit", "error"].includes(event.phase))
  ) {
    return "warning";
  }
  if (event.type === "process_lifecycle" && event.phase === "crash") {
    return "error";
  }
  if (event.type === "session_notification" && event.severity === "error") {
    return "error";
  }
  if (event.type === "runtime_activity" && event.status === "failed") {
    return "error";
  }
  return "info";
}

function eventLabel(event: AgentScopeEvent): string {
  if (event.type === "process_lifecycle") {
    return `${event.type}:${event.phase}`;
  }
  if (event.type === "error" && event.code) {
    return `${event.type}:${event.code}`;
  }
  if (event.type === "raw_acp_event" && event.method) {
    return `${event.type}:${event.method}`;
  }
  if (event.type === "safety_audit") {
    return `${event.type}:${event.action}`;
  }
  if (event.type === "extension_audit") {
    return `${event.type}:${event.category}`;
  }
  if (event.type === "session_notification") {
    return `${event.type}:${event.kind}`;
  }
  if (event.type === "runtime_activity") {
    return `${event.type}:${event.kind}`;
  }
  return event.type;
}

function markdownBody(event: AgentScopeEvent): string {
  switch (event.type) {
    case "user_prompt":
      return safeText(event.text);
    case "agent_message_chunk":
    case "agent_thought_chunk":
      return safeText(event.text);
    case "tool_call":
      return `${safeText(event.status)} ${safeText(event.name)}`;
    case "hook_failure":
    case "memory_runtime":
    case "runtime_activity":
      return safeText(event.summary);
    case "plan_updated":
      return event.entries.map((entry) => `- [${entry.status ?? "unknown"}] ${safeText(entry.text)}`).join("\n");
    case "permission_requested":
    case "unsupported_request":
    case "extension_audit":
    case "permission_audit":
    case "session_notification":
    case "prompt_result":
    case "safety_audit":
      return safeText(event.summary);
    case "process_lifecycle":
      return safeText(event.summary);
    case "session_ready":
      return `Session ${safeText(event.session.sessionId ?? "none")}`;
    case "raw_acp_event":
      return safeText(event.label);
    case "error":
      return safeText(event.message);
  }
}

function durationBetween(previous: string | undefined, current: string): number | null {
  if (!previous) {
    return null;
  }
  const previousTime = Date.parse(previous);
  const currentTime = Date.parse(current);
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime)) {
    return null;
  }
  return Math.max(0, currentTime - previousTime);
}

function redactValue(value: unknown, key: string): unknown {
  if (secretKey(key)) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return safeText(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, key));
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([entryKey, entryValue]) => entryKey !== "raw" || entryValue !== undefined)
        .map(([entryKey, entryValue]) => [entryKey, redactValue(entryValue, entryKey)])
    );
  }
  return value;
}

function safeText(value: string): string {
  const redacted = redactSecretText(value);
  return redacted.length > OBSERVABILITY_TEXT_LIMIT
    ? `${redacted.slice(0, OBSERVABILITY_TEXT_LIMIT)}...[truncated]`
    : redacted;
}

function secretKey(key: string): boolean {
  return isSecretLikeKey(key);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function diagnosticProcess(value: unknown): value is AgentScopeDiagnosticsSnapshot["process"] {
  return isRecord(value) &&
    typeof value.connection === "string" &&
    typeof value.promptStatus === "string" &&
    (typeof value.sessionId === "string" || value.sessionId === null) &&
    typeof value.eventSequence === "number" &&
    typeof value.errorCount === "number" &&
    typeof value.reconnectAttempts === "number";
}

function diagnosticWebSocket(value: unknown): value is AgentScopeDiagnosticsSnapshot["websocket"] {
  return isRecord(value) &&
    typeof value.activeClients === "number" &&
    typeof value.listenerCount === "number" &&
    typeof value.rejectedMessages === "number" &&
    typeof value.droppedMessages === "number";
}

function diagnosticHttp(value: unknown): value is AgentScopeDiagnosticsSnapshot["http"] {
  return isRecord(value) &&
    typeof value.localOnly === "boolean" &&
    typeof value.debugRaw === "boolean";
}

function diagnosticLocalState(value: unknown): value is AgentScopeDiagnosticsSnapshot["localState"] {
  return isRecord(value) &&
    typeof value.enabled === "boolean";
}

function isSession(value: unknown): value is SessionMetadata {
  return isRecord(value) &&
    (typeof value.sessionId === "string" || value.sessionId === null) &&
    typeof value.workspace === "string";
}

function isDiagnostics(value: unknown): value is ReplayBundle["diagnostics"] {
  return isRecord(value) &&
    typeof value.eventCount === "number" &&
    typeof value.exportedEventCount === "number" &&
    typeof value.truncated === "boolean";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}
