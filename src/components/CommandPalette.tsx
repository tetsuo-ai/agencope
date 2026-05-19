import { Command, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { BrowserCommandHistoryEntry } from "../lib/browserStorage";
import type { CommandPaletteItem } from "../lib/commandRegistry";

export type { CommandPaletteItem } from "../lib/commandRegistry";

interface CommandPaletteProps {
  items: CommandPaletteItem[];
  commandHistory?: BrowserCommandHistoryEntry[];
  onCommandRun?: (item: CommandPaletteItem) => void;
}

export function CommandPalette({
  items,
  commandHistory = [],
  onCommandRun
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visibleItems = useMemo(
    () => items.filter((item) => matchesQuery(item, query)),
    [items, query]
  );
  const recentItems = useMemo(
    () => commandHistory
      .map((entry) => items.find((item) => item.id === entry.id))
      .filter((item): item is CommandPaletteItem => Boolean(item))
      .slice(0, 5),
    [commandHistory, items]
  );
  const runItem = (item: CommandPaletteItem) => {
    onCommandRun?.(item);
    item.onRun();
    setOpen(false);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section className="panel command-panel">
      <div className="panel-title">
        <div className="title-with-icon">
          <Command size={16} />
          <h2>Command Palette</h2>
        </div>
        <span className="badge">Ctrl K</span>
      </div>
      <button type="button" className="palette-trigger" onClick={() => setOpen(true)}>
        <Search size={15} />
        Search commands
      </button>
      {open && (
        <div className="palette-popover" role="dialog" aria-label="Command palette">
          <label>
            <span className="sr-only">Command search</span>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter commands"
            />
          </label>
          {visibleItems.length === 0 ? (
            <p className="empty-state">No matching commands.</p>
          ) : (
            <>
              {query.trim().length === 0 && recentItems.length > 0 && (
                <>
                  <p className="command-history-title">Recent commands</p>
                  <CommandList items={recentItems} onRun={runItem} />
                </>
              )}
              <CommandList items={visibleItems} onRun={runItem} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

function CommandList({
  items,
  onRun
}: {
  items: CommandPaletteItem[];
  onRun: (item: CommandPaletteItem) => void;
}) {
  return (
    <ul className="command-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onRun(item)}
          >
            <span>
              <strong>{item.label}</strong>
              <small>{item.description}</small>
              {item.source && <small className="muted">Source: {item.source}</small>}
            </span>
            {item.shortcut && <kbd>{item.shortcut}</kbd>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function matchesQuery(item: CommandPaletteItem, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  return normalized.length === 0 ||
    item.label.toLowerCase().includes(normalized) ||
    item.description.toLowerCase().includes(normalized) ||
    (item.shortcut?.toLowerCase().includes(normalized) ?? false) ||
    (item.source?.toLowerCase().includes(normalized) ?? false);
}
