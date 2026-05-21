import {
  Bookmark,
  Command,
  Folder,
  History,
  Layers,
  Play,
  Settings,
  Stethoscope,
  Wrench,
  type LucideIcon
} from "lucide-react";
import type { AgenCopeState } from "../lib/events";
import type { BrowserRecentWorkspace, BrowserSelectedPanel } from "../lib/browserStorage";
import type { PromptTemplate } from "../lib/promptTemplates";

interface LeftRailNavProps {
  state: AgenCopeState;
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
  icon: LucideIcon;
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
      icon: Layers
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
      icon: Play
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
      icon: Bookmark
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
      <div className="template-quick-list" data-panel-target="templates" tabIndex={-1}>
        <div className="rail-section-title rail-eyebrow">
          <span>Prompt templates</span>
          <span>{templates.length}</span>
        </div>
        {templates.slice(0, 5).map((template) => (
          <button
            key={template.id}
            type="button"
            className="template-quick-action tpl-card"
            onClick={() => onRunTemplate(template)}
          >
            <span className="play" aria-hidden="true">
              <Play size={9} strokeWidth={1.8} />
            </span>
            <span>
              <strong>{template.label}</strong>
              <small>{template.readOnly ? "read-only" : "custom"}</small>
            </span>
          </button>
        ))}
      </div>

      <nav className="rail-nav" aria-label="Primary cockpit navigation">
        <div className="rail-section-title rail-eyebrow">
          <span>Cockpit</span>
        </div>
        {navItems.map((item, index) => {
          const Icon = item.id === "setup-doctor" ? Wrench : item.id === "command-palette" ? Settings : item.icon;
          const accessibleName = [
            item.label,
            item.detail,
            typeof item.count === "number" ? String(item.count) : ""
          ].filter(Boolean).join(" ");
          return (
            <button
              key={item.id}
              type="button"
              className={`rail-nav-button nav-item ${index === 0 ? "active" : ""}`}
              aria-label={accessibleName}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={15} strokeWidth={1.8} aria-hidden="true" className="icon" />
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              {typeof item.count === "number" ? (
                <span className="rail-nav-count badge">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="workspace-card">
        <div className="label">
          <Folder size={13} strokeWidth={1.8} aria-hidden="true" />
          Workspace
        </div>
        <div className="path" title={state.session.workspace}>{compactPath(state.session.workspace)}</div>
        <dl className="meta-list compact-meta">
          <dt>Session</dt>
          <dd>{state.session.sessionId ?? "none"}</dd>
          <dt>Bind</dt>
          <dd className={state.localOnly ? "ok" : "warn"}>{state.localOnly ? "local" : "public"}</dd>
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
