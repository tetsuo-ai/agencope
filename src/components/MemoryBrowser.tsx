import { Brain, Eye, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { MemoryApiSnapshot, MemoryMetadataItem, MemoryPreviewApiResponse } from "../../server/memory";
import type { MemoryRuntimeEvent } from "../lib/events";

export type MemoryUnsupportedAction = "open" | "edit" | "delete";

export function MemoryBrowser({
  snapshot,
  loading = false,
  error = "",
  onRefresh,
  onUnsupportedAction,
  onPreview,
  previews = {},
  previewLoadingId = null,
  previewErrors = {},
  runtimeEvents = []
}: {
  snapshot: MemoryApiSnapshot | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onUnsupportedAction?: (item: MemoryMetadataItem, action: MemoryUnsupportedAction) => void;
  onPreview?: (item: MemoryMetadataItem) => void;
  previews?: Record<string, MemoryPreviewApiResponse>;
  previewLoadingId?: string | null;
  previewErrors?: Record<string, string>;
  runtimeEvents?: MemoryRuntimeEvent[];
}) {
  const [query, setQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<{ id: string; action: "edit" | "delete" } | null>(null);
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
  const latestRuntimeStatus = useMemo(
    () => [...runtimeEvents].reverse().find((event) => event.kind === "status"),
    [runtimeEvents]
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
          <span>env {snapshot.settings.env}</span>
          <span>cli {snapshot.settings.cli}</span>
          <span>config {formatMemorySetting(snapshot.settings.configEnabled)}</span>
          <span>watcher {formatMemorySetting(snapshot.settings.watcherEnabled)}</span>
          {latestRuntimeStatus && <span>runtime {latestRuntimeStatus.status}</span>}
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
          {snapshot.warnings.length > 0 && (
            <ul className="compact-list" aria-label="Memory warnings">
              {snapshot.warnings.map((warning) => (
                <li key={warning} className="inline-error">{warning}</li>
              ))}
            </ul>
          )}
          <div>
            <h3>Operations</h3>
            <ul className="compact-list" aria-label="Memory operation states">
              <li>
                <strong>Retention</strong>
                <span>{snapshot.states.retention}</span>
                <span className="muted">
                  {snapshot.states.retentionDays === null
                    ? "default policy"
                    : `${snapshot.states.retentionDays} days`}
                </span>
              </li>
              <li>
                <strong>Disabled by policy</strong>
                <span>{snapshot.states.disabledByPolicy ? "yes" : "no"}</span>
                {snapshot.states.disabledByPolicyReasons.length > 0 && (
                  <span className="muted">{snapshot.states.disabledByPolicyReasons.join(", ")}</span>
                )}
              </li>
              <li>
                <strong>Stale index rebuild</strong>
                <span>{snapshot.states.staleIndex}</span>
                <span className="muted">{snapshot.actions.rebuildIndex}</span>
              </li>
              <li>
                <strong>Open</strong>
                <span>{snapshot.actions.open}</span>
              </li>
              <li>
                <strong>Edit</strong>
                <span>{snapshot.actions.edit}</span>
              </li>
              <li>
                <strong>Delete</strong>
                <span>{snapshot.actions.delete}</span>
              </li>
              <li>
                <strong>Clear</strong>
                <span>{snapshot.actions.clear}</span>
              </li>
              <li>
                <strong>Export</strong>
                <span>{snapshot.actions.export}</span>
              </li>
              <li>
                <strong>Import</strong>
                <span>{snapshot.actions.import}</span>
              </li>
            </ul>
          </div>
          {runtimeEvents.length > 0 && (
            <div>
              <h3>Runtime Events</h3>
              <ul className="compact-list" aria-label="Memory runtime events">
                {runtimeEvents.map((event) => (
                  <li key={event.id}>
                    <strong>{memoryRuntimeLabel(event.kind)}</strong>
                    <span className={`badge ${memoryRuntimeBadgeClass(event.status)}`}>{event.status}</span>
                    <span>{event.summary}</span>
                    {event.path && <span className="muted">output {event.path}</span>}
                    {event.resultCount !== undefined && (
                      <span className="muted">{event.resultCount} results</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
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
                    onClick={() => item.previewAvailable && onPreview
                      ? onPreview(item)
                      : onUnsupportedAction?.(item, "open")}
                  >
                    <Eye size={14} aria-hidden="true" />
                    Open redacted
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ id: item.id, action: "edit" })}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ id: item.id, action: "delete" })}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Delete
                  </button>
                </div>
                {pendingAction?.id === item.id && (
                  <div className="button-row" aria-label={`${item.title} ${pendingAction.action} confirmation`}>
                    <span className="inline-error">{memoryConfirmationText(pendingAction.action)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const action = pendingAction.action;
                        setPendingAction(null);
                        onUnsupportedAction?.(item, action);
                      }}
                    >
                      {pendingAction.action === "edit" ? (
                        <Pencil size={14} aria-hidden="true" />
                      ) : (
                        <Trash2 size={14} aria-hidden="true" />
                      )}
                      Confirm {pendingAction.action}
                    </button>
                    <button type="button" onClick={() => setPendingAction(null)}>Cancel</button>
                  </div>
                )}
                {previewLoadingId === item.id && <p className="muted">Loading redacted preview...</p>}
                {previewErrors[item.id] && <p className="inline-error">{previewErrors[item.id]}</p>}
                {previews[item.id] && (
                  <div className="transcript-export" aria-label={`${item.title} redacted memory preview`}>
                    <p className="muted">
                      Redacted preview from {previews[item.id].sourcePath}
                      {previews[item.id].truncated ? ` / truncated at ${previews[item.id].maxBytes} bytes` : ""}
                    </p>
                    <pre>{previews[item.id].content}</pre>
                  </div>
                )}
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

function memoryConfirmationText(action: "edit" | "delete"): string {
  return action === "edit"
    ? "Edit requires a redacted preview and confirmation."
    : "Delete requires confirmation.";
}

function memoryRuntimeLabel(kind: MemoryRuntimeEvent["kind"]): string {
  switch (kind) {
    case "status":
      return "Runtime status";
    case "first_turn_injection":
      return "First-turn injection";
    case "post_compaction_search":
      return "Post-compaction search";
    case "flush":
      return "/flush";
    case "dream":
      return "/dream";
  }
}

function memoryRuntimeBadgeClass(status: MemoryRuntimeEvent["status"]): string {
  return status === "enabled" || status === "completed" || status === "saved"
    ? "good"
    : status === "disabled" || status === "failed" || status === "skipped" ? "warn" : "";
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
