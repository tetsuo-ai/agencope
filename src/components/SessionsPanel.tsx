import type { AgentScopeState } from "../lib/events";
import type { GrokSessionsApiSnapshot } from "../lib/grokSessions";
import {
  LOCAL_STATE_SESSION_RENDER_LIMIT,
  type LocalStateApiSnapshot,
  type LocalStateSessionRecord
} from "../lib/localState";
import { GrokSessionBrowser } from "./GrokSessionBrowser";
import { LocalStateManager } from "./LocalStateManager";
import { SessionBrowser, type SessionUnsupportedAction } from "./SessionBrowser";

interface SessionsPanelProps {
  state: AgentScopeState;
  localState: LocalStateApiSnapshot | null;
  grokSessions?: GrokSessionsApiSnapshot | null;
  loading: boolean;
  error: string;
  grokSessionsLoading?: boolean;
  grokSessionsError?: string;
  onRefresh: () => void;
  onRefreshGrokSessions?: () => void;
  onDelete: () => void;
  onLoadSession: (sessionId: string) => void;
  onUnsupportedSessionAction?: (action: SessionUnsupportedAction, session: LocalStateSessionRecord) => void;
}

export function SessionsPanel({
  state,
  localState,
  grokSessions = null,
  loading,
  error,
  grokSessionsLoading = false,
  grokSessionsError = "",
  onRefresh,
  onRefreshGrokSessions = onRefresh,
  onDelete,
  onLoadSession,
  onUnsupportedSessionAction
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
      <GrokSessionBrowser
        snapshot={grokSessions}
        loading={grokSessionsLoading}
        error={grokSessionsError}
        disabled={state.connection !== "connected"}
        onRefresh={onRefreshGrokSessions}
        onLoadSession={onLoadSession}
      />
      <LocalStateManager
        localState={localState}
        loading={loading}
        error={error}
        visibleRecentSessionCount={recentSessions.length}
        onRefresh={onRefresh}
        onDelete={onDelete}
      />
      {recentSessions.length > 0 && (
        <SessionBrowser
          sessions={recentSessions}
          disabled={state.connection !== "connected"}
          onLoadSession={onLoadSession}
          onUnsupportedAction={onUnsupportedSessionAction}
        />
      )}
    </section>
  );
}
