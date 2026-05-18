import type { AgentScopeState } from "../lib/events";

export function StatusBar({ state, errors }: { state: AgentScopeState; errors: string[] }) {
  return (
    <div className="status-bar">
      <span>Connection: {state.connection}</span>
      <span>Prompt: {state.promptStatus}</span>
      <span>Session: {state.session.sessionId ?? "none"}</span>
      <span>Errors: {errors.length}</span>
    </div>
  );
}
