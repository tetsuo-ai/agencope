import type { AgentScopeState } from "../lib/events";
import type {
  GrokSessionReplaySnapshot,
  GrokSessionRewindPoint,
  GrokSessionSummary,
  GrokSessionsApiSnapshot
} from "../lib/grokSessions";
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
  grokSessionReplay?: GrokSessionReplaySnapshot | null;
  loading: boolean;
  error: string;
  grokSessionsLoading?: boolean;
  grokSessionReplayLoadingKey?: string | null;
  grokSessionsError?: string;
  grokSessionReplayError?: string;
  onRefresh: () => void;
  onRefreshGrokSessions?: () => void;
  onReplayGrokSession?: (session: GrokSessionSummary) => void;
  onGrokRewindPoint?: (point: GrokSessionRewindPoint, replay: GrokSessionReplaySnapshot) => void;
  onClearHistory: () => void;
  onDelete: () => void;
  onLoadSession: (sessionId: string) => void;
  onUnsupportedSessionAction?: (action: SessionUnsupportedAction, session: LocalStateSessionRecord) => void;
}

export function SessionsPanel({
  state,
  localState,
  grokSessions = null,
  grokSessionReplay = null,
  loading,
  error,
  grokSessionsLoading = false,
  grokSessionReplayLoadingKey = null,
  grokSessionsError = "",
  grokSessionReplayError = "",
  onRefresh,
  onRefreshGrokSessions = onRefresh,
  onReplayGrokSession = () => undefined,
  onGrokRewindPoint = () => undefined,
  onClearHistory,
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
        replay={grokSessionReplay}
        loading={grokSessionsLoading}
        replayLoadingKey={grokSessionReplayLoadingKey}
        error={grokSessionsError}
        replayError={grokSessionReplayError}
        disabled={state.connection !== "connected"}
        onRefresh={onRefreshGrokSessions}
        onLoadSession={onLoadSession}
        onReplaySession={onReplayGrokSession}
        onRewindPoint={onGrokRewindPoint}
      />
      <LocalStateManager
        localState={localState}
        loading={loading}
        error={error}
        visibleRecentSessionCount={recentSessions.length}
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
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
