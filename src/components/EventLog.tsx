import { Clipboard, FileJson, FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { AgentScopeEvent, AgentScopeState, ToolRisk } from "../lib/events";
import {
  buildEventLogEntries,
  createMarkdownTranscript,
  createReplayBundle,
  createStaticReplayHtml,
  filterEventLogEntries,
  validateReplayBundleText,
  replayEventsFromBundle,
  type ObservabilitySeverity
} from "../lib/observability";
import { PERFORMANCE_LIMITS } from "../lib/performance";
import type { SafetyAuditAction, SafetyAuditStatus } from "../lib/security";

export function EventLog({
  events,
  debugRaw,
  state,
  onCopyExport,
  onReplayImport,
  onAudit
}: {
  events: AgentScopeEvent[];
  debugRaw: boolean;
  state: AgentScopeState;
  onCopyExport?: (label: string, value: string) => void;
  onReplayImport?: (events: AgentScopeEvent[]) => void;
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
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const entries = useMemo(() => buildEventLogEntries(events), [events]);
  const visibleEntries = useMemo(
    () => filterEventLogEntries(entries, query, visibleSeverities(severity)),
    [entries, query, severity]
  );

  const copyMarkdown = () => {
    onCopyExport?.("markdown transcript", createMarkdownTranscript(events, state));
    onAudit?.("export", "markdown transcript", "copied", "Copied Markdown transcript export.", "read");
  };
  const copyReplayBundle = () => {
    onCopyExport?.("JSON replay bundle", JSON.stringify(createReplayBundle(events, state, debugRaw), null, 2));
    onAudit?.("export", "JSON replay bundle", "copied", "Copied JSON replay bundle export.", "read");
  };
  const copyStaticReplay = () => {
    onCopyExport?.("static replay HTML", createStaticReplayHtml(createReplayBundle(events, state, false)));
    onAudit?.("export", "static replay HTML", "copied", "Copied static replay HTML export.", "read");
  };
  const validateImport = () => {
    const parsed = validateReplayBundleText(importText);
    if (!parsed.ok) {
      setImportMessage(parsed.error);
      onAudit?.("replay_import", "JSON replay bundle", "blocked", parsed.error, "read");
      return;
    }
    const replayEvents = replayEventsFromBundle(parsed.bundle);
    onReplayImport?.(replayEvents);
    const summary = `${onReplayImport ? "Replay bundle imported" : "Replay bundle valid"}: ${replayEvents.length} events${parsed.warnings.length ? ` / ${parsed.warnings.join(", ")}` : ""}`;
    setImportMessage(summary);
    onAudit?.("replay_import", "JSON replay bundle", "validated", summary, "read");
  };

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Event Log</h2>
        <span className="badge">{debugRaw ? "raw allowed" : "normalized"}</span>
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
      <div className="button-row">
        <button type="button" onClick={copyMarkdown}>
          <FileText size={15} />
          Copy Markdown
        </button>
        <button type="button" onClick={copyReplayBundle}>
          <FileJson size={15} aria-hidden="true" data-icon-role="export" />
          Copy replay JSON
        </button>
        <button type="button" onClick={copyStaticReplay}>
          <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
          Copy static replay
        </button>
      </div>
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
                  <pre>{JSON.stringify(entry.payload.raw, null, 2)}</pre>
                </details>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      <label className="field-label" htmlFor="replay-import">Import replay bundle</label>
      <textarea
        id="replay-import"
        value={importText}
        onChange={(event) => setImportText(event.target.value)}
        placeholder="Paste AgentScope replay JSON"
      />
      <button type="button" onClick={validateImport}>Import replay</button>
      {importMessage && <p className="muted">{importMessage}</p>}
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
