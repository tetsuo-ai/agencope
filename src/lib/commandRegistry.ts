import type { SkillMetadata } from "../../server/skillsAgents";

export interface CommandPaletteItem {
  id: string;
  label: string;
  description: string;
  shortcut?: string;
  source?: string;
  onRun: () => void;
}

export interface CoreCommandActions {
  newSession: () => void;
  refreshDoctor: () => void;
  copySession: () => void;
}

export type PanelCommandTarget =
  | "workspace"
  | "sessions"
  | "templates"
  | "command-palette"
  | "setup-doctor"
  | "events"
  | "theme"
  | "mcps"
  | "hooks"
  | "plugins"
  | "memory"
  | "plan"
  | "terminal-setup";

export interface PanelCommandActions {
  openPanel: (target: PanelCommandTarget) => void;
}

export type CommandRegistrationResult =
  | { ok: true; item: CommandPaletteItem }
  | { ok: false; error: string; conflictId: string };

const commands = new Map<string, CommandPaletteItem>();

export function createCoreCommandPaletteItems(actions: CoreCommandActions): CommandPaletteItem[] {
  return [
    {
      id: "new-session",
      label: "New session",
      description: "Start a fresh ACP session",
      shortcut: "/new",
      onRun: actions.newSession
    },
    {
      id: "refresh-doctor",
      label: "Refresh setup doctor",
      description: "Run local setup diagnostics again",
      shortcut: "doctor",
      onRun: actions.refreshDoctor
    },
    {
      id: "copy-session",
      label: "Copy session ID",
      description: "Copy the active session identifier",
      shortcut: "copy",
      onRun: actions.copySession
    }
  ];
}

export function createPanelCommandPaletteItems(actions: PanelCommandActions): CommandPaletteItem[] {
  return PANEL_COMMANDS.map((command) => ({
    id: `open-panel:${command.target}`,
    label: command.label,
    description: command.description,
    shortcut: `/${command.target}`,
    source: "panel",
    onRun: () => actions.openPanel(command.target)
  }));
}

export interface SkillCommandActions {
  invokeSkill: (skill: SkillMetadata) => void;
}

export function createSkillCommandPaletteItems(
  skills: SkillMetadata[],
  actions: SkillCommandActions
): CommandPaletteItem[] {
  return skills
    .filter((skill) => skill.userInvocable)
    .map((skill) => ({
      id: `skill-command:${skill.id}`,
      label: `Skill: ${skill.name}`,
      description: skillCommandDescription(skill),
      shortcut: `/${skill.name}`,
      source: skillCommandSource(skill),
      onRun: () => actions.invokeSkill(skill)
    }));
}

export function registerCommandItem(item: CommandPaletteItem): CommandRegistrationResult {
  if (commands.has(item.id)) {
    return {
      ok: false,
      error: `Command '${item.id}' is already registered.`,
      conflictId: item.id
    };
  }
  commands.set(item.id, item);
  return { ok: true, item };
}

export function getRegisteredCommandItems(): CommandPaletteItem[] {
  return [...commands.values()];
}

export function clearCommandRegistryForTests(): void {
  commands.clear();
}

function skillCommandDescription(skill: SkillMetadata): string {
  const parts = [
    skill.description || "Invoke this Grok skill command.",
    `Source: ${skill.source}.`
  ];
  if (skill.arguments.length > 0) {
    parts.push(`Arguments: ${skill.arguments.join(", ")}.`);
  }
  if (!skill.active) {
    parts.push(`Inactive: overridden by ${skill.overriddenBy ?? "higher-priority skill"}.`);
  }
  if (skill.conflicts.length > 0) {
    parts.push(`Conflicts: ${skill.conflicts.join(", ")}.`);
  }
  return parts.join(" ");
}

function skillCommandSource(skill: SkillMetadata): string {
  return skill.pluginName ? `${skill.scope} plugin` : skill.scope;
}

const PANEL_COMMANDS: Array<{
  target: PanelCommandTarget;
  label: string;
  description: string;
}> = [
  {
    target: "workspace",
    label: "Open workspace summary",
    description: "Focus the active workspace and session summary"
  },
  {
    target: "sessions",
    label: "Open sessions",
    description: "Focus session controls and recent sessions"
  },
  {
    target: "templates",
    label: "Open prompt templates",
    description: "Focus read-only prompt starters"
  },
  {
    target: "command-palette",
    label: "Open command palette",
    description: "Focus the command launcher"
  },
  {
    target: "setup-doctor",
    label: "Open setup doctor",
    description: "Focus local setup diagnostics"
  },
  {
    target: "events",
    label: "Open saved runs",
    description: "Focus replay imports, exports, and event log"
  },
  {
    target: "theme",
    label: "Open theme settings",
    description: "Focus the config panel theme controls"
  },
  {
    target: "mcps",
    label: "Open MCP explorer",
    description: "Focus MCP servers, tools, resources, and status"
  },
  {
    target: "hooks",
    label: "Open hooks",
    description: "Focus hook metadata and fail-closed hook actions"
  },
  {
    target: "plugins",
    label: "Open plugins",
    description: "Focus plugin metadata and fail-closed plugin actions"
  },
  {
    target: "memory",
    label: "Open memory browser",
    description: "Focus redacted memory metadata and actions"
  },
  {
    target: "plan",
    label: "Open plan panel",
    description: "Focus current plan entries"
  },
  {
    target: "terminal-setup",
    label: "Open terminal setup",
    description: "Focus terminal support and diagnostics metadata"
  }
];
