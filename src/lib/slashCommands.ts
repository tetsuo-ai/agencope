export const AGENTSCOPE_SLASH_COMMAND_SCHEMA_VERSION = 1;
export const SLASH_COMMAND_NAME_MAX_CHARS = 64;
export const SLASH_COMMAND_ARG_MAX_CHARS = 200;

export interface SlashCommandDefinition {
  name: string;
  description: string;
  usage: string;
}

export type ParsedPromptInput =
  | { kind: "prompt"; text: string }
  | { kind: "newSession" }
  | { kind: "loadSession"; sessionId: string }
  | { kind: "refreshDoctor" }
  | { kind: "copySession" }
  | { kind: "cancelPrompt" }
  | { kind: "unsupported"; command: string; reason: string };

export const SLASH_COMMANDS: SlashCommandDefinition[] = [
  {
    name: "new",
    description: "Start a fresh ACP session.",
    usage: "/new"
  },
  {
    name: "load",
    description: "Load an existing ACP session ID.",
    usage: "/load <session-id>"
  },
  {
    name: "doctor",
    description: "Refresh local setup diagnostics.",
    usage: "/doctor"
  },
  {
    name: "copy-session",
    description: "Copy the active session ID.",
    usage: "/copy-session"
  },
  {
    name: "stop",
    description: "Cancel the active prompt turn.",
    usage: "/stop"
  }
];

export function parsePromptInput(text: string): ParsedPromptInput {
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
    default:
      return unsupported(`/${command}`, `/${command} is not supported by AgentScope.`);
  }
}

export function slashCommandHints(text: string): SlashCommandDefinition[] {
  const trimmedStart = text.trimStart();
  if (!trimmedStart.startsWith("/") || trimmedStart.startsWith("//")) {
    return [];
  }

  const query = trimmedStart.slice(1).split(/\s+/, 1)[0].toLowerCase();
  if (query.length > SLASH_COMMAND_NAME_MAX_CHARS) {
    return [];
  }
  return SLASH_COMMANDS.filter((command) => command.name.startsWith(query));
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
