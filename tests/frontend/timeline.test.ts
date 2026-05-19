import { describe, expect, it } from "vitest";
import {
  TIMELINE_FILTER_KEYS,
  TIMELINE_QUERY_MAX_CHARS,
  defaultTimelineControlsState,
  defaultTimelineFilters,
  normalizeTimelineControlsState,
  normalizeTimelineFilters,
  normalizeTimelineQuery,
  timelineFilterKeyForType
} from "../../src/lib/timeline";

describe("timeline control policy", () => {
  it("builds default filters and timeline control state", () => {
    expect(Object.keys(defaultTimelineFilters())).toEqual([...TIMELINE_FILTER_KEYS]);
    expect(defaultTimelineControlsState()).toEqual({
      query: "",
      filters: defaultTimelineFilters(),
      followStream: true,
      selectedEventId: null,
      scrollAnchorId: null
    });
  });

  it("normalizes timeline controls with bounded query, filters, follow mode, and ids", () => {
    const controls = normalizeTimelineControlsState({
      query: "x".repeat(TIMELINE_QUERY_MAX_CHARS + 2),
      filters: { messages: false, tools: true },
      followStream: false,
      selectedEventId: "selected",
      scrollAnchorId: "anchor"
    });

    expect(controls.query).toHaveLength(TIMELINE_QUERY_MAX_CHARS);
    expect(controls.filters.messages).toBe(false);
    expect(controls.filters.tools).toBe(true);
    expect(controls.filters.errors).toBe(true);
    expect(controls.followStream).toBe(false);
    expect(controls.selectedEventId).toBe("selected");
    expect(controls.scrollAnchorId).toBe("anchor");

    expect(normalizeTimelineControlsState(null)).toEqual(defaultTimelineControlsState());
    expect(normalizeTimelineQuery(10)).toBe("");
    expect(normalizeTimelineFilters(null)).toEqual(defaultTimelineFilters());
    expect(normalizeTimelineControlsState({
      selectedEventId: "",
      scrollAnchorId: "x".repeat(201)
    })).toMatchObject({
      selectedEventId: null,
      scrollAnchorId: null
    });
  });

  it("maps known and future event types to timeline filter buckets", () => {
    expect(timelineFilterKeyForType("agent_message_chunk")).toBe("messages");
    expect(timelineFilterKeyForType("user_prompt")).toBe("messages");
    expect(timelineFilterKeyForType("prompt_result")).toBe("messages");
    expect(timelineFilterKeyForType("agent_thought_chunk")).toBe("thoughts");
    expect(timelineFilterKeyForType("runtime_activity")).toBe("tools");
    expect(timelineFilterKeyForType("tool_call")).toBe("tools");
    expect(timelineFilterKeyForType("custom_tool_result")).toBe("tools");
    expect(timelineFilterKeyForType("permission_requested")).toBe("permissions");
    expect(timelineFilterKeyForType("unsupported_request")).toBe("permissions");
    expect(timelineFilterKeyForType("extension_audit")).toBe("permissions");
    expect(timelineFilterKeyForType("permission_audit")).toBe("permissions");
    expect(timelineFilterKeyForType("safety_audit")).toBe("permissions");
    expect(timelineFilterKeyForType("custom_permission")).toBe("permissions");
    expect(timelineFilterKeyForType("raw_acp_event")).toBe("raw");
    expect(timelineFilterKeyForType("custom_raw")).toBe("raw");
    expect(timelineFilterKeyForType("process_lifecycle")).toBe("terminal");
    expect(timelineFilterKeyForType("terminal_output")).toBe("terminal");
    expect(timelineFilterKeyForType("session_ready")).toBe("sessions");
    expect(timelineFilterKeyForType("session_notification")).toBe("sessions");
    expect(timelineFilterKeyForType("session_loaded")).toBe("sessions");
    expect(timelineFilterKeyForType("plan_updated")).toBe("plans");
    expect(timelineFilterKeyForType("plan_step")).toBe("plans");
    expect(timelineFilterKeyForType("error")).toBe("errors");
    expect(timelineFilterKeyForType("runtime_error")).toBe("errors");
    expect(timelineFilterKeyForType("mcp_call")).toBe("mcp");
    expect(timelineFilterKeyForType("memory_search")).toBe("memory");
    expect(timelineFilterKeyForType("hook_decision")).toBe("hooks");
    expect(timelineFilterKeyForType("plugin_event")).toBe("plugins");
    expect(timelineFilterKeyForType("background_task")).toBe("background");
    expect(timelineFilterKeyForType("unknown")).toBe("messages");
  });
});
