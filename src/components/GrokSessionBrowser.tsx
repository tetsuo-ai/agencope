import { useMemo, useState } from "react";
import {
  GROK_SESSION_RENDER_LIMIT,
  type GrokSessionSummary,
  type GrokSessionsApiSnapshot
} from "../lib/grokSessions";

interface GrokSessionBrowserProps {
  snapshot: GrokSessionsApiSnapshot | null;
  loading: boolean;
  error: string;
  disabled: boolean;
  onRefresh: () => void;
  onLoadSession: (sessionId: string) => void;
}

type GrokSessionStatusFilter = "all" | GrokSessionSummary["status"];

export function GrokSessionBrowser({
  snapshot,
  loading,
  error,
  disabled,
  onRefresh,
  onLoadSession
}: GrokSessionBrowserProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GrokSessionStatusFilter>("all");
  const sessions = snapshot?.sessions ?? [];
  const filtered = useMemo(
    () => filterSessions(sessions, query, status),
    [sessions, query, status]
  );
  const visible = filtered.slice(0, GROK_SESSION_RENDER_LIMIT);

  return (
    <div className="grok-session-browser">
      <div className="panel-title">
        <h3>Grok Sessions</h3>
        <span className="badge">{sessions.length} discovered</span>
        <button
          type="button"
          aria-label="Refresh Grok sessions"
          onClick={onRefresh}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
      <div className="session-filter-grid">
        <label>
          <span>Filter sessions</span>
          <input
            aria-label="Filter Grok sessions by workspace, title, model, date, status, or parent"
            placeholder="Workspace, title, model, date, status, parent"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          <span>Status</span>
          <select
            aria-label="Filter Grok sessions by status"
            value={status}
            onChange={(event) => setStatus(event.target.value as GrokSessionStatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="ready">Ready</option>
            <option value="warning">Warning</option>
          </select>
        </label>
      </div>
      {loading ? (
        <p className="empty-state">Loading Grok session summaries.</p>
      ) : error ? (
        <p className="inline-error">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Grok session summaries have not loaded yet.</p>
      ) : sessions.length === 0 ? (
        <p className="empty-state">{snapshot.warnings[0] ?? "No Grok sessions discovered."}</p>
      ) : (
        <>
          <p className="muted">
            Showing {visible.length} of {filtered.length} matching sessions from {snapshot.root}.
          </p>
          {snapshot.warnings.length > 0 && (
            <ul className="compact-list" aria-label="Grok session warnings">
              {snapshot.warnings.map((warning) => (
                <li key={warning} className="inline-error">{warning}</li>
              ))}
            </ul>
          )}
          {visible.length === 0 ? (
            <p className="empty-state">No Grok sessions match current filters.</p>
          ) : (
            <ol className="compact-list session-list" aria-label="Grok session summaries">
              {visible.map((session) => (
                <li key={`${session.encodedWorkspace}:${session.sessionId}`}>
                  <div className="session-row grok-session-row">
                    <div>
                      <strong>{session.title}</strong>
                      <small>{session.sessionId}</small>
                      <small title={session.workspace}>{session.workspace}</small>
                      <dl className="metadata-grid">
                        <dt>Model</dt>
                        <dd>{session.model}</dd>
                        <dt>Status</dt>
                        <dd>{session.status}</dd>
                        <dt>Created</dt>
                        <dd>{formatDate(session.createdAt)}</dd>
                        <dt>Updated</dt>
                        <dd>{formatDate(session.updatedAt)}</dd>
                        <dt>Messages</dt>
                        <dd>{formatNullableNumber(session.messageCount)}</dd>
                        <dt>Turns</dt>
                        <dd>{formatNullableNumber(session.turnCount)}</dd>
                        <dt>Parent</dt>
                        <dd>{session.parentSessionId ?? "none"}</dd>
                        <dt>Tokens</dt>
                        <dd>{formatTokenUsage(session.tokenUsage)}</dd>
                        <dt>Disk</dt>
                        <dd>{formatBytes(session.diskBytes)}</dd>
                      </dl>
                      {session.warnings.length > 0 && (
                        <ul className="compact-list" aria-label={`Warnings for ${session.sessionId}`}>
                          {session.warnings.map((warning) => (
                            <li key={warning} className="inline-error">{warning}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="session-actions">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onLoadSession(session.sessionId)}
                      >
                        Load
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

function filterSessions(
  sessions: GrokSessionSummary[],
  query: string,
  status: GrokSessionStatusFilter
): GrokSessionSummary[] {
  const normalized = query.trim().toLowerCase();
  return sessions.filter((session) => {
    if (status !== "all" && session.status !== status) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    return sessionSearchText(session).includes(normalized);
  });
}

function sessionSearchText(session: GrokSessionSummary): string {
  return [
    session.sessionId,
    session.workspace,
    session.title,
    session.model,
    session.createdAt,
    session.updatedAt,
    session.status,
    session.parentSessionId ?? ""
  ].join(" ").toLowerCase();
}

function formatDate(value: string): string {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toLocaleString() : value;
}

function formatNullableNumber(value: number | null): string {
  return value === null ? "unknown" : value.toLocaleString();
}

function formatTokenUsage(value: GrokSessionSummary["tokenUsage"]): string {
  if (!value) {
    return "unknown";
  }
  return [
    value.input !== undefined ? `${value.input.toLocaleString()} input` : "",
    value.output !== undefined ? `${value.output.toLocaleString()} output` : "",
    value.total !== undefined ? `${value.total.toLocaleString()} total` : ""
  ].filter(Boolean).join(", ") || "unknown";
}

function formatBytes(value: number): string {
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
