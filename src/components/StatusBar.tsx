import { AlertTriangle } from "lucide-react";
import type { AgentScopeState } from "../lib/events";

export function StatusBar({ state, errors }: { state: AgentScopeState; errors: string[] }) {
  return (
    <div className="status-bar" aria-live="polite" aria-atomic="true">
      <span>Connection: {state.connection}</span>
      <span>Prompt: {state.promptStatus}</span>
      <span>Session: {state.session.sessionId ?? "none"}</span>
      <span>
        <AlertTriangle size={14} aria-hidden="true" data-icon-role="errors" />
        Errors: {errors.length}
      </span>
    </div>
  );
}
