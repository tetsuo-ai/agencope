import { Clipboard, Search } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";
import type { AgentScopeEvent, AgentScopeState, ToolRisk } from "../lib/events";
import {
  buildEventLogEntries,
  filterEventLogEntries,
  type ObservabilitySeverity
} from "../lib/observability";
import { PERFORMANCE_LIMITS, truncatePreviewText } from "../lib/performance";
import type { SafetyAuditAction, SafetyAuditStatus } from "../lib/security";
import { ConfirmedActionButton } from "./ConfirmedActionButton";
import { ExportDialog } from "./ExportDialog";

export function EventLog({
  events,
  debugRaw,
  state,
  onCopyExport,
  onReplayImport,
  onClearRun,
  onAudit
}: {
  events: AgentScopeEvent[];
  debugRaw: boolean;
  state: AgentScopeState;
  onCopyExport?: (label: string, value: string) => void;
  onReplayImport?: (events: AgentScopeEvent[]) => void;
  onClearRun?: () => void;
  onAudit?: (
    action: SafetyAuditAction,
    target: string,
    status: SafetyAuditStatus,
    summary: string,
    risk?: ToolRisk
  ) => void;
}) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<ObservabilitySeverity>("info");
  const entries = useMemo(() => buildEventLogEntries(events), [events]);
  const visibleEntries = useMemo(
    () => filterEventLogEntries(entries, query, visibleSeverities(severity)),
    [entries, query, severity]
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Event Log</h2>
        <span className="badge">{debugRaw ? "raw allowed" : "normalized"}</span>
        {onClearRun && (
          <ConfirmedActionButton
            label="Clear run"
            disabled={events.length === 0}
            warning="Clearing the run removes the current browser timeline; AgentScope cannot restore it unless you import a replay."
            onConfirm={onClearRun}
          />
        )}
      </div>
      <div className="event-log-controls">
        <label className="timeline-search">
          <Search size={15} aria-hidden="true" data-icon-role="search" />
          <span className="sr-only">Search events</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search events"
          />
        </label>
        <label>
          Severity
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as ObservabilitySeverity)}
          >
            <option value="info">info+</option>
            <option value="warning">warning+</option>
            <option value="error">error</option>
          </select>
        </label>
      </div>
      <ExportDialog
        events={events}
        debugRaw={debugRaw}
        state={state}
        onCopyExport={onCopyExport}
        onReplayImport={onReplayImport}
        onAudit={onAudit}
      />
      {events.length === 0 ? (
        <p className="empty-state">Normalized events appear here.</p>
      ) : visibleEntries.length === 0 ? (
        <p className="empty-state">No events match the current filters.</p>
      ) : (
        <ol className="event-log" aria-label="Event log entries">
          {visibleEntries.slice(-PERFORMANCE_LIMITS.eventLogRows).map((entry) => (
            <li
              key={entry.id}
              tabIndex={0}
              aria-label={`${entry.label} event log row`}
              onKeyDown={navigateEventLogRows}
            >
              <span>{entry.label}</span>
              <time>{new Date(entry.timestamp).toLocaleTimeString()}</time>
              <small>{entry.sequence === null ? "seq -" : `seq ${entry.sequence}`}</small>
              <small>{entry.durationMs === null ? "duration -" : `${entry.durationMs}ms`}</small>
              <small>{entry.source}</small>
              <small>{entry.severity}</small>
              <small>{entry.correlationId ?? "no correlation"}</small>
              {debugRaw && entry.rawAvailable ? (
                <details>
                  <summary>Raw</summary>
                  <pre>{truncatePreviewText(
                    JSON.stringify(entry.payload.raw, null, 2) ?? "null",
                    PERFORMANCE_LIMITS.rawJsonPreviewChars
                  )}</pre>
                </details>
              ) : null}
              {onCopyExport && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Copy event ${entry.label} JSON`}
                  title={`Copy event ${entry.label} JSON`}
                  onClick={() => onCopyExport(`event ${entry.id} JSON`, eventLogPayload(entry.payload, debugRaw))}
                >
                  <Clipboard size={14} />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function eventLogPayload(event: AgentScopeEvent, debugRaw: boolean): string {
  const payload = debugRaw ? event : { ...event, raw: undefined };
  return truncatePreviewText(
    JSON.stringify(payload, null, 2) ?? "null",
    PERFORMANCE_LIMITS.rawJsonPreviewChars
  );
}

function navigateEventLogRows(event: KeyboardEvent<HTMLLIElement>): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    return;
  }
  const rows = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLLIElement>("li[tabindex='0']") ?? []);
  const currentIndex = rows.indexOf(event.currentTarget);
  if (currentIndex === -1 || rows.length === 0) {
    return;
  }
  event.preventDefault();
  const nextIndex = event.key === "Home"
    ? 0
    : event.key === "End"
      ? rows.length - 1
      : event.key === "ArrowDown"
        ? Math.min(currentIndex + 1, rows.length - 1)
        : Math.max(currentIndex - 1, 0);
  rows[nextIndex]?.focus();
}

function visibleSeverities(severity: ObservabilitySeverity): ObservabilitySeverity[] {
  if (severity === "error") {
    return ["error"];
  }
  if (severity === "warning") {
    return ["warning", "error"];
  }
  return ["info", "warning", "error"];
}
