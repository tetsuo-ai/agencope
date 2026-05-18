import { ListFilter } from "lucide-react";
import type { AgentScopeEvent } from "../lib/events";
import { TimelineItem, type TimelineEntry } from "./TimelineItem";

interface RunTimelineProps {
  events: AgentScopeEvent[];
  selectedId: string | null;
  onSelect: (entry: TimelineEntry) => void;
}

const TIMELINE_LIMIT = 150;

export function RunTimeline({ events, selectedId, onSelect }: RunTimelineProps) {
  const entries = timelineEntriesFromEvents(events);

  return (
    <section className="run-timeline">
      <div className="timeline-toolbar">
        <div>
          <p className="eyebrow">Live Run</p>
          <h2>Timeline</h2>
        </div>
        <span className="badge">
          <ListFilter size={14} />
          latest {entries.length}
        </span>
      </div>
      {entries.length === 0 ? (
        <div className="timeline-empty">
          <h3>No run activity yet</h3>
          <p>Submit a prompt to watch messages, thoughts, tools, plans, permissions, and errors stream here.</p>
        </div>
      ) : (
        <ol className="run-timeline-list">
          {entries.map((entry) => (
            <TimelineItem
              key={entry.id}
              entry={entry}
              selected={entry.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

export function timelineEntriesFromEvents(events: AgentScopeEvent[]): TimelineEntry[] {
  return events.slice(-TIMELINE_LIMIT).map((event) => ({
    id: event.id,
    type: event.type,
    title: eventTitle(event),
    summary: eventSummary(event),
    timestamp: event.timestamp,
    status: eventStatus(event),
    risk: "risk" in event ? event.risk : undefined,
    payload: event
  }));
}

function eventTitle(event: AgentScopeEvent): string {
  switch (event.type) {
    case "agent_message_chunk":
      return "Assistant message";
    case "agent_thought_chunk":
      return "Thought";
    case "tool_call":
      return event.name;
    case "plan_updated":
      return "Plan update";
    case "permission_requested":
      return "Permission request";
    case "unsupported_request":
      return "Unsupported request";
    case "permission_audit":
      return "Permission audit";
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

function eventSummary(event: AgentScopeEvent): string {
  switch (event.type) {
    case "agent_message_chunk":
    case "agent_thought_chunk":
      return compact(event.text);
    case "tool_call":
      return `${event.status} ${event.name}`;
    case "plan_updated":
      return `${event.entries.length} plan entries`;
    case "permission_requested":
    case "unsupported_request":
    case "permission_audit":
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

function eventStatus(event: AgentScopeEvent): string | undefined {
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
