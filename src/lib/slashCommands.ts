import type { SkillMetadata } from "../../server/skillsAgents";
import type { PanelCommandTarget } from "./commandRegistry";

export const AGENTSCOPE_SLASH_COMMAND_SCHEMA_VERSION = 1;
export const SLASH_COMMAND_NAME_MAX_CHARS = 64;
export const SLASH_COMMAND_ARG_MAX_CHARS = 200;

export interface SlashCommandDefinition {
  name: string;
  description: string;
  usage: string;
  argumentHint: string;
  source: "agentscope" | "skill";
  sourceLabel: string;
  conflict?: string;
}

export type ParsedPromptInput =
  | { kind: "prompt"; text: string }
  | { kind: "newSession" }
  | { kind: "loadSession"; sessionId: string }
  | { kind: "refreshDoctor" }
  | { kind: "copySession" }
  | { kind: "cancelPrompt" }
  | { kind: "openPanel"; panel: PanelCommandTarget }
  | { kind: "unsupported"; command: string; reason: string };

export const SLASH_COMMANDS: SlashCommandDefinition[] = [
  {
    name: "new",
    description: "Start a fresh ACP session.",
    usage: "/new",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "load",
    description: "Load an existing ACP session ID.",
    usage: "/load <session-id>",
    argumentHint: "<session-id>",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "doctor",
    description: "Refresh local setup diagnostics.",
    usage: "/doctor",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "copy-session",
    description: "Copy the active session ID.",
    usage: "/copy-session",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "stop",
    description: "Cancel the active prompt turn.",
    usage: "/stop",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "theme",
    description: "Open theme settings.",
    usage: "/theme",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "mcps",
    description: "Open the MCP explorer.",
    usage: "/mcps",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "hooks",
    description: "Open hook metadata.",
    usage: "/hooks",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "plugins",
    description: "Open plugin metadata.",
    usage: "/plugins",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "memory",
    description: "Open the memory browser.",
    usage: "/memory",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "plan",
    description: "Open the plan panel.",
    usage: "/plan",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  },
  {
    name: "terminal-setup",
    description: "Open terminal setup diagnostics.",
    usage: "/terminal-setup",
    argumentHint: "No arguments",
    source: "agentscope",
    sourceLabel: "AgentScope"
  }
];

export function createSlashCommandDefinitions(skills: SkillMetadata[] = []): SlashCommandDefinition[] {
  return [...SLASH_COMMANDS, ...skillSlashCommandDefinitions(skills)];
}

export function parsePromptInput(
  text: string,
  commands: SlashCommandDefinition[] = SLASH_COMMANDS
): ParsedPromptInput {
  const trimmedStart = text.trimStart();
  if (!trimmedStart.startsWith("/")) {
    return { kind: "prompt", text };
  }
  if (trimmedStart.startsWith("//")) {
    return { kind: "prompt", text: text.replace("//", "/") };
  }

  const [rawName = "", ...args] = trimmedStart.slice(1).trim().split(/\s+/).filter(Boolean);
  const command = rawName.toLowerCase();
  if (!command) {
    return unsupported("/", "Slash command is empty.");
  }
  if (command.length > SLASH_COMMAND_NAME_MAX_CHARS) {
    return unsupported(`/${command.slice(0, SLASH_COMMAND_NAME_MAX_CHARS)}`, "Slash command name is too long.");
  }

  switch (command) {
    case "new":
      return noArgs(command, args) ?? { kind: "newSession" };
    case "load":
      return loadSession(args);
    case "doctor":
      return noArgs(command, args) ?? { kind: "refreshDoctor" };
    case "copy":
    case "copy-session":
      return noArgs(command, args) ?? { kind: "copySession" };
    case "stop":
    case "cancel":
      return noArgs(command, args) ?? { kind: "cancelPrompt" };
    case "theme":
    case "mcps":
    case "hooks":
    case "plugins":
    case "memory":
    case "plan":
    case "terminal-setup":
      return noArgs(command, args) ?? { kind: "openPanel", panel: command };
    default:
      return skillCommandUnsupported(command, commands) ??
        unsupported(`/${command}`, `/${command} is not supported by AgentScope.`);
  }
}

export function slashCommandHints(
  text: string,
  commands: SlashCommandDefinition[] = SLASH_COMMANDS
): SlashCommandDefinition[] {
  const trimmedStart = text.trimStart();
  if (!trimmedStart.startsWith("/") || trimmedStart.startsWith("//")) {
    return [];
  }

  const query = trimmedStart.slice(1).split(/\s+/, 1)[0].toLowerCase();
  if (query.length > SLASH_COMMAND_NAME_MAX_CHARS) {
    return [];
  }
  return commands.filter((command) => command.name.toLowerCase().startsWith(query));
}

function skillSlashCommandDefinitions(skills: SkillMetadata[]): SlashCommandDefinition[] {
  const userInvocable = skills.filter((skill) => skill.userInvocable);
  const nameCounts = new Map<string, number>();
  for (const skill of userInvocable) {
    nameCounts.set(skill.name.toLowerCase(), (nameCounts.get(skill.name.toLowerCase()) ?? 0) + 1);
  }
  const builtInNames = new Set(SLASH_COMMANDS.map((command) => command.name));
  const commands: SlashCommandDefinition[] = [];
  for (const skill of userInvocable) {
    const unqualifiedConflict = skillConflictReason(skill, nameCounts, builtInNames);
    commands.push(skillDefinition(skill, skill.name, unqualifiedConflict));
    commands.push(skillDefinition(skill, `${skill.scope}:${skill.name}`, skill.conflicts.length > 0
      ? `Conflicts with ${skill.conflicts.join(", ")}.`
      : undefined));
  }
  return commands;
}

function skillDefinition(
  skill: SkillMetadata,
  name: string,
  conflict: string | undefined
): SlashCommandDefinition {
  return {
    name,
    description: skill.description || "Grok skill command.",
    usage: `/${name}${skill.arguments.length > 0 ? ` ${skill.arguments.map((arg) => `<${arg}>`).join(" ")}` : ""}`,
    argumentHint: skill.arguments.length > 0 ? skill.arguments.map((arg) => `<${arg}>`).join(" ") : "No arguments",
    source: "skill",
    sourceLabel: skill.pluginName ? `${skill.scope} plugin skill` : `${skill.scope} skill`,
    conflict
  };
}

function skillConflictReason(
  skill: SkillMetadata,
  nameCounts: Map<string, number>,
  builtInNames: Set<string>
): string | undefined {
  const conflicts = [...skill.conflicts];
  if ((nameCounts.get(skill.name.toLowerCase()) ?? 0) > 1) {
    conflicts.push("another skill with the same command name");
  }
  if (builtInNames.has(skill.name.toLowerCase())) {
    conflicts.push("a built-in AgentScope command");
  }
  if (!skill.active) {
    conflicts.push(`overridden by ${skill.overriddenBy ?? "a higher-priority skill"}`);
  }
  return conflicts.length > 0
    ? `Use the qualified command /${skill.scope}:${skill.name}; unqualified /${skill.name} conflicts with ${conflicts.join(", ")}.`
    : undefined;
}

function skillCommandUnsupported(
  command: string,
  commands: SlashCommandDefinition[]
): ParsedPromptInput | null {
  const definition = commands.find((item) =>
    item.source === "skill" && item.name.toLowerCase() === command.toLowerCase()
  );
  if (!definition) {
    return null;
  }
  const reason = definition.conflict
    ? `${definition.usage} is a Grok skill command, but ${definition.conflict} AgentScope keeps skill invocation fail-closed until Grok exposes a safe control surface.`
    : `${definition.usage} is a Grok skill command. AgentScope keeps skill invocation fail-closed until Grok exposes a safe control surface.`;
  return unsupported(`/${command}`, reason);
}

function loadSession(args: string[]): ParsedPromptInput {
  if (args.length !== 1) {
    return unsupported("/load", "/load requires exactly one session ID.");
  }
  const sessionId = args[0].trim();
  if (!sessionId || sessionId.length > SLASH_COMMAND_ARG_MAX_CHARS) {
    return unsupported("/load", "Session ID is empty or too long.");
  }
  return { kind: "loadSession", sessionId };
}

function noArgs(command: string, args: string[]): ParsedPromptInput | null {
  return args.length > 0
    ? unsupported(`/${command}`, `/${command} does not accept arguments.`)
    : null;
}

function unsupported(command: string, reason: string): ParsedPromptInput {
  return {
    kind: "unsupported",
    command,
    reason
  };
}
