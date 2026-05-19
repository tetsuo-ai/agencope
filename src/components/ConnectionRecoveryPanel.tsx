import { RefreshCcw, Wifi } from "lucide-react";
import type { AgentScopeState } from "../lib/events";
import type { AgentScopeDiagnosticsSnapshot } from "../lib/observability";

interface ConnectionRecoveryPanelProps {
  state: AgentScopeState;
  diagnostics: AgentScopeDiagnosticsSnapshot | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
}

export function ConnectionRecoveryPanel({
  state,
  diagnostics,
  loading,
  error,
  onRefresh
}: ConnectionRecoveryPanelProps) {
  const lastError = state.errors.at(-1) ?? "none";
  return (
    <section className="panel">
      <div className="panel-title">
        <Wifi size={16} aria-hidden="true" data-icon-role="connection" />
        <h2>Connection recovery</h2>
        <span className={`badge ${state.connection === "connected" ? "good" : state.connection === "error" ? "warn" : ""}`}>
          {state.connection}
        </span>
        <button type="button" onClick={onRefresh} disabled={loading}>
          <RefreshCcw size={15} />
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="empty-state">Loading connection diagnostics...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : (
        <dl className="meta-list">
          <dt>Prompt</dt>
          <dd>{state.promptStatus}</dd>
          <dt>Prompt queue</dt>
          <dd>
            {state.promptQueuePolicy?.mode ?? "reject-while-running"} /
            {state.promptQueuePolicy?.reconnect ?? "restore-active-state"}
          </dd>
          <dt>Session</dt>
          <dd>{state.session.sessionId ?? "none"}</dd>
          <dt>Reconnect attempts</dt>
          <dd>{diagnostics?.process.reconnectAttempts ?? 0}</dd>
          <dt>Active clients</dt>
          <dd>{diagnostics?.websocket.activeClients ?? "unknown"}</dd>
          <dt>Dropped sends</dt>
          <dd>{diagnostics?.websocket.droppedMessages ?? "unknown"}</dd>
          <dt>Rejected messages</dt>
          <dd>{diagnostics?.websocket.rejectedMessages ?? "unknown"}</dd>
          <dt>Last error</dt>
          <dd>{lastError}</dd>
        </dl>
      )}
    </section>
  );
}
