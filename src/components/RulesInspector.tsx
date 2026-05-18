import { FileText, RefreshCcw } from "lucide-react";
import type { ProjectRuleMetadata } from "../../server/configOverview";

interface RulesInspectorProps {
  rules: ProjectRuleMetadata[];
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
}

export function RulesInspector({
  rules,
  loading = false,
  error = "",
  onRefresh
}: RulesInspectorProps) {
  return (
    <section className="panel">
      <div className="panel-title">
        <FileText size={16} aria-hidden="true" data-icon-role="rules" />
        <h2>Rules inspector</h2>
        <span className="badge">{rules.length}</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      {loading ? (
        <p className="empty-state">Loading rule metadata...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : rules.length === 0 ? (
        <p className="empty-state">No project rule metadata has been discovered.</p>
      ) : (
        <ul className="stack-list" aria-label="Project rule metadata">
          {rules.map((rule) => (
            <li key={rule.id}>
              <div className="timeline-head">
                <strong>{rule.filename}</strong>
                <span className="badge">{rule.scope}</span>
              </div>
              <p>{rule.path}</p>
              <p className="muted">
                precedence {rule.precedence} / {formatTokens(rule.tokenEstimate)} / {formatBytes(rule.bytes)}
              </p>
              <div className="timeline-tags">
                <span>{rule.exists ? "present" : "missing"}</span>
                {rule.ignored && <span>ignored</span>}
                {rule.truncated && <span>truncated at {rule.maxChars} chars</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatTokens(value: number | null): string {
  return value === null ? "unknown tokens" : `${value} tokens`;
}

function formatBytes(value: number | null): string {
  return value === null ? "unknown bytes" : `${value} bytes`;
}
