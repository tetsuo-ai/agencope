import { RefreshCcw, Shield } from "lucide-react";
import type { ConfigOverviewSnapshot } from "../../server/configOverview";
import type { DoctorReport } from "../lib/setupDoctor";

interface SandboxPanelProps {
  config: ConfigOverviewSnapshot | null;
  doctor: DoctorReport | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
}

export function SandboxPanel({
  config,
  doctor,
  loading = false,
  error = "",
  onRefresh
}: SandboxPanelProps) {
  const profile = config?.effectiveSettings.find((setting) => setting.id === "tools.sandbox");
  const sandboxFeature = config?.projectFeatures.find((feature) => feature.id === "sandbox");
  const platform = doctor?.checks.find((check) => check.id === "platform");
  const availability = doctor?.checks.find((check) => check.id === "sandbox-availability");
  const badge = profile?.value && profile.value !== "off" ? "configured" : "off";
  const details = sandboxFeature?.details ?? [];
  const profileDetails = details.filter((detail) => detail.startsWith("profile "));
  const networkDetails = details.filter((detail) => detail.startsWith("network "));
  const sensitivePathDetails = details.filter((detail) => detail.startsWith("sensitive path "));
  const fieldDetails = details.filter((detail) => detail.startsWith("field "));
  const eventLogDetail = details.find((detail) => detail.startsWith("event log"));
  const baseDetails = details.filter((detail) =>
    !detail.startsWith("profile ") &&
    !detail.startsWith("network ") &&
    !detail.startsWith("sensitive path ") &&
    !detail.startsWith("field ") &&
    !detail.startsWith("event log")
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <Shield size={16} aria-hidden="true" data-icon-role="sandbox" />
        <h2>Sandbox</h2>
        <span className={`badge ${badge === "configured" ? "good" : "warn"}`}>{badge}</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      {loading ? (
        <p className="empty-state">Loading sandbox metadata...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : !config && !doctor ? (
        <p className="empty-state">Sandbox metadata has not loaded yet.</p>
      ) : (
        <dl className="meta-list">
          <dt>Profile</dt>
          <dd>{formatValue(profile?.value)} ({profile?.source ?? "unknown source"})</dd>
          <dt>Config file</dt>
          <dd>{sandboxFeature ? `${sandboxFeature.exists ? "present" : "missing"} / ${sandboxFeature.path}` : "unknown"}</dd>
          <dt>Config details</dt>
          <dd>{baseDetails.join(", ") || "none reported"}</dd>
          <dt>Custom profiles</dt>
          <dd><DetailList items={profileDetails} empty="No custom profiles reported." /></dd>
          <dt>Profile fields</dt>
          <dd><DetailList items={fieldDetails} empty="No profile fields reported." /></dd>
          <dt>Network restrictions</dt>
          <dd><DetailList items={networkDetails} empty="No network restrictions reported." /></dd>
          <dt>Sensitive paths</dt>
          <dd><DetailList items={sensitivePathDetails} empty="No sensitive path rules reported." /></dd>
          <dt>Platform</dt>
          <dd>{platform ? `${platform.ok ? "ok" : platform.severity} / ${platform.message}` : "unknown"}</dd>
          <dt>Availability</dt>
          <dd>{availability ? `${availability.ok ? "ok" : availability.severity} / ${availability.message}` : "unknown"}</dd>
          <dt>Event log</dt>
          <dd>{eventLogDetail ?? sandboxEventStatus(availability?.message)}</dd>
        </dl>
      )}
    </section>
  );
}

function DetailList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) {
    return <span>{empty}</span>;
  }
  return (
    <ul className="stack-list compact-list">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

function formatValue(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "unknown";
  }
  return String(value);
}

function sandboxEventStatus(message: string | undefined): string {
  if (!message) {
    return "unknown";
  }
  if (message.includes("events file is present")) {
    return "sandbox-events.jsonl present";
  }
  if (message.includes("events file is not present")) {
    return "sandbox-events.jsonl not present";
  }
  return "not reported";
}
