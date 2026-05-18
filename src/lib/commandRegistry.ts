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
