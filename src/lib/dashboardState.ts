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
  ToolCallEvent
} from "./events";

export interface DashboardState {
  server: AgentScopeState;
  messages: AgentMessageChunkEvent[];
  thoughts: AgentThoughtChunkEvent[];
  tools: ToolCallEvent[];
  plan: PlanEntry[];
  permissions: PermissionRequestedEvent[];
  audit: PermissionAuditEvent[];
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
  const events = [...state.events, event].slice(-200);

  switch (event.type) {
    case "session_ready":
      return {
        ...state,
        server: { ...state.server, session: event.session, connection: "connected" },
        events
      };
    case "agent_message_chunk":
      return { ...state, messages: [...state.messages, event], events };
    case "agent_thought_chunk":
      return { ...state, thoughts: [...state.thoughts, event], events };
    case "tool_call":
      return { ...state, tools: [...state.tools, event], events };
    case "plan_updated":
      return { ...state, plan: event.entries, events };
    case "permission_requested":
      return { ...state, permissions: [event, ...state.permissions].slice(0, 25), events };
    case "unsupported_request":
      return { ...state, events };
    case "permission_audit":
      return { ...state, audit: [event, ...state.audit].slice(0, 50), events };
    case "process_lifecycle":
      return { ...state, process: [event, ...state.process].slice(0, 50), events };
    case "error":
      return {
        ...state,
        errors: [event, ...state.errors].slice(0, 20),
        events
      };
    default:
      return { ...state, events };
  }
}
