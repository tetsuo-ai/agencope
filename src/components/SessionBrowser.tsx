import type { LocalStateSessionRecord } from "../lib/localState";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

export type SessionUnsupportedAction = "share" | "rename" | "rewind";

interface SessionBrowserProps {
  sessions: LocalStateSessionRecord[];
  disabled: boolean;
  onLoadSession: (sessionId: string) => void;
  onUnsupportedAction?: (action: SessionUnsupportedAction, session: LocalStateSessionRecord) => void;
}

export function SessionBrowser({
  sessions,
  disabled,
  onLoadSession,
  onUnsupportedAction
}: SessionBrowserProps) {
  if (sessions.length === 0) {
    return <p className="empty-state">No recent session rows are available.</p>;
  }

  return (
    <ol className="compact-list session-list" aria-label="Recent persisted sessions">
      {sessions.map((session) => (
        <li key={`${session.sessionId}:${session.workspace}`}>
          <div className="session-row">
            <div>
              <strong>{session.sessionId}</strong>
              <small>{session.model ? `${session.model} - ` : ""}{session.updatedAt}</small>
              <small title={session.workspace}>{session.workspace}</small>
            </div>
            <div className="session-actions">
              <button
                type="button"
                disabled={disabled}
                aria-label={`Load session ${session.sessionId}`}
                onClick={() => onLoadSession(session.sessionId)}
              >
                Load
              </button>
              {onUnsupportedAction && (
                <>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onUnsupportedAction("share", session)}
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onUnsupportedAction("rename", session)}
                  >
                    Rename
                  </button>
                  <ConfirmedActionButton
                    label="Rewind"
                    disabled={disabled}
                    warning="Rewinding a session can discard newer conversation state and cannot be undone by AgentScope."
                    onConfirm={() => onUnsupportedAction("rewind", session)}
                  />
                </>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
