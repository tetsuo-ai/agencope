import { Ban, Check, Lock, Shield } from "lucide-react";
import type { PermissionRequestedEvent } from "../lib/events";
import {
  classifyPermissionOperation,
  oneTimePermissionScopeSupport
} from "../lib/permissionModel";
import { redactSecretText } from "../lib/redaction";
import { RiskLabel } from "./RiskLabel";

export interface PermissionRuleSummary {
  allow: string[];
  deny: string[];
  source: string;
}

export interface PermissionPanelProps {
  permissions: PermissionRequestedEvent[];
  debugRaw: boolean;
  rules?: PermissionRuleSummary;
  onDecision: (requestId: string | number, decision: "approved" | "denied") => void;
}

export function PermissionPanel({ permissions, debugRaw, rules, onDecision }: PermissionPanelProps) {
  return (
    <section className="panel">
      <div className="panel-title">
        <Shield size={16} aria-hidden="true" data-icon-role="permissions" />
        <h2>Permissions</h2>
        <span className="badge">{permissions.length}</span>
      </div>
      <PermissionRules rules={rules} />
      <PermissionPolicyEditor />
      {permissions.length === 0 ? (
        <p className="empty-state">Permission requests appear here and fail closed by default.</p>
      ) : (
        <ul className="stack-list">
          {permissions.map((permission) => {
            const canDecide =
              permission.status === "pending" &&
              permission.requestId !== null;
            const operation = permission.operation ?? classifyPermissionOperation(permission.method);
            const scopeSupport = permission.scopeSupport ?? oneTimePermissionScopeSupport();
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
                  <dt>Operation</dt>
                  <dd>{operation}</dd>
                  <dt>Approval scopes</dt>
                  <dd>
                    <ul className="compact-list">
                      {scopeSupport.map((scope) => (
                        <li key={scope.scope}>
                          {scope.scope}: {scope.supported ? "supported" : "blocked"}
                          {scope.reason ? ` (${scope.reason})` : ""}
                        </li>
                      ))}
                    </ul>
                  </dd>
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

function PermissionRules({ rules }: { rules?: PermissionRuleSummary }) {
  const allow = (rules?.allow ?? []).map(redactSecretText);
  const deny = (rules?.deny ?? []).map(redactSecretText);
  return (
    <div className="permission-rules" aria-label="Configured permission rules">
      <p className="muted">Deny rules take precedence over allow rules.</p>
      <div>
        <strong>Allow rules</strong>
        {allow.length > 0 ? (
          <ul>{allow.map((rule) => <li key={`allow-${rule}`}>{rule}</li>)}</ul>
        ) : (
          <p className="muted">No --allow rules reported.</p>
        )}
      </div>
      <div>
        <strong>Deny rules</strong>
        {deny.length > 0 ? (
          <ul>{deny.map((rule) => <li key={`deny-${rule}`}>{rule}</li>)}</ul>
        ) : (
          <p className="muted">No --deny rules reported.</p>
        )}
      </div>
      <p className="muted">Source: {rules?.source ?? "CLI flags not reported"}</p>
    </div>
  );
}

function PermissionPolicyEditor() {
  return (
    <div className="permission-policy-editor" aria-label="Permission policy editor">
      <strong>Policy editor</strong>
      <p className="inline-error" role="status">
        Policy editing is blocked until Grok exposes a safe permission policy mutation contract.
      </p>
      <label>
        Rule
        <input type="text" disabled value="" placeholder="Read(**)" readOnly />
      </label>
      <div className="button-row">
        <button type="button" disabled><Lock size={15} />Add allow rule</button>
        <button type="button" disabled><Lock size={15} />Add deny rule</button>
        <button type="button" disabled><Lock size={15} />Session scope</button>
        <button type="button" disabled><Lock size={15} />Workspace scope</button>
        <button type="button" disabled><Lock size={15} />Time-bounded scope</button>
      </div>
    </div>
  );
}
