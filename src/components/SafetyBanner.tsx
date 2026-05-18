import { ShieldAlert } from "lucide-react";
import type { AgentScopeState } from "../lib/events";

export function SafetyBanner({ state }: { state: AgentScopeState }) {
  return (
    <section className={`panel safety ${state.yoloWarning ? "danger" : ""}`}>
      <div className="panel-title">
        <ShieldAlert size={16} aria-hidden="true" data-icon-role="sandbox" />
        <h2>Safety</h2>
      </div>
      <ul className="compact-list">
        <li>{state.localOnly ? "Local-only bind active" : "Non-local bind detected"}</li>
        <li>Raw ACP payloads {state.debugRaw ? "enabled" : "disabled"}</li>
        <li>{state.yoloWarning ? "`--yolo` configured" : "`--yolo` not enabled by default"}</li>
      </ul>
    </section>
  );
}
