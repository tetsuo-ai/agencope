import { Search } from "lucide-react";
import { useMemo, useState } from "react";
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
        <ol className="event-log">
          {visibleEntries.slice(-PERFORMANCE_LIMITS.eventLogRows).map((entry) => (
            <li key={entry.id}>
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
            </li>
          ))}
        </ol>
      )}
    </section>
  );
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
