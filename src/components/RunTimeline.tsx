import { List, Pause, Play, Search } from "lucide-react";
import { useEffect, useMemo, useRef, type UIEvent } from "react";
import type { AgenCopeEvent } from "../lib/events";
import { PERFORMANCE_LIMITS } from "../lib/performance";
import {
  TIMELINE_FILTER_KEYS,
  timelineFilterKeyForType,
  type TimelineFilterKey,
  type TimelineFilterState
} from "../lib/timeline";
import { TimelineItem, type TimelineEntry } from "./TimelineItem";

interface RunTimelineProps {
  events: AgenCopeEvent[];
  selectedId: string | null;
  query: string;
  filters: TimelineFilterState;
  followStream: boolean;
  scrollAnchorId: string | null;
  debugRaw?: boolean;
  onSelect: (entry: TimelineEntry) => void;
  onQueryChange: (query: string) => void;
  onFilterChange: (filter: TimelineFilterKey, enabled: boolean) => void;
  onFollowStreamChange: (enabled: boolean) => void;
  onScrollAnchorChange: (entryId: string | null) => void;
}

export function RunTimeline({
  events,
  selectedId,
  query,
  filters,
  followStream,
  scrollAnchorId,
  debugRaw = false,
  onSelect,
  onQueryChange,
  onFilterChange,
  onFollowStreamChange,
  onScrollAnchorChange
}: RunTimelineProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const endRef = useRef<HTMLLIElement>(null);
  const entries = timelineEntriesFromEvents(events);
  const visibleEntries = useMemo(
    () => filterTimelineEntries(entries, query, filters),
    [entries, query, filters]
  );
  const visibleSections = useMemo(
    () => timelineSectionsFromEntries(visibleEntries),
    [visibleEntries]
  );

  useEffect(() => {
    if (followStream) {
      endRef.current?.scrollIntoView?.({ block: "end" });
    }
  }, [followStream, visibleEntries.length, visibleEntries.at(-1)?.id]);

  useEffect(() => {
    if (!followStream && scrollAnchorId) {
      const anchor = findEntryElement(listRef.current, scrollAnchorId);
      if (anchor) {
        anchor.scrollIntoView({ block: "nearest" });
      }
    }
  }, [followStream, scrollAnchorId, visibleEntries.length]);

  const handleScroll = (event: UIEvent<HTMLOListElement>) => {
    const list = event.currentTarget;
    const distanceFromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    if (distanceFromBottom > 80) {
      onScrollAnchorChange(findScrollAnchorId(list));
      if (followStream) {
        onFollowStreamChange(false);
      }
    }
  };

  return (
    <section className="run-timeline cp-main">
      <div className="timeline-toolbar cp-toolbar">
        <div>
          <p className="eyebrow">Live Run</p>
          <h2>Timeline</h2>
        </div>
        <span className="badge">
          <List size={14} strokeWidth={1.8} />
          {visibleEntries.length} of {entries.length}
        </span>
      </div>
      <div className="timeline-controls">
        <label className="timeline-search">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">Search timeline</span>
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search timeline"
          />
        </label>
        <button
          type="button"
          className={`follow-toggle ${followStream ? "active" : ""}`}
          aria-pressed={followStream}
          onClick={() => onFollowStreamChange(!followStream)}
        >
          {followStream ? <Play size={15} strokeWidth={1.8} /> : <Pause size={15} strokeWidth={1.8} />}
          Follow stream
        </button>
        <div className="timeline-filter-grid" aria-label="Timeline filters">
          {TIMELINE_FILTER_KEYS.map((filter) => (
            <label key={filter} className="filter-chip">
              <input
                type="checkbox"
                checked={filters[filter]}
                onChange={(event) => onFilterChange(filter, event.target.checked)}
              />
              {filter}
            </label>
          ))}
        </div>
      </div>
      {entries.length === 0 ? (
        <div className="timeline-empty">
          <h3>No run activity yet</h3>
          <p>Submit a prompt to watch user prompts, messages, thoughts, tools, plans, permissions, runtime activity, and errors stream here.</p>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="timeline-empty">
          <h3>No matching activity</h3>
          <p>Adjust filters or search to restore timeline entries.</p>
        </div>
      ) : (
        <ol className="run-timeline-list cp-timeline tl-rail" ref={listRef} onScroll={handleScroll}>
          {visibleSections.map((section, sectionIndex) => (
            <li key={`${section.id}-${sectionIndex}`} className="timeline-section-group">
              <div className="tl-section" aria-hidden="true">
                <span className="num">{section.num}</span>
                <span className="label">{section.label}</span>
                <span className="line" />
              </div>
              <ol className="timeline-section-events">
                {section.entries.map((entry) => (
                  <TimelineItem
                    key={entry.id}
                    entry={entry}
                    selected={entry.id === selectedId}
                    debugRaw={debugRaw}
                    onSelect={onSelect}
                  />
                ))}
              </ol>
            </li>
          ))}
          <li ref={endRef} className="timeline-end" aria-hidden="true" />
        </ol>
      )}
    </section>
  );
}

interface TimelineSection {
  id: string;
  num: string;
  label: string;
  entries: TimelineEntry[];
}

function timelineSectionsFromEntries(entries: TimelineEntry[]): TimelineSection[] {
  const sections: TimelineSection[] = [];
  for (const entry of entries) {
    const section = sectionForEntry(entry);
    const last = sections.at(-1);
    if (!last || last.id !== section.id) {
      sections.push({ ...section, entries: [entry] });
      continue;
    }
    last.entries.push(entry);
  }
  return sections;
}

function sectionForEntry(entry: TimelineEntry): Omit<TimelineSection, "entries"> {
  if (entry.type.includes("plan")) {
    return { id: "plan", num: "02", label: "Plan" };
  }
  if (
    entry.type.includes("tool") ||
    entry.type.includes("runtime") ||
    entry.type.includes("permission") ||
    entry.type.includes("audit") ||
    entry.type.includes("unsupported")
  ) {
    return { id: "execute", num: "03", label: "Execute" };
  }
  if (
    entry.type.includes("message") ||
    entry.type.includes("thought") ||
    entry.type.includes("result") ||
    entry.type.includes("error")
  ) {
    return { id: "summarize", num: "04", label: "Summarize" };
  }
  return { id: "initialize", num: "01", label: "Initialize" };
}

export function timelineEntriesFromEvents(events: AgenCopeEvent[]): TimelineEntry[] {
  return events.slice(-PERFORMANCE_LIMITS.renderedTimelineItems).map((event) => ({
    id: event.id,
    type: event.type,
    title: eventTitle(event),
    summary: eventSummary(event),
    timestamp: event.timestamp,
    status: eventStatus(event),
    risk: "risk" in event ? event.risk : undefined,
    annotations: event.type === "tool_call" ? event.annotations : undefined,
    payload: event
  }));
}

function eventTitle(event: AgenCopeEvent): string {
  switch (event.type) {
    case "user_prompt":
      return "User prompt";
    case "agent_message_chunk":
      return "Assistant message";
    case "agent_thought_chunk":
      return "Thought";
    case "tool_call":
      return event.name;
    case "hook_failure":
      return "Hook failure";
    case "memory_runtime":
      return "Memory";
    case "runtime_activity":
      return event.label;
    case "plan_updated":
      return "Plan update";
    case "permission_requested":
      return "Permission request";
    case "unsupported_request":
      return "Unsupported request";
    case "extension_audit":
      return "Extension audit";
    case "permission_audit":
      return "Permission audit";
    case "session_notification":
      return "Session notification";
    case "prompt_result":
      return "Prompt result";
    case "safety_audit":
      return "Safety audit";
    case "process_lifecycle":
      return "Process lifecycle";
    case "session_ready":
      return "Session ready";
    case "raw_acp_event":
      return event.method ?? "Raw ACP event";
    case "error":
      return event.code ?? "Error";
  }
}

function eventSummary(event: AgenCopeEvent): string {
  switch (event.type) {
    case "user_prompt":
      return compact(event.text);
    case "agent_message_chunk":
    case "agent_thought_chunk":
      return compact(event.text);
    case "tool_call":
      return `${event.status} ${event.name}`;
    case "hook_failure":
      return event.summary;
    case "memory_runtime":
      return event.summary;
    case "runtime_activity":
      return event.summary;
    case "plan_updated":
      return `${event.entries.length} plan entries`;
    case "permission_requested":
    case "unsupported_request":
    case "extension_audit":
    case "permission_audit":
    case "session_notification":
    case "prompt_result":
    case "safety_audit":
      return event.summary;
    case "process_lifecycle":
      return `${event.phase}: ${event.summary}`;
    case "session_ready":
      return event.session.sessionId ?? "New session";
    case "raw_acp_event":
      return event.label;
    case "error":
      return event.message;
  }
}

function eventStatus(event: AgenCopeEvent): string | undefined {
  if (event.type === "session_notification") {
    return event.severity;
  }
  if ("status" in event && typeof event.status === "string") {
    return event.status;
  }
  if (event.type === "process_lifecycle") {
    return event.phase;
  }
  return undefined;
}

function compact(value: string): string {
  return value.length > 160 ? `${value.slice(0, 157)}...` : value;
}

export function filterTimelineEntries(
  entries: TimelineEntry[],
  query: string,
  filters: TimelineFilterState
): TimelineEntry[] {
  const normalizedQuery = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (!filters[timelineFilterKeyForEntry(entry)]) {
      return false;
    }
    return normalizedQuery.length === 0 ||
      timelineSearchText(entry).includes(normalizedQuery);
  });
}

function timelineFilterKeyForEntry(entry: TimelineEntry): TimelineFilterKey {
  const payload = entry.payload;
  if (isRuntimeActivityPayload(payload)) {
    switch (payload.kind) {
      case "terminal_task":
        return "terminal";
      case "mcp_tool":
        return "mcp";
      case "background_task":
      case "monitor":
      case "volume_stop":
      case "loop":
      case "scheduler":
      case "subagent":
        return "background";
      case "hook":
        return "hooks";
      case "plugin":
        return "plugins";
      case "compaction":
        return "memory";
      default:
        break;
    }
  }
  if (isToolCallPayload(payload)) {
    switch (payload.category) {
      case "terminal":
        return "terminal";
      case "mcp":
        return "mcp";
      case "memory":
        return "memory";
      case "background":
      case "scheduler":
      case "task":
        return "background";
      default:
        break;
    }
  }
  return timelineFilterKeyForType(entry.type);
}

function timelineSearchText(entry: TimelineEntry): string {
  return [
    entry.id,
    entry.type,
    entry.title,
    entry.summary,
    entry.status,
    entry.risk,
    stringifyPayload(entry.payload)
  ].filter(Boolean).join(" ").toLowerCase();
}

function stringifyPayload(payload: unknown): string {
  try {
    return JSON.stringify(payload) ?? "";
  } catch {
    return "";
  }
}

function findScrollAnchorId(list: HTMLOListElement): string | null {
  const items = Array.from(list.querySelectorAll<HTMLElement>("[data-timeline-entry-id]"));
  const anchor = items.find((item) => item.offsetTop + item.offsetHeight >= list.scrollTop);
  return anchor?.dataset.timelineEntryId ?? null;
}

function findEntryElement(list: HTMLOListElement | null, entryId: string): HTMLElement | undefined {
  return Array.from(list?.querySelectorAll<HTMLElement>("[data-timeline-entry-id]") ?? [])
    .find((item) => item.dataset.timelineEntryId === entryId);
}

function isToolCallPayload(value: unknown): value is { type: "tool_call"; category: string } {
  return value !== null &&
    typeof value === "object" &&
    "type" in value &&
    "category" in value &&
    value.type === "tool_call" &&
    typeof value.category === "string";
}

function isRuntimeActivityPayload(value: unknown): value is { type: "runtime_activity"; kind: string } {
  return value !== null &&
    typeof value === "object" &&
    "type" in value &&
    "kind" in value &&
    value.type === "runtime_activity" &&
    typeof value.kind === "string";
}
