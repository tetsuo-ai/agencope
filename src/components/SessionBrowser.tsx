import type { LocalStateSessionRecord } from "../lib/localState";

export type SessionUnsupportedAction = "share" | "rename";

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
                </>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
