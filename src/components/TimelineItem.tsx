import { AlertTriangle, Brain, CheckSquare, Circle, FileText, Shield, Terminal, Wrench } from "lucide-react";
import type { ToolRisk } from "../lib/events";

export interface TimelineEntry {
  id: string;
  type: string;
  title: string;
  summary: string;
  timestamp: string;
  status?: string;
  risk?: ToolRisk;
  payload: unknown;
}

interface TimelineItemProps {
  entry: TimelineEntry;
  selected: boolean;
  onSelect: (entry: TimelineEntry) => void;
}

export function TimelineItem({ entry, selected, onSelect }: TimelineItemProps) {
  const Icon = iconForType(entry.type);

  return (
    <li data-timeline-entry-id={entry.id}>
      <button
        type="button"
        className={`timeline-item ${selected ? "selected" : ""}`}
        onClick={() => onSelect(entry)}
        aria-pressed={selected}
      >
        <span className="timeline-icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="timeline-body">
          <span className="timeline-headline">
            <strong>{entry.title}</strong>
            <time>{new Date(entry.timestamp).toLocaleTimeString()}</time>
          </span>
          <span className="timeline-summary">{entry.summary}</span>
          <span className="timeline-tags">
            <span className="badge">{entry.type}</span>
            {entry.status && <span className="badge">{entry.status}</span>}
            {entry.risk && <span className={`risk ${entry.risk}`}>{entry.risk}</span>}
          </span>
        </span>
      </button>
    </li>
  );
}

function iconForType(type: string) {
  if (type.includes("thought")) {
    return Brain;
  }
  if (type.includes("tool")) {
    return Wrench;
  }
  if (type.includes("permission") || type.includes("audit")) {
    return Shield;
  }
  if (type.includes("plan")) {
    return CheckSquare;
  }
  if (type.includes("process")) {
    return Terminal;
  }
  if (type.includes("error") || type.includes("unsupported")) {
    return AlertTriangle;
  }
  if (type.includes("message")) {
    return FileText;
  }
  return Circle;
}
