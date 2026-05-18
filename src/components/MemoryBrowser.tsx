import type { MemoryItem } from "../lib/featureFixtures";
import { useMemo, useState } from "react";

export function MemoryBrowser({ items }: { items: MemoryItem[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return items;
    }
    return items.filter((item) =>
      `${item.title} ${item.source} ${item.preview}`.toLowerCase().includes(normalized)
    );
  }, [items, query]);

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Memory</h2>
        <span className="badge">{items.length} fixtures</span>
      </div>
      <input
        aria-label="Search memory"
        placeholder="Search memory previews"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {items.length === 0 ? (
        <p className="empty-state">Memory APIs unavailable. Nothing is logged by default.</p>
      ) : (
        <ul className="stack-list">
          {filtered.map((item) => (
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
