import {
  Command,
  FileClock,
  FolderGit2,
  History,
  LayoutDashboard,
  Play,
  Stethoscope,
  Tags
} from "lucide-react";
import type { AgentScopeState } from "../lib/events";
import type { BrowserRecentWorkspace, BrowserSelectedPanel } from "../lib/browserStorage";
import type { PromptTemplate } from "../lib/promptTemplates";

interface LeftRailNavProps {
  state: AgentScopeState;
  templates: PromptTemplate[];
  recentSessionCount: number;
  recentWorkspaces?: BrowserRecentWorkspace[];
  savedRunCount: number;
  commandCount: number;
  doctorStatus: "pending" | "loading" | "ready" | "attention";
  onNavigate: (target: BrowserSelectedPanel) => void;
  onRunTemplate: (template: PromptTemplate) => void;
}

interface NavItem {
  id: BrowserSelectedPanel;
  label: string;
  detail: string;
  count?: number;
  icon: typeof LayoutDashboard;
}

export function LeftRailNav({
  state,
  templates,
  recentSessionCount,
  recentWorkspaces = [],
  savedRunCount,
  commandCount,
  doctorStatus,
  onNavigate,
  onRunTemplate
}: LeftRailNavProps) {
  const navItems: NavItem[] = [
    {
      id: "timeline",
      label: "Timeline",
      detail: `${state.connection} / prompt ${state.promptStatus}`,
      icon: LayoutDashboard
    },
    {
      id: "sessions",
      label: "Sessions",
      detail: state.session.sessionId ?? "No active session",
      count: recentSessionCount,
      icon: History
    },
    {
      id: "templates",
      label: "Templates",
      detail: "Read-only starts",
      count: templates.length,
      icon: Tags
    },
    {
      id: "command-palette",
      label: "Commands",
      detail: "Palette and shortcuts",
      count: commandCount,
      icon: Command
    },
    {
      id: "events",
      label: "Saved runs",
      detail: "Replay and exports",
      count: savedRunCount,
      icon: FileClock
    },
    {
      id: "setup-doctor",
      label: "Setup doctor",
      detail: doctorStatus,
      icon: Stethoscope
    }
  ];

  return (
    <section className="panel left-nav-panel" data-panel-target="workspace" tabIndex={-1}>
      <div className="panel-title">
        <div className="title-with-icon">
          <FolderGit2 size={16} aria-hidden="true" />
          <h2>Workspace</h2>
        </div>
        <span className={`badge ${state.localOnly ? "good" : "warn"}`}>
          {state.localOnly ? "local" : "public"}
        </span>
      </div>

      <dl className="meta-list compact-meta">
        <dt>Path</dt>
        <dd title={state.session.workspace}>{compactPath(state.session.workspace)}</dd>
        <dt>Session</dt>
        <dd>{state.session.sessionId ?? "none"}</dd>
      </dl>

      {recentWorkspaces.length > 0 && (
        <div className="recent-workspace-list" aria-label="Recent workspaces">
          <div className="rail-section-title">
            <span>Recent workspaces</span>
            <span>{recentWorkspaces.length}</span>
          </div>
          {recentWorkspaces.slice(0, 3).map((workspace) => (
            <div key={workspace.path} className="recent-workspace-item" title={workspace.path}>
              <strong>{compactPath(workspace.path)}</strong>
              <small>{workspace.lastSessionId ?? "no session"}</small>
            </div>
          ))}
        </div>
      )}

      <nav className="rail-nav" aria-label="Primary cockpit navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const accessibleName = [
            item.label,
            item.detail,
            typeof item.count === "number" ? String(item.count) : ""
          ].filter(Boolean).join(" ");
          return (
            <button
              key={item.id}
              type="button"
              className="rail-nav-button"
              aria-label={accessibleName}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              {typeof item.count === "number" ? (
                <span className="rail-nav-count">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="template-quick-list" data-panel-target="templates" tabIndex={-1}>
        <div className="rail-section-title">
          <span>Prompt templates</span>
          <span>{templates.length}</span>
        </div>
        {templates.slice(0, 5).map((template) => (
          <button
            key={template.id}
            type="button"
            className="template-quick-action"
            onClick={() => onRunTemplate(template)}
          >
            <Play size={14} aria-hidden="true" />
            <span>
              <strong>{template.label}</strong>
              <small>{template.readOnly ? "read-only" : "custom"}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function compactPath(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length <= 3) {
    return path || "/";
  }
  return `.../${parts.slice(-3).join("/")}`;
}
