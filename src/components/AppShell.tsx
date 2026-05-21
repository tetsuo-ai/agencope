import type { ReactNode } from "react";

interface AppShellProps {
  density?: "comfortable" | "compact";
  theme?: "dark" | "light";
  header: ReactNode;
  leftRail: ReactNode;
  timeline: ReactNode;
  inspector: ReactNode;
  promptDock: ReactNode;
  status: ReactNode;
}

export function AppShell({
  density = "comfortable",
  theme = "dark",
  header,
  leftRail,
  timeline,
  inspector,
  promptDock,
  status
}: AppShellProps) {
  return (
    <div className={`app-frame density-${density} theme-${theme}`}>
      <div className="brand-layer" aria-hidden="true" />
      <header className="top-bar">{header}</header>
      <div className="cockpit-grid">
        <nav className="left-rail" aria-label="AgenCope navigation and setup">
          {leftRail}
        </nav>
        <main className="run-stage" aria-label="Agent run timeline">
          {timeline}
        </main>
        <aside className="inspector-rail" aria-label="Selected event inspector">
          <details className="inspector-drawer" open aria-label="Inspector drawer">
            <summary className="inspector-drawer-summary" aria-label="Toggle inspector drawer">Inspector</summary>
            <div className="inspector-drawer-content">
              {inspector}
            </div>
          </details>
        </aside>
        {promptDock}
      </div>
      <footer className="status-row">{status}</footer>
    </div>
  );
}
