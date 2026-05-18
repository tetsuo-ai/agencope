import { Ban, Check } from "lucide-react";
import type { PermissionRequestedEvent } from "../lib/events";

interface PermissionPanelProps {
  permissions: PermissionRequestedEvent[];
  debugRaw: boolean;
  onDecision: (requestId: string | number, decision: "approved" | "denied") => void;
}

export function PermissionPanel({ permissions, debugRaw, onDecision }: PermissionPanelProps) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Permissions</h2>
        <span className="badge">{permissions.length}</span>
      </div>
      {permissions.length === 0 ? (
        <p className="empty-state">Permission requests appear here and fail closed by default.</p>
      ) : (
        <ul className="stack-list">
          {permissions.map((permission) => {
            const canAct =
              permission.status === "pending" &&
              permission.requestId !== null &&
              permission.risk !== "unknown";
            return (
              <li key={permission.id}>
                <div className="timeline-head">
                  <strong>{permission.method}</strong>
                  <span className={`risk ${permission.risk}`}>{permission.status}</span>
                </div>
                <p>{permission.summary}</p>
                <div className="button-row">
                  <button
                    type="button"
                    disabled={!canAct}
                    onClick={() => onDecision(permission.requestId as string | number, "approved")}
                  >
                    <Check size={15} />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      permission.requestId !== null &&
                      onDecision(permission.requestId, "denied")
                    }
                    disabled={permission.requestId === null}
                  >
                    <Ban size={15} />
                    Deny
                  </button>
                </div>
                {debugRaw && permission.raw !== undefined && (
                  <pre>{JSON.stringify(permission.raw, null, 2)}</pre>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
