import { Copy, List } from "lucide-react";
import { PERFORMANCE_LIMITS, truncatePreviewText } from "../lib/performance";
import { extractPayloadFileChanges } from "../lib/toolPresentation";
import { DiffViewer, type DiffFileChange } from "./DiffViewer";
import type { TimelineEntry } from "./TimelineItem";

interface EventInspectorProps {
  entry: TimelineEntry | null;
  entries?: TimelineEntry[];
  debugRaw: boolean;
  onCopy: (value: string) => void;
}

export function EventInspector({ entry, entries = [], debugRaw, onCopy }: EventInspectorProps) {
  const visiblePayload = entry ? inspectorPayload(entry.payload, debugRaw) : "";
  const audit = entry ? auditMetadata(entry) : [];
  const related = entry ? relatedEntries(entry, entries) : [];
  const diffFiles = entry ? diffFilesFromPayload(entry.payload) : [];

  return (
    <>
      <div className="panel-title">
        <div className="title-with-icon">
          <List size={16} strokeWidth={1.8} />
          <h2>Inspector</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Copy selected event JSON"
          title="Copy selected event JSON"
          disabled={!entry}
          onClick={() => onCopy(visiblePayload)}
        >
          <Copy size={15} strokeWidth={1.8} />
        </button>
      </div>
      {entry ? (
        <div className="inspector-content">
          <div className="insp-head">
            <p className="eyebrow">Inspector · {entry.type}</p>
            <h3>{entry.title}</h3>
            <p>{entry.summary}</p>
          </div>
          <dl className="inspector-meta kv">
            <dt>Event ID</dt>
            <dd>{entry.id}</dd>
            <dt>Time</dt>
            <dd>{new Date(entry.timestamp).toLocaleString()}</dd>
            {audit.map(([label, value]) => (
              <div key={label} className="kv-pair">
                <dt>{label}</dt>
                <dd>{String(value)}</dd>
              </div>
            ))}
          </dl>
          {related.length > 0 && (
            <div className="related-events insp-block">
              <p className="eyebrow">Related events</p>
              <ul className="stack-list compact-list">
                {related.map((relatedEntry) => (
                  <li key={relatedEntry.id}>
                    <strong>{relatedEntry.title}</strong>
                    <span>{relatedEntry.id}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diffFiles.length > 0 && (
            <div className="insp-block">
              <p className="eyebrow">File preview</p>
              <DiffViewer files={diffFiles} />
            </div>
          )}
          <div className="insp-block">
            <p className="eyebrow">{debugRaw ? "Raw debug JSON" : "Redacted event JSON"}</p>
            <pre className="json-preview json-block">{visiblePayload}</pre>
          </div>
          {!debugRaw && (
            <p className="empty-state">Raw ACP fields are hidden. Enable AGENCOPE_DEBUG_RAW=1 to inspect raw payloads.</p>
          )}
        </div>
      ) : (
        <div className="timeline-empty">
          <h3>No selection</h3>
          <p>Select a timeline item to inspect summary, audit metadata, related IDs, and redacted JSON.</p>
        </div>
      )}
    </>
  );
}

function diffFilesFromPayload(payload: unknown): DiffFileChange[] {
  return extractPayloadFileChanges(payload);
}

function inspectorPayload(payload: unknown, includeRaw: boolean): string {
  const value = JSON.stringify(redactInspectorValue(includeRaw ? payload : omitRaw(payload), "event"), null, 2) ?? "null";
  return truncatePreviewText(value, PERFORMANCE_LIMITS.rawJsonPreviewChars);
}

function omitRaw(value: unknown): unknown {
  if (!isRecord(value)) {
    return value;
  }
  const { raw: _raw, ...rest } = value;
  return rest;
}

function auditMetadata(entry: TimelineEntry): Array<[string, string | number]> {
  const payload = isRecord(entry.payload) ? entry.payload : {};
  return [
    ["Type", entry.type],
    ["Status", entry.status],
    ["Risk", entry.risk],
    ["Sequence", payload.sequence],
    ["Source", payload.source],
    ["Correlation", payload.correlationId],
    ["Parent", payload.parentId],
    ["Target", payload.targetClientId]
  ].filter((item): item is [string, string | number] =>
    typeof item[1] === "string" || typeof item[1] === "number"
  );
}

function relatedEntries(entry: TimelineEntry, entries: TimelineEntry[]): TimelineEntry[] {
  const selectedRefs = eventRefs(entry.payload);
  if (selectedRefs.size === 0) {
    return [];
  }
  return entries
    .filter((candidate) => candidate.id !== entry.id && intersects(selectedRefs, eventRefs(candidate.payload)))
    .slice(0, 6);
}

function eventRefs(payload: unknown): Set<string> {
  if (!isRecord(payload)) {
    return new Set();
  }
  return new Set([
    payload.id,
    payload.requestId,
    payload.correlationId,
    payload.parentId,
    payload.sessionId,
    payload.taskId
  ].filter((value): value is string => typeof value === "string" && value.length > 0));
}

function intersects(first: Set<string>, second: Set<string>): boolean {
  for (const value of first) {
    if (second.has(value)) {
      return true;
    }
  }
  return false;
}

function redactInspectorValue(value: unknown, key: string): unknown {
  if (secretKey(key)) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return secretText(value) ? "[redacted]" : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactInspectorValue(entry, key));
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        redactInspectorValue(entryValue, entryKey)
      ])
    );
  }
  return value;
}

function secretKey(key: string): boolean {
  return /api[_-]?key|authorization|credential|password|secret|token/i.test(key);
}

function secretText(value: string): boolean {
  return /Bearer\s+\S+|sk-[A-Za-z0-9_-]+|xai-[A-Za-z0-9_-]+|xox[baprs]-[A-Za-z0-9_-]+/i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
