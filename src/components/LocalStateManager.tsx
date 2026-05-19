import { History, RefreshCcw, Trash2 } from "lucide-react";
import type { LocalStateApiSnapshot } from "../lib/localState";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

interface LocalStateManagerProps {
  localState: LocalStateApiSnapshot | null;
  loading: boolean;
  error: string;
  visibleRecentSessionCount: number;
  onRefresh: () => void;
  onClearHistory: () => void;
  onDelete: () => void;
}

export function LocalStateManager({
  localState,
  loading,
  error,
  visibleRecentSessionCount,
  onRefresh,
  onClearHistory,
  onDelete
}: LocalStateManagerProps) {
  const localStateLabel = localState
    ? localState.enabled ? "enabled" : "disabled"
    : "unknown";
  const disabled = loading || !localState?.enabled;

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
        <dt>Scope</dt>
        <dd>{privacySummary(localState)}</dd>
        <dt>Session index</dt>
        <dd>{sessionIndexSummary(localState)}</dd>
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
        <ConfirmedActionButton
          label="Clear history"
          confirmLabel="Confirm clear history"
          warning="Clears recent sessions and replay events for this workspace."
          disabled={disabled}
          icon={<History size={15} />}
          onConfirm={onClearHistory}
        />
        <ConfirmedActionButton
          label="Delete state"
          confirmLabel="Confirm delete state"
          warning="Deletes this workspace .agentscope state directory."
          disabled={disabled}
          icon={<Trash2 size={15} />}
          onConfirm={onDelete}
        />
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

function privacySummary(localState: LocalStateApiSnapshot | null): string {
  if (!localState) {
    return "Not loaded yet.";
  }
  if (!localState.enabled) {
    return "Disabled; no workspace-local AgentScope state is being written.";
  }
  return `Workspace scoped in ${localState.state.privacy.stateDirectory}; raw ACP payloads ${localState.state.privacy.rawPayloads}.`;
}

function sessionIndexSummary(localState: LocalStateApiSnapshot | null): string {
  if (!localState) {
    return "Index not loaded.";
  }
  if (!localState.enabled) {
    return "Index disabled with local state.";
  }
  if (localState.state.sessionIndex.totalSessions === 0) {
    return "No sessions indexed.";
  }
  const workspaceCount = localState.state.sessionIndex.workspaces.length;
  const workspaceLabel = workspaceCount === 1 ? "workspace" : "workspaces";
  return `${localState.state.sessionIndex.totalSessions} sessions indexed across ${workspaceCount} ${workspaceLabel}.`;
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
