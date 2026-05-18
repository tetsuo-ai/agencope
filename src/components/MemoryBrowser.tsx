import { Brain, Eye, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { MemoryApiSnapshot, MemoryMetadataItem } from "../../server/memory";

export type MemoryUnsupportedAction = "reveal" | "delete";

export function MemoryBrowser({
  snapshot,
  loading = false,
  error = "",
  onRefresh,
  onUnsupportedAction
}: {
  snapshot: MemoryApiSnapshot | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onUnsupportedAction?: (item: MemoryMetadataItem, action: MemoryUnsupportedAction) => void;
}) {
  const [query, setQuery] = useState("");
  const items = snapshot?.items ?? [];
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return items;
    }
    return items.filter((item) =>
      `${item.title} ${item.scope} ${item.kind} ${item.path}`.toLowerCase().includes(normalized)
    );
  }, [items, query]);
  const searchResults = useMemo(
    () => query.trim()
      ? filtered.map((item) => memorySearchResult(item, query))
      : [],
    [filtered, query]
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <Brain size={16} aria-hidden="true" data-icon-role="memory" />
        <h2>Memory</h2>
        <span className="badge">{items.length} metadata items</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
        )}
      </div>
      {snapshot && (
        <div className="timeline-tags">
          <span>{snapshot.status}</span>
          <span>{snapshot.actions.search}</span>
          <span>{snapshot.root ?? "no memory root"}</span>
          <span>watcher {formatMemorySetting(snapshot.settings.watcherEnabled)}</span>
        </div>
      )}
      <p className="muted">Memory contents are never previewed automatically.</p>
      <input
        aria-label="Search memory metadata"
        placeholder="Search memory metadata"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {loading ? (
        <p className="empty-state">Loading memory metadata...</p>
      ) : error ? (
        <p className="inline-error">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Memory metadata has not loaded yet.</p>
      ) : items.length === 0 ? (
        <p className="empty-state">{snapshot.warnings[0] ?? "No Grok memory metadata discovered."}</p>
      ) : (
        <>
          {snapshot.disabledReasons.length > 0 && (
            <p className="inline-error">Memory disabled by {snapshot.disabledReasons.join(", ")}.</p>
          )}
          {snapshot.enabledReasons.length > 0 && (
            <p className="muted">Enabled by {snapshot.enabledReasons.join(", ")}.</p>
          )}
          {searchResults.length > 0 && (
            <div>
              <h3>Search Results</h3>
              <ul className="compact-list" aria-label="Memory search results">
                {searchResults.map((result) => (
                  <li key={result.id}>
                    <strong>{result.title}</strong>
                    <span className="muted">
                      source {result.source} / score {result.score.toFixed(2)} / recency {result.recency}
                    </span>
                    <span>{result.snippet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="stack-list">
            {filtered.map((item) => (
              <li key={item.id}>
                <div className="timeline-head">
                  <strong>{item.title}</strong>
                  <span className={`badge ${item.exists ? "good" : "warn"}`}>
                    {item.exists ? "metadata" : "missing"}
                  </span>
                </div>
                <div className="timeline-tags">
                  <span>{item.kind}</span>
                  <span>{item.scope}</span>
                  <span>redacted</span>
                  {item.stale && <span>stale</span>}
                </div>
                {item.staleReason && <p className="inline-error">{item.staleReason}</p>}
                <dl className="meta-list">
                  <dt>Path</dt>
                  <dd>{item.path}</dd>
                  <dt>Bytes</dt>
                  <dd>{item.bytes ?? "unknown"}</dd>
                  <dt>Modified</dt>
                  <dd>{item.modifiedAt ?? "unknown"}</dd>
                  <dt>Entries</dt>
                  <dd>{item.entries ?? "n/a"}</dd>
                </dl>
                <div className="button-row" aria-label={`${item.title} memory actions`}>
                  <button
                    type="button"
                    onClick={() => onUnsupportedAction?.(item, "reveal")}
                  >
                    <Eye size={14} aria-hidden="true" />
                    Reveal preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onUnsupportedAction?.(item, "delete")}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function formatMemorySetting(value: boolean | null): string {
  return value === true ? "enabled" : value === false ? "disabled" : "unknown";
}

function memorySearchResult(item: MemoryMetadataItem, query: string) {
  const normalized = query.trim().toLowerCase();
  const titleMatch = item.title.toLowerCase().includes(normalized);
  return {
    id: `search-${item.id}`,
    title: item.title,
    source: `${item.kind}:${item.scope}`,
    score: titleMatch ? 1 : 0.5,
    recency: item.modifiedAt ?? "unknown",
    snippet: `Metadata match for ${item.title} at ${item.path}`
  };
}
