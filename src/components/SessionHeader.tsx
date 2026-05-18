import { Check, Clipboard, Database, LoaderCircle, Shield, WifiOff } from "lucide-react";
import type { AgentScopeState } from "../lib/events";

interface SessionHeaderProps {
  state: AgentScopeState;
  copied: boolean;
  onCopySession: () => void;
}

export function SessionHeader({ state, copied, onCopySession }: SessionHeaderProps) {
  const connected = state.connection === "connected";

  return (
    <div className="session-header">
      <div>
        <p className="eyebrow">AgentScope</p>
        <h1>Grok Build ACP cockpit</h1>
      </div>
      <div className="header-meta">
        <span className={`badge ${connected ? "good" : "warn"}`}>
          {connected ? <Check size={14} /> : <WifiOff size={14} />}
          {state.connection}
        </span>
        <span className="badge">
          {state.promptStatus === "running" && <LoaderCircle size={14} className="spin" />}
          prompt {state.promptStatus}
        </span>
        <span className="badge">
          <Shield size={14} />
          {state.localOnly ? "local" : "non-local"}
        </span>
        <span className="badge">
          <Database size={14} />
          memory observed
        </span>
        <span className={`badge ${state.debugRaw ? "warn" : ""}`}>
          raw {state.debugRaw ? "on" : "off"}
        </span>
        <span className="badge">
          AgentScope v{state.release.version}
        </span>
        <span className="badge">
          build {state.release.buildMode}
        </span>
        <span className="badge">
          ACP {state.release.acpProtocolVersion ?? "unknown"}
        </span>
        <span className="badge">
          Grok {state.release.grokVersion ?? "unknown"}
        </span>
        <span className={`badge ${state.yoloWarning ? "warn" : "good"}`}>
          {state.yoloWarning ? "yolo" : "guarded"}
        </span>
        <span className="badge">
          model {state.session.model ?? "default"}
        </span>
        <span className="badge">
          {state.session.sessionId ?? "new session"}
        </span>
        <span className="workspace-path" title={state.session.workspace}>
          {state.session.workspace}
        </span>
        <button
          className="icon-button"
          type="button"
          onClick={onCopySession}
          disabled={!state.session.sessionId}
          aria-label="Copy session ID"
          title="Copy session ID"
        >
          {copied ? <Check size={16} /> : <Clipboard size={16} />}
        </button>
      </div>
    </div>
  );
}
