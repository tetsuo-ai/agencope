import { Copy, FolderOpen, RefreshCcw } from "lucide-react";
import { useState } from "react";
import type { AgentScopeState } from "../lib/events";

interface SessionControlsProps {
  state: AgentScopeState;
  onNewSession: () => void;
  onLoadSession: (sessionId: string) => void;
  onCopySession: () => void;
}

export function SessionControls({
  state,
  onNewSession,
  onLoadSession,
  onCopySession
}: SessionControlsProps) {
  const [sessionId, setSessionId] = useState("");
  const disabled = state.connection !== "connected";

  return (
    <section className="panel">
      <div className="panel-title">
        <FolderOpen size={16} aria-hidden="true" data-icon-role="sessions" />
        <h2>Session</h2>
      </div>
      <dl className="meta-list">
        <dt>Current ID</dt>
        <dd>{state.session.sessionId ?? "not ready"}</dd>
        <dt>Workspace</dt>
        <dd title={state.session.workspace}>{state.session.workspace}</dd>
      </dl>
      <div className="button-row">
        <button type="button" onClick={onNewSession} disabled={disabled}>
          <RefreshCcw size={15} />
          New
        </button>
        <button type="button" onClick={onCopySession} disabled={!state.session.sessionId}>
          <Copy size={15} aria-hidden="true" />
          Copy
        </button>
      </div>
      <label className="field-label" htmlFor="load-session">
        Load session ID
      </label>
      <div className="inline-form">
        <input
          id="load-session"
          value={sessionId}
          onChange={(event) => setSessionId(event.target.value)}
          placeholder="existing-session-id"
        />
        <button
          type="button"
          disabled={disabled}
          aria-label="Load existing session ID"
          onClick={() => onLoadSession(sessionId)}
        >
          Load
        </button>
      </div>
      {state.errors.length > 0 && (
        <p className="inline-error">{state.errors[0]}</p>
      )}
    </section>
  );
}
