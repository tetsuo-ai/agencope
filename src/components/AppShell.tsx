import type { ReactNode } from "react";

interface AppShellProps {
  density?: "comfortable" | "compact";
  header: ReactNode;
  leftRail: ReactNode;
  timeline: ReactNode;
  inspector: ReactNode;
  promptDock: ReactNode;
  status: ReactNode;
}

export function AppShell({
  density = "comfortable",
  header,
  leftRail,
  timeline,
  inspector,
  promptDock,
  status
}: AppShellProps) {
  return (
    <div className={`app-frame density-${density}`}>
      <header className="top-bar">{header}</header>
      <div className="cockpit-grid">
        <nav className="left-rail" aria-label="AgentScope navigation and setup">
          {leftRail}
        </nav>
        <main className="run-stage" aria-label="Agent run timeline">
          {timeline}
        </main>
        <aside className="inspector-rail" aria-label="Selected event inspector">
          {inspector}
        </aside>
      </div>
      {promptDock}
      <footer className="status-row">{status}</footer>
    </div>
  );
}
