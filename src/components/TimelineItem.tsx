import {
  Box,
  Brain,
  CheckSquare,
  MessageSquare,
  Shield,
  ShieldOff,
  Wrench
} from "lucide-react";
import type { AgenCopeEvent, ToolCallAnnotation } from "../lib/events";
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
        className={`timeline-item event ${kindClassForType(entry.type)} ${selected ? "selected" : ""}`}
        onClick={() => onSelect(entry)}
        aria-pressed={selected}
      >
        <span className="timeline-icon" aria-hidden="true">
          <Icon size={16} strokeWidth={1.8} />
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

function eventFromPayload(payload: unknown): AgenCopeEvent | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const candidate = payload as Partial<AgenCopeEvent>;
  return typeof candidate.id === "string" &&
    typeof candidate.type === "string" &&
    typeof candidate.timestamp === "string"
    ? candidate as AgenCopeEvent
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
    return Wrench;
  }
  if (type.includes("error") || type.includes("unsupported")) {
    return ShieldOff;
  }
  if (type.includes("message") || type.includes("prompt")) {
    return MessageSquare;
  }
  return Box;
}

function kindClassForType(type: string): string {
  if (type.includes("tool") || type.includes("runtime") || type.includes("extension")) {
    return "k-tool";
  }
  if (type.includes("plan")) {
    return "k-plan";
  }
  if (type.includes("permission") || type.includes("unsupported") || type.includes("audit")) {
    return "k-permission";
  }
  if (type.includes("result") || type.includes("session_ready")) {
    return "k-result";
  }
  if (type.includes("message") || type.includes("thought") || type.includes("prompt")) {
    return "k-message";
  }
  return "k-event";
}
