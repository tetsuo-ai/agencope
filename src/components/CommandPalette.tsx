import { Command, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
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
  const dialogRef = useRef<HTMLDivElement>(null);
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
  const paletteDialog = open ? (
    <div className="palette-scrim">
      <button
        type="button"
        className="palette-scrim-dismiss"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setOpen(false)}
      />
      <div
        className="palette-popover palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        aria-describedby="command-palette-description"
        ref={dialogRef}
      >
        <div className="palette-input">
          <Command size={16} strokeWidth={1.8} className="icon" aria-hidden="true" />
          <button
            type="button"
            className="icon-button"
            aria-label="Close command palette"
            title="Close command palette"
            onClick={() => setOpen(false)}
          >
            <X size={15} strokeWidth={1.8} />
          </button>
          <p id="command-palette-description" className="sr-only">
            Search and run AgenCope commands with keyboard or pointer controls.
          </p>
          <label>
            <span className="sr-only">Command search</span>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={focusCommandFromSearch}
              placeholder="Search commands, sessions, panels"
            />
          </label>
        </div>
        <div className="palette-list">
          {visibleItems.length === 0 ? (
            <p className="empty-state">No matching commands.</p>
          ) : (
            <>
              {query.trim().length === 0 && recentItems.length > 0 && (
                <>
                  <p className="command-history-title palette-group">Recent commands</p>
                  <CommandList items={recentItems} onRun={runItem} />
                </>
              )}
              <CommandGroups items={visibleItems} onRun={runItem} />
            </>
          )}
        </div>
        <div className="palette-foot">
          <span><span className="kbd">↑</span> <span className="kbd">↓</span> navigate</span>
          <span><span className="kbd">Enter</span> run</span>
          <span className="spacer" />
          <span>Esc closes</span>
        </div>
      </div>
    </div>
  ) : null;

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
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

  useEffect(() => {
    if (!open) {
      return;
    }

    const dialog = dialogRef.current as HTMLElement;
    const onDialogKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Tab") {
        trapTabFocus(event, dialog);
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    dialog?.addEventListener("keydown", onDialogKeyDown);
    return () => dialog?.removeEventListener("keydown", onDialogKeyDown);
  }, [open]);

  return (
    <section className="panel command-panel">
      <div className="panel-title">
        <div className="title-with-icon">
          <Command size={16} strokeWidth={1.8} />
          <h2>Command Palette</h2>
        </div>
        <span className="badge">Ctrl K</span>
      </div>
      <button type="button" className="palette-trigger" onClick={() => setOpen(true)}>
        <Search size={15} strokeWidth={1.8} />
        Search commands
      </button>
      {paletteDialog ? createPortal(paletteDialog, document.body) : null}
    </section>
  );
}

function CommandGroups({
  items,
  onRun
}: {
  items: CommandPaletteItem[];
  onRun: (item: CommandPaletteItem) => void;
}) {
  const groups = new Map<string, CommandPaletteItem[]>();
  for (const item of items) {
    const key = item.source ?? "AgenCope";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <>
      {Array.from(groups.entries()).map(([group, groupItems]) => (
        <div key={group} className="palette-command-group">
          <p className="palette-group">{group}</p>
          <CommandList items={groupItems} onRun={onRun} />
        </div>
      ))}
    </>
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
    <ul className="command-list" aria-label="Available commands">
      {items.map((item, index) => (
        <li key={item.id}>
          <button
            type="button"
            className="palette-item"
            onClick={() => onRun(item)}
            onKeyDown={(event) => navigateCommandButtons(event, index, items.length)}
          >
            <Command size={15} strokeWidth={1.8} className="icon" aria-hidden="true" />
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

function focusCommandFromSearch(event: ReactKeyboardEvent<HTMLInputElement>): void {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
    return;
  }
  event.preventDefault();
  const buttons = commandButtons(event.currentTarget.closest(".palette-popover"));
  const next = event.key === "ArrowDown" ? buttons[0] : buttons.at(-1);
  next?.focus();
}

function navigateCommandButtons(
  event: ReactKeyboardEvent<HTMLButtonElement>,
  index: number,
  length: number
): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    return;
  }
  event.preventDefault();
  const buttons = commandButtons(event.currentTarget.closest(".palette-popover"));
  const currentIndex = Math.max(buttons.indexOf(event.currentTarget), index);
  const nextIndex = event.key === "Home"
    ? 0
    : event.key === "End"
      ? buttons.length - 1
      : event.key === "ArrowDown"
        ? (currentIndex + 1) % Math.max(buttons.length, length)
        : (currentIndex - 1 + Math.max(buttons.length, length)) % Math.max(buttons.length, length);
  buttons[nextIndex]?.focus();
}

function trapTabFocus(event: globalThis.KeyboardEvent, root: HTMLElement): void {
  const focusable = focusableElements(root);
  if (focusable.length === 0) {
    return;
  }
  const first = focusable[0];
  const last = focusable.at(-1) as HTMLElement;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
    return;
  }
  if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function commandButtons(root: Element | null): HTMLButtonElement[] {
  return root
    ? Array.from(root.querySelectorAll<HTMLButtonElement>(".command-list button:not(:disabled)"))
    : [];
}

function focusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(
    "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])"
  )).filter((element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true");
}

function matchesQuery(item: CommandPaletteItem, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  return normalized.length === 0 ||
    item.label.toLowerCase().includes(normalized) ||
    item.description.toLowerCase().includes(normalized) ||
    (item.shortcut?.toLowerCase().includes(normalized) ?? false) ||
    (item.source?.toLowerCase().includes(normalized) ?? false);
}
