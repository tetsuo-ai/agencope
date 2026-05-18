import { RefreshCcw, Terminal } from "lucide-react";
import type { TerminalSupportMetadata } from "../../server/configOverview";

interface TerminalDiagnosticsPanelProps {
  diagnostics: TerminalSupportMetadata[];
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
}

export function TerminalDiagnosticsPanel({
  diagnostics,
  loading = false,
  error = "",
  onRefresh
}: TerminalDiagnosticsPanelProps) {
  const summary = summarizeDiagnostics(diagnostics);
  return (
    <section className="panel">
      <div className="panel-title">
        <Terminal size={16} aria-hidden="true" data-icon-role="terminal" />
        <h2>Terminal diagnostics</h2>
        <span className="badge">{diagnostics.length}</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      <div className="timeline-tags" aria-label="Terminal support summary">
        <span>{summary.supported} supported</span>
        <span>{summary.unknown} unknown</span>
        <span>{summary.unavailable} unavailable</span>
      </div>
      {loading ? (
        <p className="empty-state">Loading terminal diagnostics...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : diagnostics.length === 0 ? (
        <p className="empty-state">No terminal diagnostics have been reported.</p>
      ) : (
        <ul className="stack-list" aria-label="Terminal diagnostics">
          {diagnostics.map((item) => (
            <li key={item.id}>
              <div className="timeline-head">
                <strong>{item.label}</strong>
                <span className={`badge ${badgeClass(item.status)}`}>{item.status}</span>
              </div>
              <p className="muted">Source: {item.source}</p>
              {item.details.length > 0 && (
                <ul className="compact-list">
                  {item.details.map((detail) => (
                    <li key={`${item.id}-${detail}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function summarizeDiagnostics(diagnostics: TerminalSupportMetadata[]) {
  return diagnostics.reduce(
    (summary, item) => ({
      ...summary,
      [item.status]: summary[item.status] + 1
    }),
    { supported: 0, unknown: 0, unavailable: 0 }
  );
}

function badgeClass(status: TerminalSupportMetadata["status"]): string {
  if (status === "supported") {
    return "good";
  }
  if (status === "unknown") {
    return "warn";
  }
  return "";
}
