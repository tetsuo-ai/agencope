import { Activity, RefreshCcw, Trash2 } from "lucide-react";
import type { PerformanceSnapshot } from "../lib/performance";

interface PerformanceDiagnosticsPanelProps {
  snapshot: PerformanceSnapshot;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onResetBrowserState: () => void;
}

export function PerformanceDiagnosticsPanel({
  snapshot,
  loading,
  error,
  onRefresh,
  onResetBrowserState
}: PerformanceDiagnosticsPanelProps) {
  return (
    <section className="panel">
      <div className="panel-title">
        <div className="title-with-icon">
          <Activity size={16} />
          <h2>Performance</h2>
        </div>
        <span className="badge">{loading ? "loading" : snapshot.renderStrategy}</span>
      </div>
      <dl className="meta-list">
        <dt>Events</dt>
        <dd>{snapshot.retainedEvents} retained / {snapshot.eventBacklog} observed</dd>
        <dt>Estimated event memory</dt>
        <dd>{Math.ceil(snapshot.estimatedEventBytes / 1024)} KiB / {snapshot.budgets.memoryMb} MiB budget</dd>
        <dt>Timeline budget</dt>
        <dd>{snapshot.limits.renderedTimelineItems} rendered items / {snapshot.budgets.timelineAppendMs}ms append</dd>
        <dt>Local state</dt>
        <dd>{snapshot.localState.enabled ? "enabled" : "disabled"} / {snapshot.localState.replayEvents} replay events</dd>
        <dt>Browser state</dt>
        <dd>
          {snapshot.browserStorage.recentSessions} sessions / {snapshot.browserStorage.recentWorkspaces} workspaces /{" "}
          {snapshot.browserStorage.promptHistory} prompts / {snapshot.browserStorage.commandHistory} commands /{" "}
          {snapshot.browserStorage.promptDraftChars} draft chars
        </dd>
        <dt>WebSocket</dt>
        <dd>{snapshot.reliability.activeClients} clients / {snapshot.reliability.droppedMessages} dropped sends</dd>
        <dt>Rejected messages</dt>
        <dd>{snapshot.reliability.rejectedMessages}</dd>
        <dt>Reconnect attempts</dt>
        <dd>{snapshot.reliability.reconnectAttempts}</dd>
      </dl>
      {snapshot.warnings.map((warning) => (
        <p className="inline-error" role="alert" key={warning}>{warning}</p>
      ))}
      {error ? <p className="inline-error" role="alert">{error}</p> : null}
      <div className="button-row">
        <button type="button" onClick={onRefresh} disabled={loading}>
          <RefreshCcw size={15} />
          Refresh diagnostics
        </button>
        <button type="button" onClick={onResetBrowserState}>
          <Trash2 size={15} />
          Reset browser state
        </button>
      </div>
    </section>
  );
}
