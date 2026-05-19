import { AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES, encodedBytes, type SafetyAuditAction, type SafetyAuditStatus } from "./security";

export const AGENTSCOPE_EVENT_SCHEMA_VERSION = 1;
export const AGENTSCOPE_MESSAGE_SCHEMA_VERSION = 1;
export const AGENTSCOPE_RELEASE_SCHEMA_VERSION = 1;

export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export type PromptStatus = "idle" | "running" | "complete" | "error";

export type ToolRisk = "unknown" | "read" | "write" | "execute" | "network";

export type PermissionOperation =
  | "read"
  | "write"
  | "execute"
  | "network"
  | "mcp"
  | "terminal"
  | "filesystem"
  | "git"
  | "worktree"
  | "memory"
  | "hook"
  | "plugin"
  | "unknown";

export type PermissionDecisionScope =
  | "one-time"
  | "session"
  | "workspace"
  | "time-bounded";

export interface PermissionScopeSupport {
  scope: PermissionDecisionScope;
  supported: boolean;
  reason?: string;
}

export type GrokExtensionCategory =
  | "filesystem"
  | "git"
  | "git_worktree"
  | "search"
  | "terminal"
  | "code_navigation"
  | "session"
  | "conversation_history"
  | "rewind"
  | "compaction"
  | "auth"
  | "feedback"
  | "telemetry"
  | "share_session"
  | "unknown";

export type ToolCategory =
  | "filesystem"
  | "git"
  | "search"
  | "terminal"
  | "web"
  | "todo"
  | "task"
  | "memory"
  | "mcp"
  | "background"
  | "scheduler"
  | "unknown";

export type ProcessLifecyclePhase =
  | "spawn"
  | "starting"
  | "ready"
  | "stderr"
  | "exit"
  | "error"
  | "crash"
  | "reconnect"
  | "restart"
  | "shutdown";

export type PermissionStatus =
  | "pending"
  | "blocked"
  | "approved"
  | "denied"
  | "expired"
  | "unsupported";

export type AgentScopeEventSource =
  | "agent_scope"
  | "acp"
  | "client"
  | "grok"
  | "runtime";

export interface SessionMetadata {
  sessionId: string | null;
  workspace: string;
  createdAt?: string;
  loadedFromEnv?: boolean;
  model?: string;
}

export interface AcpConnectionMetadata {
  protocolVersion: string | null;
  serverInfo: {
    name?: string;
    version?: string;
  };
  capabilities: Record<string, unknown>;
  extensions?: GrokExtensionCapability[];
  warnings: string[];
}

export interface GrokExtensionCapability {
  category: GrokExtensionCategory;
  capabilityKey: string;
  supported: boolean;
  methods: string[];
  requestSchema: string;
  responseSchema: string;
  errorSchema: string;
}

export type AgentScopeBuildMode = "development" | "production" | "test";

export interface PromptQueuePolicy {
  mode: "reject-while-running";
  maxInFlight: 1;
  retry: "manual";
  reconnect: "restore-active-state";
}

export interface AgentScopeReleaseMetadata {
  schemaVersion: typeof AGENTSCOPE_RELEASE_SCHEMA_VERSION;
  name: "AgentScope";
  version: string;
  buildMode: AgentScopeBuildMode;
  debugRaw: boolean;
  acpProtocolVersion: string | null;
  grokVersion: string | null;
}

export interface AgentScopeState {
  connection: ConnectionState;
  promptStatus: PromptStatus;
  session: SessionMetadata;
  acp?: AcpConnectionMetadata | null;
  release: AgentScopeReleaseMetadata;
  promptQueuePolicy?: PromptQueuePolicy;
  debugRaw: boolean;
  localOnly: boolean;
  yoloWarning: boolean;
  errors: string[];
}

export interface BaseAgentScopeEvent {
  schemaVersion?: number;
  id: string;
  type: string;
  timestamp: string;
  sequence?: number;
  correlationId?: string;
  parentId?: string;
  targetClientId?: string;
  source?: AgentScopeEventSource;
  raw?: unknown;
}

export interface SessionReadyEvent extends BaseAgentScopeEvent {
  type: "session_ready";
  session: SessionMetadata;
}

export interface UserPromptEvent extends BaseAgentScopeEvent {
  type: "user_prompt";
  sessionId: string;
  text: string;
  summary: string;
  partCount: number;
  attachmentCount: number;
}

export interface AgentMessageChunkEvent extends BaseAgentScopeEvent {
  type: "agent_message_chunk";
  sessionId?: string;
  text: string;
}

export interface AgentThoughtChunkEvent extends BaseAgentScopeEvent {
  type: "agent_thought_chunk";
  sessionId?: string;
  text: string;
}

export interface ToolCallEvent extends BaseAgentScopeEvent {
  type: "tool_call";
  sessionId?: string;
  name: string;
  status: string;
  arguments?: unknown;
  risk: ToolRisk;
  category: ToolCategory;
  taskId?: string;
  output?: unknown;
  annotations?: ToolCallAnnotation[];
}

export interface ToolCallAnnotation {
  source: "hook" | "plugin" | "agent" | "unknown";
  label: string;
  status?: string;
  output?: string;
}

export interface HookFailureEvent extends BaseAgentScopeEvent {
  type: "hook_failure";
  sessionId?: string;
  hookName?: string;
  hookEvent?: string;
  status: "fail-open";
  summary: string;
  failOpen: true;
  output?: unknown;
}

export type MemoryRuntimeEventKind =
  | "status"
  | "first_turn_injection"
  | "post_compaction_search"
  | "flush"
  | "dream";

export type MemoryRuntimeEventStatus =
  | "enabled"
  | "disabled"
  | "unknown"
  | "running"
  | "completed"
  | "saved"
  | "failed"
  | "skipped";

export interface MemoryRuntimeEvent extends BaseAgentScopeEvent {
  type: "memory_runtime";
  sessionId?: string;
  kind: MemoryRuntimeEventKind;
  status: MemoryRuntimeEventStatus;
  summary: string;
  path?: string;
  resultCount?: number;
}

export type RuntimeActivityKind =
  | "file_change"
  | "diff"
  | "terminal_task"
  | "background_task"
  | "monitor"
  | "volume_stop"
  | "loop"
  | "scheduler"
  | "mcp_tool"
  | "hook"
  | "plugin"
  | "subagent"
  | "model_change"
  | "compaction"
  | "rewind"
  | "sharing"
  | "telemetry_status";

export type RuntimeActivityStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "blocked"
  | "unknown";

export interface RuntimeActivityEvent extends BaseAgentScopeEvent {
  type: "runtime_activity";
  sessionId?: string;
  kind: RuntimeActivityKind;
  status: RuntimeActivityStatus;
  label: string;
  summary: string;
  target?: string;
  risk: ToolRisk;
  taskId?: string;
  details?: unknown;
}

export interface PlanEntry {
  id: string;
  text: string;
  status?: string;
}

export interface PlanUpdatedEvent extends BaseAgentScopeEvent {
  type: "plan_updated";
  sessionId?: string;
  entries: PlanEntry[];
}

export interface PermissionRequestedEvent extends BaseAgentScopeEvent {
  type: "permission_requested";
  sessionId?: string;
  requestId: string | number | null;
  method: string;
  status: PermissionStatus;
  operation?: PermissionOperation;
  scopeSupport?: PermissionScopeSupport[];
  summary: string;
  workspace: string;
  risk: ToolRisk;
  extensionCategory?: GrokExtensionCategory;
  reason?: string;
}

export interface UnsupportedRequestEvent extends BaseAgentScopeEvent {
  type: "unsupported_request";
  requestId: string | number | null;
  method: string;
  summary: string;
  workspace: string;
  risk: ToolRisk;
  extensionCategory?: GrokExtensionCategory;
}

export type ExtensionAuditStatus = "blocked" | "unsupported";

export interface ExtensionAuditEvent extends BaseAgentScopeEvent {
  type: "extension_audit";
  requestId: string | number | null;
  method: string;
  category: GrokExtensionCategory;
  status: ExtensionAuditStatus;
  summary: string;
  risk: ToolRisk;
}

export interface ErrorEvent extends BaseAgentScopeEvent {
  type: "error";
  sessionId?: string;
  message: string;
  code?: string;
  recoverable: boolean;
}

export interface ProcessLifecycleEvent extends BaseAgentScopeEvent {
  type: "process_lifecycle";
  phase: ProcessLifecyclePhase;
  summary: string;
  details?: unknown;
}

export interface RawAcpEvent extends BaseAgentScopeEvent {
  type: "raw_acp_event";
  sessionId?: string;
  method?: string;
  label: string;
  payload?: unknown;
}

export type SessionNotificationKind =
  | "notification"
  | "available_commands"
  | "session_ready"
  | "turn_complete"
  | "approval_required"
  | "task_complete"
  | "agent_error"
  | "diff_review"
  | "retry_state"
  | "auto_compact"
  | "unknown";

export type SessionNotificationSeverity = "info" | "warning" | "error";

export interface SessionNotificationEvent extends BaseAgentScopeEvent {
  type: "session_notification";
  sessionId?: string;
  kind: SessionNotificationKind;
  severity: SessionNotificationSeverity;
  summary: string;
  details?: unknown;
}

export interface PermissionAuditEvent extends BaseAgentScopeEvent {
  type: "permission_audit";
  requestId: string | number | null;
  method: string;
  status: PermissionStatus;
  summary: string;
}

export type PromptResultStatus = "complete" | "cancelled" | "error";

export interface PromptResultEvent extends BaseAgentScopeEvent {
  type: "prompt_result";
  sessionId?: string;
  requestId?: string | number | null;
  status: PromptResultStatus;
  summary: string;
  result?: unknown;
}

export interface SafetyAuditEvent extends BaseAgentScopeEvent {
  type: "safety_audit";
  action: SafetyAuditAction;
  target: string;
  status: SafetyAuditStatus;
  summary: string;
  risk: ToolRisk;
}

export type AgentScopeEvent =
  | SessionReadyEvent
  | UserPromptEvent
  | AgentMessageChunkEvent
  | AgentThoughtChunkEvent
  | ToolCallEvent
  | HookFailureEvent
  | MemoryRuntimeEvent
  | RuntimeActivityEvent
  | PlanUpdatedEvent
  | PermissionRequestedEvent
  | UnsupportedRequestEvent
  | ExtensionAuditEvent
  | ErrorEvent
  | ProcessLifecycleEvent
  | RawAcpEvent
  | SessionNotificationEvent
  | PermissionAuditEvent
  | PromptResultEvent
  | SafetyAuditEvent;

export interface ClientPromptTextPart {
  type: "text";
  text: string;
}

export interface ClientPromptAttachmentReference {
  type: "file_reference";
  path: string;
  status: "placeholder";
}

export type ClientPromptPart = ClientPromptTextPart;

export interface ClientPromptMessage {
  schemaVersion?: number;
  type: "prompt";
  text: string;
  parts?: ClientPromptPart[];
  attachments?: ClientPromptAttachmentReference[];
}

export interface ClientResetSessionMessage {
  schemaVersion?: number;
  type: "resetSession";
}

export interface ClientLoadSessionMessage {
  schemaVersion?: number;
  type: "loadSession";
  sessionId: string;
}

export interface ClientCancelPromptMessage {
  schemaVersion?: number;
  type: "cancelPrompt";
}

export interface ClientPermissionMessage {
  schemaVersion?: number;
  type: "permission";
  requestId: string | number;
  decision: "approved" | "denied";
}

export type AgentScopeClientMessage =
  | ClientPromptMessage
  | ClientResetSessionMessage
  | ClientLoadSessionMessage
  | ClientCancelPromptMessage
  | ClientPermissionMessage;

export interface ServerStateMessage {
  schemaVersion?: number;
  type: "state";
  state: AgentScopeState;
}

export interface ServerEventMessage {
  schemaVersion?: number;
  type: "event";
  event: AgentScopeEvent;
}

export type AgentScopeServerMessage = ServerStateMessage | ServerEventMessage;

export function makeEventId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export type MessageValidationResult<T> =
  | { ok: true; message: T }
  | { ok: false; error: string };

export function serializeClientMessage(message: AgentScopeClientMessage): string {
  return JSON.stringify({
    ...message,
    schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION
  });
}

export function versionAgentScopeEvent(event: AgentScopeEvent): AgentScopeEvent {
  return {
    ...event,
    schemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION
  };
}

export function migrateAgentScopeEvent(value: unknown): AgentScopeEvent | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    value.schemaVersion !== undefined &&
    value.schemaVersion !== 0 &&
    value.schemaVersion !== AGENTSCOPE_EVENT_SCHEMA_VERSION
  ) {
    return null;
  }
  const candidate = {
    ...value,
    schemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION
  };
  return isAgentScopeEvent(candidate) ? candidate : null;
}

export function serverStateMessage(state: AgentScopeState): ServerStateMessage {
  return {
    schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
    type: "state",
    state
  };
}

export function serverEventMessage(event: AgentScopeEvent): ServerEventMessage {
  return {
    schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
    type: "event",
    event: versionAgentScopeEvent(event)
  };
}

export function parseClientMessageJson(value: string): MessageValidationResult<AgentScopeClientMessage> {
  if (encodedBytes(value) > AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES) {
    return { ok: false, error: "WebSocket message is too large." };
  }
  try {
    return validateClientMessage(JSON.parse(value) as unknown);
  } catch {
    return { ok: false, error: "Invalid WebSocket JSON message." };
  }
}

export function parseServerMessageJson(value: unknown): AgentScopeServerMessage | null {
  if (typeof value !== "string") {
    return null;
  }

  try {
    return validateServerMessage(JSON.parse(value) as unknown);
  } catch {
    return null;
  }
}

export function validateClientMessage(value: unknown): MessageValidationResult<AgentScopeClientMessage> {
  if (!isRecord(value)) {
    return { ok: false, error: "Invalid WebSocket message shape." };
  }
  if (!isSupportedSchemaVersion(value.schemaVersion)) {
    return { ok: false, error: "Unsupported WebSocket message schema version." };
  }

  switch (value.type) {
    case "prompt":
      if (!hasOnlyKeys(value, ["schemaVersion", "type", "text", "parts", "attachments"])) {
        return { ok: false, error: "Prompt message contains unsupported fields." };
      }
      if (value.text !== undefined && typeof value.text !== "string") {
        return { ok: false, error: "Prompt message requires text or text parts." };
      }
      const parts = normalizeClientPromptParts(value.parts);
      if (parts === null) {
        return { ok: false, error: "Prompt message parts must contain text parts." };
      }
      const text = typeof value.text === "string"
        ? value.text
        : parts?.map((part) => part.text).join("\n");
      if (typeof text !== "string") {
        return { ok: false, error: "Prompt message requires text or text parts." };
      }
      const attachments = normalizeClientPromptAttachments(value.attachments);
      if (attachments === null) {
        return { ok: false, error: "Prompt attachments must be placeholder file references." };
      }
      return {
        ok: true,
        message: {
          type: "prompt",
          text,
          parts: parts ?? [{ type: "text", text }],
          attachments,
          schemaVersion: schemaVersion(value)
        }
      };
    case "resetSession":
      return hasOnlyKeys(value, ["schemaVersion", "type"])
        ? { ok: true, message: { type: "resetSession", schemaVersion: schemaVersion(value) } }
        : { ok: false, error: "Reset session message contains unsupported fields." };
    case "loadSession":
      if (!hasOnlyKeys(value, ["schemaVersion", "type", "sessionId"])) {
        return { ok: false, error: "Load session message contains unsupported fields." };
      }
      return typeof value.sessionId === "string"
        ? {
            ok: true,
            message: {
              type: "loadSession",
              sessionId: value.sessionId,
              schemaVersion: schemaVersion(value)
            }
          }
        : { ok: false, error: "Load session message requires a sessionId field." };
    case "cancelPrompt":
      return hasOnlyKeys(value, ["schemaVersion", "type"])
        ? { ok: true, message: { type: "cancelPrompt", schemaVersion: schemaVersion(value) } }
        : { ok: false, error: "Cancel prompt message contains unsupported fields." };
    case "permission":
      if (!hasOnlyKeys(value, ["schemaVersion", "type", "requestId", "decision"])) {
        return { ok: false, error: "Permission message contains unsupported fields." };
      }
      if (
        (typeof value.requestId === "string" || typeof value.requestId === "number") &&
        (value.decision === "approved" || value.decision === "denied")
      ) {
        return {
          ok: true,
          message: {
            type: "permission",
            requestId: value.requestId,
            decision: value.decision,
            schemaVersion: schemaVersion(value)
          }
        };
      }
      return { ok: false, error: "Permission message requires requestId and decision fields." };
  }
  return { ok: false, error: "Unknown WebSocket message type." };
}

export function validateServerMessage(value: unknown): AgentScopeServerMessage | null {
  if (!isRecord(value) || !isSupportedSchemaVersion(value.schemaVersion)) {
    return null;
  }
  if (value.type === "state" && hasOnlyKeys(value, ["schemaVersion", "type", "state"])) {
    return isAgentScopeState(value.state)
      ? { type: "state", state: value.state, schemaVersion: schemaVersion(value) }
      : null;
  }
  if (value.type === "event" && hasOnlyKeys(value, ["schemaVersion", "type", "event"])) {
    return isAgentScopeEvent(value.event)
      ? { type: "event", event: value.event, schemaVersion: schemaVersion(value) }
      : null;
  }
  return null;
}

function schemaVersion(value: Record<string, unknown>): number | undefined {
  return typeof value.schemaVersion === "number" ? value.schemaVersion : undefined;
}

function isSupportedSchemaVersion(value: unknown): boolean {
  return value === undefined || value === AGENTSCOPE_MESSAGE_SCHEMA_VERSION;
}

function isSupportedEventSchemaVersion(value: unknown): boolean {
  return value === undefined || value === AGENTSCOPE_EVENT_SCHEMA_VERSION;
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isAgentScopeState(value: unknown): value is AgentScopeState {
  return isRecord(value) &&
    isConnectionState(value.connection) &&
    isPromptStatus(value.promptStatus) &&
    isSessionMetadata(value.session) &&
    isOptionalAcpConnectionMetadata(value.acp) &&
    isAgentScopeReleaseMetadata(value.release) &&
    isOptionalPromptQueuePolicy(value.promptQueuePolicy) &&
    typeof value.debugRaw === "boolean" &&
    typeof value.localOnly === "boolean" &&
    typeof value.yoloWarning === "boolean" &&
    Array.isArray(value.errors) &&
    value.errors.every((entry) => typeof entry === "string");
}

function isOptionalPromptQueuePolicy(value: unknown): value is PromptQueuePolicy | undefined {
  return value === undefined ||
    (
      isRecord(value) &&
      hasOnlyKeys(value, ["mode", "maxInFlight", "retry", "reconnect"]) &&
      value.mode === "reject-while-running" &&
      value.maxInFlight === 1 &&
      value.retry === "manual" &&
      value.reconnect === "restore-active-state"
    );
}

function isAgentScopeReleaseMetadata(value: unknown): value is AgentScopeReleaseMetadata {
  return isRecord(value) &&
    hasOnlyKeys(value, ["schemaVersion", "name", "version", "buildMode", "debugRaw", "acpProtocolVersion", "grokVersion"]) &&
    value.schemaVersion === AGENTSCOPE_RELEASE_SCHEMA_VERSION &&
    value.name === "AgentScope" &&
    typeof value.version === "string" &&
    ["development", "production", "test"].includes(String(value.buildMode)) &&
    typeof value.debugRaw === "boolean" &&
    (typeof value.acpProtocolVersion === "string" || value.acpProtocolVersion === null) &&
    (typeof value.grokVersion === "string" || value.grokVersion === null);
}

function isOptionalAcpConnectionMetadata(value: unknown): value is AcpConnectionMetadata | null | undefined {
  return value === undefined ||
    value === null ||
    (
      isRecord(value) &&
      (typeof value.protocolVersion === "string" || value.protocolVersion === null) &&
      isRecord(value.serverInfo) &&
      isRecord(value.capabilities) &&
      isOptionalGrokExtensionCapabilities(value.extensions) &&
      Array.isArray(value.warnings) &&
      value.warnings.every((entry) => typeof entry === "string")
    );
}

function isSessionMetadata(value: unknown): value is SessionMetadata {
  return isRecord(value) &&
    hasOnlyKeys(value, ["sessionId", "workspace", "createdAt", "loadedFromEnv", "model"]) &&
    (typeof value.sessionId === "string" || value.sessionId === null) &&
    typeof value.workspace === "string" &&
    isOptionalString(value.createdAt) &&
    (value.loadedFromEnv === undefined || typeof value.loadedFromEnv === "boolean") &&
    isOptionalString(value.model);
}

function isAgentScopeEvent(value: unknown): value is AgentScopeEvent {
  if (!isBaseAgentScopeEvent(value)) {
    return false;
  }

  switch (value.type) {
    case "session_ready":
      return hasOnlyEventKeys(value, ["session"]) &&
        isSessionMetadata(value.session);
    case "user_prompt":
      return hasOnlyEventKeys(value, ["sessionId", "text", "summary", "partCount", "attachmentCount"]) &&
        typeof value.sessionId === "string" &&
        typeof value.text === "string" &&
        typeof value.summary === "string" &&
        isNonNegativeInteger(value.partCount) &&
        isNonNegativeInteger(value.attachmentCount);
    case "agent_message_chunk":
    case "agent_thought_chunk":
      return hasOnlyEventKeys(value, ["sessionId", "text"]) &&
        isOptionalString(value.sessionId) &&
        typeof value.text === "string";
    case "tool_call":
      return hasOnlyEventKeys(value, ["sessionId", "name", "status", "arguments", "risk", "category", "taskId", "output", "annotations"]) &&
        isOptionalString(value.sessionId) &&
        typeof value.name === "string" &&
        typeof value.status === "string" &&
        isToolRisk(value.risk) &&
        isToolCategory(value.category) &&
        isOptionalString(value.taskId) &&
        isOptionalToolCallAnnotations(value.annotations);
    case "hook_failure":
      return hasOnlyEventKeys(value, ["sessionId", "hookName", "hookEvent", "status", "summary", "failOpen", "output"]) &&
        isOptionalString(value.sessionId) &&
        isOptionalString(value.hookName) &&
        isOptionalString(value.hookEvent) &&
        value.status === "fail-open" &&
        typeof value.summary === "string" &&
        value.failOpen === true;
    case "memory_runtime":
      return hasOnlyEventKeys(value, ["sessionId", "kind", "status", "summary", "path", "resultCount"]) &&
        isOptionalString(value.sessionId) &&
        isMemoryRuntimeEventKind(value.kind) &&
        isMemoryRuntimeEventStatus(value.status) &&
        typeof value.summary === "string" &&
        isOptionalString(value.path) &&
        isOptionalNumber(value.resultCount);
    case "runtime_activity":
      return hasOnlyEventKeys(value, ["sessionId", "kind", "status", "label", "summary", "target", "risk", "taskId", "details"]) &&
        isOptionalString(value.sessionId) &&
        isRuntimeActivityKind(value.kind) &&
        isRuntimeActivityStatus(value.status) &&
        typeof value.label === "string" &&
        typeof value.summary === "string" &&
        isOptionalString(value.target) &&
        isToolRisk(value.risk) &&
        isOptionalString(value.taskId);
    case "plan_updated":
      return hasOnlyEventKeys(value, ["sessionId", "entries"]) &&
        isOptionalString(value.sessionId) &&
        Array.isArray(value.entries) &&
        value.entries.every(isPlanEntry);
    case "permission_requested":
      return hasOnlyEventKeys(value, ["sessionId", "requestId", "method", "status", "operation", "scopeSupport", "summary", "workspace", "risk", "extensionCategory", "reason"]) &&
        isOptionalString(value.sessionId) &&
        isRequestId(value.requestId) &&
        typeof value.method === "string" &&
        isPermissionStatus(value.status) &&
        isOptionalPermissionOperation(value.operation) &&
        isOptionalPermissionScopeSupport(value.scopeSupport) &&
        typeof value.summary === "string" &&
        typeof value.workspace === "string" &&
        isToolRisk(value.risk) &&
        isOptionalGrokExtensionCategory(value.extensionCategory) &&
        isOptionalString(value.reason);
    case "unsupported_request":
      return hasOnlyEventKeys(value, ["requestId", "method", "summary", "workspace", "risk", "extensionCategory"]) &&
        isRequestId(value.requestId) &&
        typeof value.method === "string" &&
        typeof value.summary === "string" &&
        typeof value.workspace === "string" &&
        isToolRisk(value.risk) &&
        isOptionalGrokExtensionCategory(value.extensionCategory);
    case "extension_audit":
      return hasOnlyEventKeys(value, ["requestId", "method", "category", "status", "summary", "risk"]) &&
        isRequestId(value.requestId) &&
        typeof value.method === "string" &&
        isGrokExtensionCategory(value.category) &&
        isExtensionAuditStatus(value.status) &&
        typeof value.summary === "string" &&
        isToolRisk(value.risk);
    case "error":
      return hasOnlyEventKeys(value, ["sessionId", "message", "code", "recoverable"]) &&
        isOptionalString(value.sessionId) &&
        typeof value.message === "string" &&
        isOptionalString(value.code) &&
        typeof value.recoverable === "boolean";
    case "process_lifecycle":
      return hasOnlyEventKeys(value, ["phase", "summary", "details"]) &&
        isProcessLifecyclePhase(value.phase) &&
        typeof value.summary === "string";
    case "raw_acp_event":
      return hasOnlyEventKeys(value, ["sessionId", "method", "label", "payload"]) &&
        isOptionalString(value.sessionId) &&
        isOptionalString(value.method) &&
        typeof value.label === "string";
    case "session_notification":
      return hasOnlyEventKeys(value, ["sessionId", "kind", "severity", "summary", "details"]) &&
        isOptionalString(value.sessionId) &&
        isSessionNotificationKind(value.kind) &&
        isSessionNotificationSeverity(value.severity) &&
        typeof value.summary === "string";
    case "permission_audit":
      return hasOnlyEventKeys(value, ["requestId", "method", "status", "summary"]) &&
        isRequestId(value.requestId) &&
        typeof value.method === "string" &&
        isPermissionStatus(value.status) &&
        typeof value.summary === "string";
    case "prompt_result":
      return hasOnlyEventKeys(value, ["sessionId", "requestId", "status", "summary", "result"]) &&
        isOptionalString(value.sessionId) &&
        (value.requestId === undefined || isRequestId(value.requestId)) &&
        isPromptResultStatus(value.status) &&
        typeof value.summary === "string";
    case "safety_audit":
      return hasOnlyEventKeys(value, ["action", "target", "status", "summary", "risk"]) &&
        isSafetyAuditAction(value.action) &&
        typeof value.target === "string" &&
        isSafetyAuditStatus(value.status) &&
        typeof value.summary === "string" &&
        isToolRisk(value.risk);
    default:
      return false;
  }
}

function isBaseAgentScopeEvent(value: unknown): value is Record<string, unknown> {
  return isRecord(value) &&
    isSupportedEventSchemaVersion(value.schemaVersion) &&
    typeof value.id === "string" &&
    typeof value.type === "string" &&
    typeof value.timestamp === "string" &&
    isOptionalNumber(value.sequence) &&
    isOptionalString(value.correlationId) &&
    isOptionalString(value.parentId) &&
    isOptionalString(value.targetClientId) &&
    isOptionalEventSource(value.source);
}

const BASE_EVENT_KEYS = [
  "schemaVersion",
  "id",
  "type",
  "timestamp",
  "sequence",
  "correlationId",
  "parentId",
  "targetClientId",
  "source",
  "raw"
];

function hasOnlyEventKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return hasOnlyKeys(value, [...BASE_EVENT_KEYS, ...keys]);
}

function isPlanEntry(value: unknown): value is PlanEntry {
  return isRecord(value) &&
    hasOnlyKeys(value, ["id", "text", "status"]) &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    isOptionalString(value.status);
}

function isRequestId(value: unknown): value is string | number | null {
  return typeof value === "string" || typeof value === "number" || value === null;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function isOptionalToolCallAnnotations(value: unknown): value is ToolCallAnnotation[] | undefined {
  return value === undefined ||
    (
      Array.isArray(value) &&
      value.every((annotation) => isRecord(annotation) &&
        hasOnlyKeys(annotation, ["source", "label", "status", "output"]) &&
        ["hook", "plugin", "agent", "unknown"].includes(String(annotation.source)) &&
        typeof annotation.label === "string" &&
        isOptionalString(annotation.status) &&
        isOptionalString(annotation.output))
    );
}

function isOptionalNumber(value: unknown): value is number | undefined {
  return value === undefined || typeof value === "number";
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isOptionalEventSource(value: unknown): value is AgentScopeEventSource | undefined {
  return value === undefined ||
    ["agent_scope", "acp", "client", "grok", "runtime"].includes(String(value));
}

function isOptionalGrokExtensionCapabilities(value: unknown): value is GrokExtensionCapability[] | undefined {
  return value === undefined ||
    (
      Array.isArray(value) &&
      value.every((capability) =>
        isRecord(capability) &&
        hasOnlyKeys(capability, [
          "category",
          "capabilityKey",
          "supported",
          "methods",
          "requestSchema",
          "responseSchema",
          "errorSchema"
        ]) &&
        isGrokExtensionCategory(capability.category) &&
        typeof capability.capabilityKey === "string" &&
        typeof capability.supported === "boolean" &&
        Array.isArray(capability.methods) &&
        capability.methods.every((method) => typeof method === "string") &&
        typeof capability.requestSchema === "string" &&
        typeof capability.responseSchema === "string" &&
        typeof capability.errorSchema === "string"
      )
    );
}

function isToolRisk(value: unknown): value is ToolRisk {
  return ["unknown", "read", "write", "execute", "network"].includes(String(value));
}

function isToolCategory(value: unknown): value is ToolCategory {
  return [
    "filesystem",
    "git",
    "search",
    "terminal",
    "web",
    "todo",
    "task",
    "memory",
    "mcp",
    "background",
    "scheduler",
    "unknown"
  ].includes(String(value));
}

function isOptionalGrokExtensionCategory(value: unknown): value is GrokExtensionCategory | undefined {
  return value === undefined || isGrokExtensionCategory(value);
}

function isGrokExtensionCategory(value: unknown): value is GrokExtensionCategory {
  return [
    "filesystem",
    "git",
    "git_worktree",
    "search",
    "terminal",
    "code_navigation",
    "session",
    "conversation_history",
    "rewind",
    "compaction",
    "auth",
    "feedback",
    "telemetry",
    "share_session",
    "unknown"
  ].includes(String(value));
}

function isExtensionAuditStatus(value: unknown): value is ExtensionAuditStatus {
  return ["blocked", "unsupported"].includes(String(value));
}

function isProcessLifecyclePhase(value: unknown): value is ProcessLifecyclePhase {
  return [
    "spawn",
    "starting",
    "ready",
    "stderr",
    "exit",
    "error",
    "crash",
    "reconnect",
    "restart",
    "shutdown"
  ].includes(String(value));
}

function isPermissionStatus(value: unknown): value is PermissionStatus {
  return ["pending", "blocked", "approved", "denied", "expired", "unsupported"].includes(String(value));
}

function isOptionalPermissionOperation(value: unknown): value is PermissionOperation | undefined {
  return value === undefined || [
    "read",
    "write",
    "execute",
    "network",
    "mcp",
    "terminal",
    "filesystem",
    "git",
    "worktree",
    "memory",
    "hook",
    "plugin",
    "unknown"
  ].includes(String(value));
}

function isOptionalPermissionScopeSupport(value: unknown): value is PermissionScopeSupport[] | undefined {
  return value === undefined ||
    (Array.isArray(value) && value.every(isPermissionScopeSupport));
}

function isPermissionScopeSupport(value: unknown): value is PermissionScopeSupport {
  return Boolean(value) &&
    typeof value === "object" &&
    hasOnlyKeys(value as Record<string, unknown>, ["scope", "supported", "reason"]) &&
    ["one-time", "session", "workspace", "time-bounded"].includes(String((value as PermissionScopeSupport).scope)) &&
    typeof (value as PermissionScopeSupport).supported === "boolean" &&
    isOptionalString((value as PermissionScopeSupport).reason);
}

function isPromptResultStatus(value: unknown): value is PromptResultStatus {
  return ["complete", "cancelled", "error"].includes(String(value));
}

function isSessionNotificationKind(value: unknown): value is SessionNotificationKind {
  return [
    "notification",
    "available_commands",
    "session_ready",
    "turn_complete",
    "approval_required",
    "task_complete",
    "agent_error",
    "diff_review",
    "retry_state",
    "auto_compact",
    "unknown"
  ].includes(String(value));
}

function isSessionNotificationSeverity(value: unknown): value is SessionNotificationSeverity {
  return ["info", "warning", "error"].includes(String(value));
}

function normalizeClientPromptParts(value: unknown): ClientPromptPart[] | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }
  const parts: ClientPromptPart[] = [];
  for (const part of value) {
    if (
      !isRecord(part) ||
      !hasOnlyKeys(part, ["type", "text"]) ||
      part.type !== "text" ||
      typeof part.text !== "string"
    ) {
      return null;
    }
    parts.push({ type: "text", text: part.text });
  }
  return parts;
}

function normalizeClientPromptAttachments(
  value: unknown
): ClientPromptAttachmentReference[] | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    return null;
  }
  const attachments: ClientPromptAttachmentReference[] = [];
  for (const attachment of value) {
    if (
      !isRecord(attachment) ||
      !hasOnlyKeys(attachment, ["type", "path", "status"]) ||
      attachment.type !== "file_reference" ||
      typeof attachment.path !== "string" ||
      attachment.status !== "placeholder" ||
      !isSafePromptReferencePath(attachment.path)
    ) {
      return null;
    }
    attachments.push({
      type: "file_reference",
      path: attachment.path,
      status: "placeholder"
    });
  }
  return attachments;
}

function isSafePromptReferencePath(value: string): boolean {
  return value.length > 0 &&
    value.length <= 200 &&
    !value.includes("\n") &&
    !value.includes("\0") &&
    !value.startsWith("/") &&
    !value.startsWith("~") &&
    !value.includes("..");
}

function isMemoryRuntimeEventKind(value: unknown): value is MemoryRuntimeEventKind {
  return [
    "status",
    "first_turn_injection",
    "post_compaction_search",
    "flush",
    "dream"
  ].includes(String(value));
}

function isMemoryRuntimeEventStatus(value: unknown): value is MemoryRuntimeEventStatus {
  return [
    "enabled",
    "disabled",
    "unknown",
    "running",
    "completed",
    "saved",
    "failed",
    "skipped"
  ].includes(String(value));
}

function isRuntimeActivityKind(value: unknown): value is RuntimeActivityKind {
  return [
    "file_change",
    "diff",
    "terminal_task",
    "background_task",
    "monitor",
    "volume_stop",
    "loop",
    "scheduler",
    "mcp_tool",
    "hook",
    "plugin",
    "subagent",
    "model_change",
    "compaction",
    "rewind",
    "sharing",
    "telemetry_status"
  ].includes(String(value));
}

function isRuntimeActivityStatus(value: unknown): value is RuntimeActivityStatus {
  return [
    "pending",
    "running",
    "completed",
    "failed",
    "cancelled",
    "blocked",
    "unknown"
  ].includes(String(value));
}

function isSafetyAuditAction(value: unknown): value is SafetyAuditAction {
  return [
    "permission_decision",
    "session_load",
    "replay_import",
    "export",
    "memory_action",
    "hook_plugin_action",
    "mcp_action",
    "headless_command",
    "config_action",
    "skill_subagent_action",
    "session_action",
    "browser_state_reset",
    "local_state_clear_history",
    "local_state_delete"
  ].includes(String(value));
}

function isSafetyAuditStatus(value: unknown): value is SafetyAuditStatus {
  return [
    "requested",
    "approved",
    "denied",
    "blocked",
    "copied",
    "validated",
    "deleted",
    "failed"
  ].includes(String(value));
}

function isConnectionState(value: unknown): value is ConnectionState {
  return ["idle", "connecting", "connected", "disconnected", "error"].includes(String(value));
}

function isPromptStatus(value: unknown): value is PromptStatus {
  return ["idle", "running", "complete", "error"].includes(String(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
