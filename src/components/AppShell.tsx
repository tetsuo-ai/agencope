import type { ReactNode } from "react";

interface AppShellProps {
  header: ReactNode;
  sidebar: ReactNode;
  main: ReactNode;
  status: ReactNode;
}

export function AppShell({ header, sidebar, main, status }: AppShellProps) {
  return (
    <div className="app-frame">
      <header className="top-bar">{header}</header>
      <div className="workspace-grid">
        <aside className="sidebar">{sidebar}</aside>
        <main className="main-stream">{main}</main>
      </div>
      <footer className="status-row">{status}</footer>
    </div>
  );
}
