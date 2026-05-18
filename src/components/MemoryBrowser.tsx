import type { MemoryItem } from "../lib/featureFixtures";

export function MemoryBrowser({ items }: { items: MemoryItem[] }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Memory</h2>
        <span className="badge">{items.length} fixtures</span>
      </div>
      {items.length === 0 ? (
        <p className="empty-state">Memory APIs unavailable. Nothing is logged by default.</p>
      ) : (
        <ul className="stack-list">
          {items.map((item) => (
            <li key={item.id}>
              <div className="timeline-head">
                <strong>{item.title}</strong>
                {item.redacted && <span className="badge warn">redacted</span>}
              </div>
              <p>{item.preview}</p>
              <span className="muted">{item.source}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
