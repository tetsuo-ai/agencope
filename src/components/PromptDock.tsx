import { RotateCcw, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import type { AgentScopeState } from "../lib/events";

interface PromptDockProps {
  state: AgentScopeState;
  children: ReactNode;
}

export function PromptDock({ state, children }: PromptDockProps) {
  return (
    <section className="prompt-dock" aria-label="Prompt dock">
      <div className="prompt-dock-meta">
        <span className="badge good">
          <ShieldCheck size={14} />
          {state.localOnly ? "local bridge" : "review bind"}
        </span>
        <span className={`badge ${state.debugRaw ? "warn" : ""}`}>
          raw {state.debugRaw ? "on" : "off"}
        </span>
        <span className={`badge ${state.yoloWarning ? "warn" : "good"}`}>
          {state.yoloWarning ? "--yolo configured" : "no yolo"}
        </span>
        <span className="badge">
          <RotateCcw size={14} />
          stop/retry ready
        </span>
      </div>
      {children}
    </section>
  );
}
