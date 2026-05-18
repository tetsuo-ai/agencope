export interface CommandPaletteItem {
  id: string;
  label: string;
  description: string;
  shortcut?: string;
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
