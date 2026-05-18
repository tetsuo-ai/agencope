import { Ban, Check, Shield } from "lucide-react";
import type { PermissionRequestedEvent } from "../lib/events";
import { RiskLabel } from "./RiskLabel";

interface PermissionPanelProps {
  permissions: PermissionRequestedEvent[];
  debugRaw: boolean;
  onDecision: (requestId: string | number, decision: "approved" | "denied") => void;
}

export function PermissionPanel({ permissions, debugRaw, onDecision }: PermissionPanelProps) {
  return (
    <section className="panel">
      <div className="panel-title">
        <Shield size={16} aria-hidden="true" data-icon-role="permissions" />
        <h2>Permissions</h2>
        <span className="badge">{permissions.length}</span>
      </div>
      {permissions.length === 0 ? (
        <p className="empty-state">Permission requests appear here and fail closed by default.</p>
      ) : (
        <ul className="stack-list">
          {permissions.map((permission) => {
            const canDecide =
              permission.status === "pending" &&
              permission.requestId !== null;
            return (
              <li key={permission.id}>
                <div className="timeline-head">
                  <strong>{permission.method}</strong>
                  <span className="badge">{permission.status}</span>
                  <RiskLabel risk={permission.risk} />
                </div>
                <p>{permission.summary}</p>
                {permission.reason && <p className="inline-error">{permission.reason}</p>}
                <dl className="meta-list">
                  <dt>Workspace</dt>
                  <dd>{permission.workspace}</dd>
                  <dt>Request ID</dt>
                  <dd>{permission.requestId ?? "none"}</dd>
                </dl>
                <div className="button-row">
                  <button
                    type="button"
                    disabled={!canDecide}
                    onClick={() => onDecision(permission.requestId as string | number, "approved")}
                  >
                    <Check size={15} />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecision(permission.requestId as string | number, "denied")}
                    disabled={!canDecide}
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
