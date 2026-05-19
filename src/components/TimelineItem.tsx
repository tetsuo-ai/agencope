import { AlertTriangle, Brain, CheckSquare, Circle, FileText, Shield, Terminal, Wrench } from "lucide-react";
import type { AgentScopeEvent, ToolCallAnnotation } from "../lib/events";
import { getTimelineRenderers } from "../lib/extensions";
import type { ToolRisk } from "../lib/events";
import { ErrorBoundary } from "./ErrorBoundary";

export interface TimelineEntry {
  id: string;
  type: string;
  title: string;
  summary: string;
  timestamp: string;
  status?: string;
  risk?: ToolRisk;
  annotations?: ToolCallAnnotation[];
  payload: unknown;
}

interface TimelineItemProps {
  entry: TimelineEntry;
  selected: boolean;
  debugRaw?: boolean;
  onSelect: (entry: TimelineEntry) => void;
}

export function TimelineItem({ entry, selected, debugRaw = false, onSelect }: TimelineItemProps) {
  const Icon = iconForType(entry.type);
  const event = eventFromPayload(entry.payload);
  const extensionRenderers = event ? getTimelineRenderers(event.type) : [];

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
            {entry.annotations?.map((annotation, index) => (
              <span
                key={`${annotation.source}-${annotation.label}-${index}`}
                className="badge"
                title={annotation.output}
              >
                {annotationBadgeText(annotation)}
              </span>
            ))}
          </span>
          {event && extensionRenderers.length > 0 && (
            <span className="timeline-extension-renderers" aria-label="Extension timeline renderers">
              {extensionRenderers.map((renderer) => {
                const ExtensionRenderer = renderer.component;
                return (
                  <ErrorBoundary
                    key={renderer.id}
                    label={`Timeline extension ${renderer.id}`}
                    variant="inline"
                  >
                    <ExtensionRenderer
                      event={event}
                      selected={selected}
                      debugRaw={debugRaw}
                    />
                  </ErrorBoundary>
                );
              })}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function annotationBadgeText(annotation: ToolCallAnnotation): string {
  return [
    annotation.source,
    annotation.label,
    annotation.status,
    annotation.output ? compactAnnotationOutput(annotation.output) : undefined
  ].filter(Boolean).join(" ");
}

function compactAnnotationOutput(value: string): string {
  return value.length > 80 ? `${value.slice(0, 77)}...` : value;
}

function eventFromPayload(payload: unknown): AgentScopeEvent | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const candidate = payload as Partial<AgentScopeEvent>;
  return typeof candidate.id === "string" &&
    typeof candidate.type === "string" &&
    typeof candidate.timestamp === "string"
    ? candidate as AgentScopeEvent
    : null;
}

function iconForType(type: string) {
  if (type.includes("memory")) {
    return Brain;
  }
  if (type.includes("thought")) {
    return Brain;
  }
  if (type.includes("tool")) {
    return Wrench;
  }
  if (type.includes("runtime")) {
    return Wrench;
  }
  if (type.includes("extension")) {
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
  if (type.includes("message") || type.includes("prompt")) {
    return FileText;
  }
  return Circle;
}
