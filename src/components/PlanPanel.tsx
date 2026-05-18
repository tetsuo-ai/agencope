import { CheckSquare } from "lucide-react";
import type { PlanEntry } from "../lib/events";

export function PlanPanel({ entries }: { entries: PlanEntry[] }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <CheckSquare size={16} aria-hidden="true" data-icon-role="plans" />
        <h2>Plan</h2>
        <span className="badge">{entries.length}</span>
      </div>
      {entries.length === 0 ? (
        <p className="empty-state">Plan updates appear when Grok Build emits them.</p>
      ) : (
        <ol className="plan-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span>{entry.text}</span>
              {entry.status && <span className="badge">{entry.status}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
