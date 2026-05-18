import { RefreshCcw, Trash2 } from "lucide-react";
import type { LocalStateApiSnapshot } from "../lib/localState";

interface LocalStateManagerProps {
  localState: LocalStateApiSnapshot | null;
  loading: boolean;
  error: string;
  visibleRecentSessionCount: number;
  onRefresh: () => void;
  onDelete: () => void;
}

export function LocalStateManager({
  localState,
  loading,
  error,
  visibleRecentSessionCount,
  onRefresh,
  onDelete
}: LocalStateManagerProps) {
  const localStateLabel = localState
    ? localState.enabled ? "enabled" : "disabled"
    : "unknown";

  return (
    <div className="local-state-manager">
      <div className="timeline-head">
        <strong>Local state</strong>
        <span className="badge">{loading ? "loading" : localStateLabel}</span>
      </div>
      <dl className="meta-list">
        <dt>Status</dt>
        <dd>{localStateSummary(localState)}</dd>
        <dt>Replay events</dt>
        <dd>{localState ? localState.state.replayEvents.length : "unknown"}</dd>
        <dt>Updated</dt>
        <dd>{localState?.state.updatedAt ?? "not loaded"}</dd>
        <dt>Recent sessions</dt>
        <dd>{recentSessionSummary(localState, visibleRecentSessionCount)}</dd>
      </dl>
      {localState?.warnings.map((warning) => (
        <p className="inline-error" role="alert" key={warning}>{warning}</p>
      ))}
      {error ? <p className="inline-error" role="alert">{error}</p> : null}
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
    </div>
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
