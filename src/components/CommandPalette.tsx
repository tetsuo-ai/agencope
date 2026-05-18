import { Command, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CommandPaletteItem } from "../lib/commandRegistry";

export type { CommandPaletteItem } from "../lib/commandRegistry";

interface CommandPaletteProps {
  items: CommandPaletteItem[];
}

export function CommandPalette({ items }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visibleItems = useMemo(
    () => items.filter((item) => matchesQuery(item, query)),
    [items, query]
  );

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
            <ul className="command-list">
              {visibleItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      item.onRun();
                      setOpen(false);
                    }}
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
          )}
        </div>
      )}
    </section>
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
