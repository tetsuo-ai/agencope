import { AGENTSCOPE_RELEASE_SCHEMA_VERSION } from "./events";
import type {
  AgentMessageChunkEvent,
  AgentScopeEvent,
  AgentScopeState,
  AgentThoughtChunkEvent,
  ErrorEvent,
  PermissionAuditEvent,
  PermissionRequestedEvent,
  PlanEntry,
  ProcessLifecycleEvent,
  SafetyAuditEvent,
  ToolCallEvent
} from "./events";
import { PERFORMANCE_LIMITS, appendBoundedEvents } from "./performance";

export interface DashboardState {
  server: AgentScopeState;
  messages: AgentMessageChunkEvent[];
  thoughts: AgentThoughtChunkEvent[];
  tools: ToolCallEvent[];
  plan: PlanEntry[];
  permissions: PermissionRequestedEvent[];
  audit: Array<PermissionAuditEvent | SafetyAuditEvent>;
  process: ProcessLifecycleEvent[];
  events: AgentScopeEvent[];
  errors: ErrorEvent[];
}

export const initialServerState: AgentScopeState = {
  connection: "idle",
  promptStatus: "idle",
  session: {
    sessionId: null,
    workspace: "unknown"
  },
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
};

export const initialDashboardState: DashboardState = {
  server: initialServerState,
  messages: [],
  thoughts: [],
  tools: [],
  plan: [],
  permissions: [],
  audit: [],
  process: [],
  events: [],
  errors: []
};

export function reduceEvent(state: DashboardState, event: AgentScopeEvent): DashboardState {
  const events = appendBoundedEvents(state.events, event, PERFORMANCE_LIMITS.dashboardEvents);

  switch (event.type) {
    case "session_ready":
      return {
        ...state,
        server: { ...state.server, session: event.session, connection: "connected" },
        events
      };
    case "agent_message_chunk":
      return { ...state, messages: appendBoundedEvents(state.messages, event, PERFORMANCE_LIMITS.messageEvents), events };
    case "agent_thought_chunk":
      return { ...state, thoughts: appendBoundedEvents(state.thoughts, event, PERFORMANCE_LIMITS.thoughtEvents), events };
    case "tool_call":
      return { ...state, tools: appendBoundedEvents(state.tools, event, PERFORMANCE_LIMITS.toolEvents), events };
    case "plan_updated":
      return { ...state, plan: event.entries, events };
    case "permission_requested":
      return { ...state, permissions: [event, ...state.permissions].slice(0, PERFORMANCE_LIMITS.permissionEvents), events };
    case "unsupported_request":
      return { ...state, events };
    case "permission_audit":
    case "safety_audit":
      return { ...state, audit: [event, ...state.audit].slice(0, PERFORMANCE_LIMITS.auditEvents), events };
    case "process_lifecycle":
      return { ...state, process: [event, ...state.process].slice(0, PERFORMANCE_LIMITS.processEvents), events };
    case "error":
      return {
        ...state,
        errors: [event, ...state.errors].slice(0, PERFORMANCE_LIMITS.errorEvents),
        events
      };
    default:
      return { ...state, events };
  }
}
