export const TIMELINE_QUERY_MAX_CHARS = 200;

export const TIMELINE_FILTER_KEYS = [
  "messages",
  "thoughts",
  "tools",
  "permissions",
  "raw",
  "terminal",
  "mcp",
  "memory",
  "hooks",
  "plugins",
  "sessions",
  "plans",
  "background",
  "errors"
] as const;

export type TimelineFilterKey = typeof TIMELINE_FILTER_KEYS[number];
export type TimelineFilterState = Record<TimelineFilterKey, boolean>;

export interface TimelineControlsState {
  query: string;
  filters: TimelineFilterState;
  followStream: boolean;
  selectedEventId: string | null;
  scrollAnchorId: string | null;
}

export function defaultTimelineFilters(): TimelineFilterState {
  return Object.fromEntries(
    TIMELINE_FILTER_KEYS.map((key) => [key, true])
  ) as TimelineFilterState;
}

export function defaultTimelineControlsState(): TimelineControlsState {
  return {
    query: "",
    filters: defaultTimelineFilters(),
    followStream: true,
    selectedEventId: null,
    scrollAnchorId: null
  };
}

export function normalizeTimelineControlsState(value: unknown): TimelineControlsState {
  if (!isRecord(value)) {
    return defaultTimelineControlsState();
  }

  return {
    query: normalizeTimelineQuery(value.query),
    filters: normalizeTimelineFilters(value.filters),
    followStream: value.followStream !== false,
    selectedEventId: normalizeStoredId(value.selectedEventId),
    scrollAnchorId: normalizeStoredId(value.scrollAnchorId)
  };
}

export function normalizeTimelineQuery(value: unknown): string {
  return typeof value === "string"
    ? value.slice(0, TIMELINE_QUERY_MAX_CHARS)
    : "";
}

export function normalizeTimelineFilters(value: unknown): TimelineFilterState {
  const record = isRecord(value) ? value : {};
  return Object.fromEntries(
    TIMELINE_FILTER_KEYS.map((key) => [key, record[key] !== false])
  ) as TimelineFilterState;
}

export function timelineFilterKeyForType(type: string): TimelineFilterKey {
  if (type === "user_prompt") {
    return "messages";
  }
  if (type === "agent_message_chunk") {
    return "messages";
  }
  if (type === "prompt_result") {
    return "messages";
  }
  if (type === "agent_thought_chunk") {
    return "thoughts";
  }
  if (type === "runtime_activity") {
    return "tools";
  }
  if (type === "tool_call" || type.includes("tool")) {
    return "tools";
  }
  if (
    type === "permission_requested" ||
    type === "unsupported_request" ||
    type === "extension_audit" ||
    type === "permission_audit" ||
    type === "safety_audit" ||
    type.includes("permission")
  ) {
    return "permissions";
  }
  if (type === "raw_acp_event" || type.includes("raw")) {
    return "raw";
  }
  if (type === "process_lifecycle" || type.includes("terminal")) {
    return "terminal";
  }
  if (type === "session_ready" || type.includes("session")) {
    return "sessions";
  }
  if (type === "plan_updated" || type.includes("plan")) {
    return "plans";
  }
  if (type === "error" || type.includes("error")) {
    return "errors";
  }
  if (type.includes("mcp")) {
    return "mcp";
  }
  if (type.includes("memory")) {
    return "memory";
  }
  if (type.includes("hook")) {
    return "hooks";
  }
  if (type.includes("plugin")) {
    return "plugins";
  }
  if (type.includes("background")) {
    return "background";
  }
  return "messages";
}

function normalizeStoredId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= 200
    ? value
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
