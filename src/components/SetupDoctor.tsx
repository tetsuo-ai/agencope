import { AlertTriangle, CheckCircle2, Info, RefreshCw, Stethoscope } from "lucide-react";
import type { DoctorCheck, DoctorReport } from "../lib/setupDoctor";

interface SetupDoctorProps {
  report: DoctorReport | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
}

export function SetupDoctor({ report, loading, error, onRefresh }: SetupDoctorProps) {
  const blocked = report?.checks.filter((check) => !check.ok) ?? [];
  const label = report === null ? "pending" : report.ok ? "ready" : "needs attention";

  return (
    <section className={`panel setup-doctor ${report?.ok === false ? "danger" : ""}`}>
      <div className="panel-title">
        <div className="title-with-icon">
          <Stethoscope size={16} />
          <h2>Setup Doctor</h2>
        </div>
        <div className="button-row">
          <span className={`badge ${report?.ok ? "good" : "warn"}`}>{label}</span>
          <button
            className="icon-button"
            type="button"
            aria-label="refresh setup doctor"
            title="Refresh setup doctor"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw className={loading ? "spin" : ""} size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {loading ? <p className="muted">Checking local setup...</p> : null}
      {error ? <p className="inline-error" role="alert">{error}</p> : null}

      {report ? (
        <>
          <dl className="meta-list">
            <dt>Generated</dt>
            <dd>{new Date(report.generatedAt).toLocaleString()}</dd>
            <dt>Open items</dt>
            <dd>{blocked.length}</dd>
          </dl>
          <ul className="stack-list doctor-checks">
            {report.checks.map((check) => (
              <DoctorCheckItem key={check.id} check={check} />
            ))}
          </ul>
        </>
      ) : (
        <p className="muted">Run the doctor to verify Grok, local safety, workspace, and validation prerequisites.</p>
      )}
    </section>
  );
}

function DoctorCheckItem({ check }: { check: DoctorCheck }) {
  const Icon = check.ok ? CheckCircle2 : check.severity === "warning" ? Info : AlertTriangle;
  const badgeClass = check.ok ? "good" : check.severity === "warning" ? "warn" : "";

  return (
    <li>
      <div className="timeline-head">
        <div className="title-with-icon">
          <Icon size={15} aria-hidden="true" />
          <strong>{check.id}</strong>
        </div>
        <span className={`badge ${badgeClass}`}>{check.ok ? "ok" : check.severity}</span>
      </div>
      <p>{check.message}</p>
      {check.remediation ? (
        <div className="remediation">
          <p>{check.remediation.label}</p>
          {check.remediation.command ? (
            <input
              aria-label={`${check.id} remediation command`}
              readOnly
              value={check.remediation.command}
              onFocus={(event) => event.currentTarget.select()}
            />
          ) : null}
          {check.remediation.docs ? (
            <code>{check.remediation.docs}</code>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
