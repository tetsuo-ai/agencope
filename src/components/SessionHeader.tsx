import { Check, Clipboard, LoaderCircle, WifiOff } from "lucide-react";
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
