import type { ReactNode } from "react";

interface AppShellProps {
  header: ReactNode;
  leftRail: ReactNode;
  timeline: ReactNode;
  inspector: ReactNode;
  promptDock: ReactNode;
  status: ReactNode;
}

export function AppShell({
  header,
  leftRail,
  timeline,
  inspector,
  promptDock,
  status
}: AppShellProps) {
  return (
    <div className="app-frame">
      <header className="top-bar">{header}</header>
      <div className="cockpit-grid">
        <aside className="left-rail" aria-label="AgentScope navigation and setup">
          {leftRail}
        </aside>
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
