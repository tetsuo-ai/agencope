import type { AgentScopeState } from "../lib/events";

export function SessionsPanel({ state }: { state: AgentScopeState }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Workspaces</h2>
        <span className="badge">explicit</span>
      </div>
      <dl className="meta-list">
        <dt>Workspace</dt>
        <dd>{state.session.workspace}</dd>
        <dt>Recent sessions</dt>
        <dd>Local history disabled unless `.agentscope/` state is enabled.</dd>
        <dt>Worktrees</dt>
        <dd>Available only through explicit user action. Never automatic.</dd>
      </dl>
    </section>
  );
}
