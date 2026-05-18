export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export type PromptStatus = "idle" | "running" | "complete" | "error";

export type ToolRisk = "unknown" | "read" | "write" | "execute" | "network";

export type PermissionStatus =
  | "pending"
  | "blocked"
  | "approved"
  | "denied"
  | "expired"
  | "unsupported";

export interface SessionMetadata {
  sessionId: string | null;
  workspace: string;
  createdAt?: string;
  loadedFromEnv?: boolean;
  model?: string;
}

export interface AgentScopeState {
  connection: ConnectionState;
  promptStatus: PromptStatus;
  session: SessionMetadata;
  debugRaw: boolean;
  localOnly: boolean;
  yoloWarning: boolean;
  errors: string[];
}

export interface BaseAgentScopeEvent {
  id: string;
  type: string;
  timestamp: string;
  raw?: unknown;
}

export interface SessionReadyEvent extends BaseAgentScopeEvent {
  type: "session_ready";
  session: SessionMetadata;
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
  requestId: string | number | null;
  method: string;
  status: PermissionStatus;
  summary: string;
  workspace: string;
  risk: ToolRisk;
  reason?: string;
}

export interface UnsupportedRequestEvent extends BaseAgentScopeEvent {
  type: "unsupported_request";
  requestId: string | number | null;
  method: string;
  summary: string;
  workspace: string;
  risk: ToolRisk;
}

export interface ErrorEvent extends BaseAgentScopeEvent {
  type: "error";
  message: string;
  code?: string;
  recoverable: boolean;
}

export interface RawAcpEvent extends BaseAgentScopeEvent {
  type: "raw_acp_event";
  method?: string;
  label: string;
  payload?: unknown;
}

export interface PermissionAuditEvent extends BaseAgentScopeEvent {
  type: "permission_audit";
  requestId: string | number | null;
  method: string;
  status: PermissionStatus;
  summary: string;
}

export type AgentScopeEvent =
  | SessionReadyEvent
  | AgentMessageChunkEvent
  | AgentThoughtChunkEvent
  | ToolCallEvent
  | PlanUpdatedEvent
  | PermissionRequestedEvent
  | UnsupportedRequestEvent
  | ErrorEvent
  | RawAcpEvent
  | PermissionAuditEvent;

export interface ClientPromptMessage {
  type: "prompt";
  text: string;
}

export interface ClientResetSessionMessage {
  type: "resetSession";
}

export interface ClientLoadSessionMessage {
  type: "loadSession";
  sessionId: string;
}

export interface ClientPermissionMessage {
  type: "permission";
  requestId: string | number;
  decision: "approved" | "denied";
}

export type AgentScopeClientMessage =
  | ClientPromptMessage
  | ClientResetSessionMessage
  | ClientLoadSessionMessage
  | ClientPermissionMessage;

export interface ServerStateMessage {
  type: "state";
  state: AgentScopeState;
}

export interface ServerEventMessage {
  type: "event";
  event: AgentScopeEvent;
}

export type AgentScopeServerMessage = ServerStateMessage | ServerEventMessage;

export function makeEventId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
