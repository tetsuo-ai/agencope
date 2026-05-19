import { useMemo, useState } from "react";
import {
  GROK_SESSION_RENDER_LIMIT,
  type GrokSessionReplaySnapshot,
  type GrokSessionRewindPoint,
  type GrokSessionSummary,
  type GrokSessionsApiSnapshot
} from "../lib/grokSessions";
import { PERFORMANCE_LIMITS } from "../lib/performance";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

interface GrokSessionBrowserProps {
  snapshot: GrokSessionsApiSnapshot | null;
  replay?: GrokSessionReplaySnapshot | null;
  loading: boolean;
  replayLoadingKey?: string | null;
  error: string;
  replayError?: string;
  disabled: boolean;
  onRefresh: () => void;
  onLoadSession: (sessionId: string) => void;
  onReplaySession?: (session: GrokSessionSummary) => void;
  onRewindPoint?: (point: GrokSessionRewindPoint, replay: GrokSessionReplaySnapshot) => void;
}

type GrokSessionStatusFilter = "all" | GrokSessionSummary["status"];

export function GrokSessionBrowser({
  snapshot,
  replay = null,
  loading,
  replayLoadingKey = null,
  error,
  replayError = "",
  disabled,
  onRefresh,
  onLoadSession,
  onReplaySession = () => undefined,
  onRewindPoint = () => undefined
}: GrokSessionBrowserProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GrokSessionStatusFilter>("all");
  const sessions = snapshot?.sessions ?? [];
  const filtered = useMemo(
    () => filterSessions(sessions, query, status),
    [sessions, query, status]
  );
  const visible = filtered.slice(0, Math.min(GROK_SESSION_RENDER_LIMIT, PERFORMANCE_LIMITS.sessionListRows));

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
                        aria-label={`Load Grok session ${session.sessionId}`}
                        onClick={() => onLoadSession(session.sessionId)}
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        disabled={replayLoadingKey === session.sessionKey}
                        aria-label={`Replay Grok session ${session.sessionId}`}
                        onClick={() => onReplaySession(session)}
                      >
                        {replayLoadingKey === session.sessionKey ? "Replaying" : "Replay"}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {replayError && <p className="inline-error">{replayError}</p>}
          {replay && (
            <GrokSessionReplayDetails
              replay={replay}
              onRewindPoint={onRewindPoint}
            />
          )}
        </>
      )}
    </div>
  );
}

function GrokSessionReplayDetails({
  replay,
  onRewindPoint
}: {
  replay: GrokSessionReplaySnapshot;
  onRewindPoint: (point: GrokSessionRewindPoint, replay: GrokSessionReplaySnapshot) => void;
}) {
  const visibleQuarantine = replay.quarantine.slice(0, PERFORMANCE_LIMITS.replayDetailRows);
  const visibleChatHistory = replay.chatHistory.slice(0, PERFORMANCE_LIMITS.replayDetailRows);
  const visiblePlanEntries = replay.plan.entries.slice(0, PERFORMANCE_LIMITS.replayDetailRows);
  const visibleRewindPoints = replay.rewindPoints.slice(0, PERFORMANCE_LIMITS.replayDetailRows);

  return (
    <section className="session-replay-details" aria-label="Grok session replay details">
      <div className="panel-title">
        <h4>Replay</h4>
        <span className="badge">{replay.status}</span>
      </div>
      <dl className="metadata-grid">
        <dt>Session</dt>
        <dd>{replay.sessionId}</dd>
        <dt>Workspace</dt>
        <dd>{replay.workspace}</dd>
        <dt>Events</dt>
        <dd>{replay.events.length.toLocaleString()}</dd>
        <dt>Progress</dt>
        <dd>{formatReplayProgress(replay)}</dd>
        <dt>Plan source</dt>
        <dd>{replay.plan.source}</dd>
      </dl>
      {replay.warnings.length > 0 && (
        <ul className="compact-list" aria-label="Replay warnings">
          {replay.warnings.map((warning) => (
            <li key={warning} className="inline-error">{warning}</li>
          ))}
        </ul>
      )}
      {replay.quarantine.length > 0 && (
        <ol className="compact-list" aria-label="Replay quarantined entries">
          {visibleQuarantine.map((entry, index) => (
            <li key={`${entry.file}:${entry.line ?? "file"}:${index}`}>
              {entry.file}{entry.line === null ? "" : ` line ${entry.line}`}: {entry.reason}
            </li>
          ))}
        </ol>
      )}
      {replay.quarantine.length > visibleQuarantine.length && (
        <p className="muted">Showing {visibleQuarantine.length} of {replay.quarantine.length} quarantined replay entries.</p>
      )}
      {replay.chatHistory.length > 0 && (
        <ol className="compact-list" aria-label="Replay chat history">
          {visibleChatHistory.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.role}</strong>
              <small>{entry.syntheticReason ?? `line ${entry.line}`}</small>
              <p>{entry.text || "No visible text."}</p>
            </li>
          ))}
        </ol>
      )}
      {replay.chatHistory.length > visibleChatHistory.length && (
        <p className="muted">Showing {visibleChatHistory.length} of {replay.chatHistory.length} replay chat entries.</p>
      )}
      {replay.plan.entries.length > 0 && (
        <ol className="compact-list" aria-label="Replay plan state">
          {visiblePlanEntries.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.status ?? "unknown"}</strong> {entry.text}
            </li>
          ))}
        </ol>
      )}
      {replay.plan.entries.length > visiblePlanEntries.length && (
        <p className="muted">Showing {visiblePlanEntries.length} of {replay.plan.entries.length} replay plan entries.</p>
      )}
      {replay.rewindPoints.length > 0 && (
        <ol className="compact-list" aria-label="Replay rewind points">
          {visibleRewindPoints.map((point) => (
            <li key={point.id}>
              <div className="session-row">
                <div>
                  <strong>Prompt {formatNullableNumber(point.promptIndex)}</strong>
                  <small>{point.createdAt ?? "unknown time"}</small>
                  <small>
                    {point.fileSnapshotCount.toLocaleString()} file snapshots /{" "}
                    {point.afterSnapshotCount.toLocaleString()} after snapshots
                  </small>
                  {point.warnings.length > 0 && (
                    <ul className="compact-list" aria-label={`Warnings for rewind point ${point.line}`}>
                      {point.warnings.map((warning) => (
                        <li key={warning} className="inline-error">{warning}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="session-actions">
                  <ConfirmedActionButton
                    label="Rewind"
                    warning="Rewinding a replayed Grok session is destructive and remains blocked until Grok exposes a safe rewind control surface."
                    onConfirm={() => onRewindPoint(point, replay)}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {replay.rewindPoints.length > visibleRewindPoints.length && (
        <p className="muted">Showing {visibleRewindPoints.length} of {replay.rewindPoints.length} replay rewind points.</p>
      )}
    </section>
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

function formatReplayProgress(replay: GrokSessionReplaySnapshot): string {
  const suffix = replay.progress.truncated ? " truncated" : " complete";
  return `${replay.progress.entriesRead.toLocaleString()} entries / ${formatBytes(replay.progress.bytesRead)} of ${formatBytes(replay.progress.totalBytes)}${suffix}`;
}
