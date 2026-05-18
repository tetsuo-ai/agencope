import { RefreshCcw, Trash2 } from "lucide-react";
import type { AgentScopeState } from "../lib/events";
import {
  LOCAL_STATE_SESSION_RENDER_LIMIT,
  type LocalStateApiSnapshot,
  type LocalStateSessionRecord
} from "../lib/localState";

interface SessionsPanelProps {
  state: AgentScopeState;
  localState: LocalStateApiSnapshot | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onDelete: () => void;
  onLoadSession: (sessionId: string) => void;
}

export function SessionsPanel({
  state,
  localState,
  loading,
  error,
  onRefresh,
  onDelete,
  onLoadSession
}: SessionsPanelProps) {
  const recentSessions = localState?.state.recentSessions.slice(0, LOCAL_STATE_SESSION_RENDER_LIMIT) ?? [];
  const localStateLabel = localState
    ? localState.enabled ? "enabled" : "disabled"
    : "unknown";

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Workspaces</h2>
        <span className="badge">{loading ? "loading" : localStateLabel}</span>
      </div>
      <dl className="meta-list">
        <dt>Workspace</dt>
        <dd>{state.session.workspace}</dd>
        <dt>Current session</dt>
        <dd>{state.session.sessionId ?? "not ready"}</dd>
        <dt>Local state</dt>
        <dd>{localStateSummary(localState)}</dd>
        <dt>Replay events</dt>
        <dd>{localState ? localState.state.replayEvents.length : "unknown"}</dd>
        <dt>Updated</dt>
        <dd>{localState?.state.updatedAt ?? "not loaded"}</dd>
        <dt>Recent sessions</dt>
        <dd>{recentSessionSummary(localState, recentSessions.length)}</dd>
        <dt>Worktrees</dt>
        <dd>Available only through explicit user action. Never automatic.</dd>
      </dl>
      {localState?.warnings.map((warning) => (
        <p className="inline-error" role="alert" key={warning}>{warning}</p>
      ))}
      {error ? <p className="inline-error" role="alert">{error}</p> : null}
      {recentSessions.length > 0 && (
        <ol className="compact-list session-list" aria-label="Recent persisted sessions">
          {recentSessions.map((session) => (
            <SessionRow
              key={`${session.sessionId}:${session.workspace}`}
              session={session}
              disabled={state.connection !== "connected"}
              onLoadSession={onLoadSession}
            />
          ))}
        </ol>
      )}
      <div className="button-row">
        <button type="button" onClick={onRefresh} disabled={loading}>
          <RefreshCcw size={15} />
          Refresh
        </button>
        <button type="button" onClick={onDelete} disabled={loading || !localState?.enabled}>
          <Trash2 size={15} />
          Delete state
        </button>
      </div>
    </section>
  );
}

function SessionRow({
  session,
  disabled,
  onLoadSession
}: {
  session: LocalStateSessionRecord;
  disabled: boolean;
  onLoadSession: (sessionId: string) => void;
}) {
  return (
    <li>
      <div className="session-row">
        <div>
          <strong>{session.sessionId}</strong>
          <small>{session.model ? `${session.model} - ` : ""}{session.updatedAt}</small>
          <small title={session.workspace}>{session.workspace}</small>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onLoadSession(session.sessionId)}
        >
          Load
        </button>
      </div>
    </li>
  );
}

function localStateSummary(localState: LocalStateApiSnapshot | null): string {
  if (!localState) {
    return "Not loaded yet.";
  }
  if (!localState.enabled) {
    return "Disabled; enable AGENTSCOPE_ENABLE_LOCAL_STATE=1 for persisted replay metadata.";
  }
  return `Enabled with retention ${localState.state.retention.maxRecentSessions} sessions / ${localState.state.retention.maxReplayEvents} events.`;
}

function recentSessionSummary(
  localState: LocalStateApiSnapshot | null,
  visibleSessionCount: number
): string {
  if (!localState) {
    return "Loading local history.";
  }
  if (!localState.enabled) {
    return "Local history disabled unless `.agentscope/` state is enabled.";
  }
  if (localState.state.recentSessions.length === 0) {
    return "No persisted sessions yet.";
  }
  return `${visibleSessionCount} of ${localState.state.recentSessions.length} sessions shown.`;
}
