import { RotateCw, Shield } from "lucide-react";
import type { ReactNode } from "react";
import type { AgenCopeState } from "../lib/events";

interface PromptDockProps {
  state: AgenCopeState;
  children: ReactNode;
}

export function PromptDock({ state, children }: PromptDockProps) {
  return (
    <section className="prompt-dock cp-dock" aria-label="Prompt dock">
      <div className="prompt-dock-meta">
        <span className="badge good">
          <Shield size={14} strokeWidth={1.8} aria-hidden="true" />
          {state.localOnly ? "local bridge" : "review bind"}
        </span>
        <span className={`badge ${state.debugRaw ? "warn" : ""}`}>
          raw {state.debugRaw ? "on" : "off"}
        </span>
        <span className={`badge ${state.yoloWarning ? "warn" : "good"}`}>
          {state.yoloWarning ? "--yolo configured" : "no yolo"}
        </span>
        <span className="badge">
          <RotateCw size={14} strokeWidth={1.8} aria-hidden="true" data-icon-role="retry" />
          stop/retry ready
        </span>
        <span className="badge">
          queue {state.promptQueuePolicy?.mode ?? "reject-while-running"}
        </span>
      </div>
      {children}
    </section>
  );
}
