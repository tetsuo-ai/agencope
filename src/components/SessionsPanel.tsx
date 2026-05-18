import type { AgentScopeState } from "../lib/events";
import {
  LOCAL_STATE_SESSION_RENDER_LIMIT,
  type LocalStateApiSnapshot,
  type LocalStateSessionRecord
} from "../lib/localState";
import { LocalStateManager } from "./LocalStateManager";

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

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Workspaces</h2>
        <span className="badge">{state.session.sessionId ? "session" : "workspace"}</span>
      </div>
      <dl className="meta-list">
        <dt>Workspace</dt>
        <dd>{state.session.workspace}</dd>
        <dt>Current session</dt>
        <dd>{state.session.sessionId ?? "not ready"}</dd>
        <dt>Worktrees</dt>
        <dd>Available only through explicit user action. Never automatic.</dd>
      </dl>
      <LocalStateManager
        localState={localState}
        loading={loading}
        error={error}
        visibleRecentSessionCount={recentSessions.length}
        onRefresh={onRefresh}
        onDelete={onDelete}
      />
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
