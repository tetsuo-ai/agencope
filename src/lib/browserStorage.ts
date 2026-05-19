import {
  defaultTimelineControlsState,
  normalizeTimelineControlsState,
  type TimelineControlsState
} from "./timeline";
import type { PanelCommandTarget } from "./commandRegistry";
import { isSecretLikeText as containsSecretLikeText } from "./redaction";

export const AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION = 3;
export const AGENTSCOPE_BROWSER_STORAGE_KEY = "agentscope.browserState.v3";
export const AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS = [
  "agentscope.browserState.v2",
  "agentscope.browserState.v1"
];
export const PROMPT_DRAFT_MAX_CHARS = 4_000;
export const RECENT_SESSIONS_LIMIT = 10;
export const PROMPT_HISTORY_LIMIT = 20;
export const COMMAND_HISTORY_LIMIT = 20;
export const RECENT_WORKSPACES_LIMIT = 10;
export const RECENT_WORKSPACE_MAX_CHARS = 500;
export const BROWSER_STORAGE_UNAVAILABLE_WARNING = "Browser storage is disabled or unavailable.";
export const BROWSER_STORAGE_READ_WARNING = "Browser storage could not be read.";
export const BROWSER_STORAGE_WRITE_WARNING = "Browser storage could not be written.";
export const BROWSER_STORAGE_QUOTA_WARNING = "Browser storage quota was exceeded.";

export type BrowserDensity = "comfortable" | "compact";
export type BrowserSelectedPanel =
  | "timeline"
  | "permissions"
  | "events"
  | PanelCommandTarget;

export interface BrowserPromptDraft {
  templateId: string;
  text: string;
  updatedAt: string;
}

export interface BrowserPromptHistoryEntry {
  templateId: string;
  text: string;
  submittedAt: string;
}

export interface BrowserCommandHistoryEntry {
  id: string;
  label: string;
  shortcut?: string;
  source?: string;
  runAt: string;
}

export interface BrowserRecentWorkspace {
  path: string;
  lastSessionId: string | null;
  updatedAt: string;
}

export interface BrowserUiPreferences {
  density: BrowserDensity;
  selectedPanel: BrowserSelectedPanel;
  timeline: TimelineControlsState;
}

export interface BrowserStorageState {
  schemaVersion: number;
  promptDraft: BrowserPromptDraft | null;
  promptHistory: BrowserPromptHistoryEntry[];
  commandHistory: BrowserCommandHistoryEntry[];
  ui: BrowserUiPreferences;
  recentSessions: string[];
  recentWorkspaces: BrowserRecentWorkspace[];
  demoFixtures: boolean;
}

export interface BrowserStorageResult {
  state: BrowserStorageState;
  warnings: string[];
}

type BrowserStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const defaultState: BrowserStorageState = {
  schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
  promptDraft: null,
  promptHistory: [],
  commandHistory: [],
  ui: {
    density: "comfortable",
    selectedPanel: "timeline",
    timeline: defaultTimelineControlsState()
  },
  recentSessions: [],
  recentWorkspaces: [],
  demoFixtures: false
};

export function defaultBrowserStorageState(): BrowserStorageState {
  return structuredClone(defaultState);
}

export function loadBrowserStorage(storage: BrowserStorage | null | undefined = browserStorage()): BrowserStorageResult {
  if (!storage) {
    return { state: defaultBrowserStorageState(), warnings: [BROWSER_STORAGE_UNAVAILABLE_WARNING] };
  }

  try {
    const raw = readStoredBrowserState(storage);
    if (!raw) {
      return { state: defaultBrowserStorageState(), warnings: [] };
    }
    return normalizeBrowserStorage(JSON.parse(raw) as unknown);
  } catch {
    return {
      state: defaultBrowserStorageState(),
      warnings: [BROWSER_STORAGE_READ_WARNING]
    };
  }
}

export function saveBrowserStorage(
  state: BrowserStorageState,
  storage: BrowserStorage | null | undefined = browserStorage()
): BrowserStorageResult {
  const result = normalizeBrowserStorage(state);
  if (!storage) {
    return {
      state: result.state,
      warnings: [...result.warnings, BROWSER_STORAGE_UNAVAILABLE_WARNING]
    };
  }

  try {
    storage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, JSON.stringify(result.state));
  } catch (error) {
    return {
      state: result.state,
      warnings: [
        ...result.warnings,
        isQuotaExceededError(error) ? BROWSER_STORAGE_QUOTA_WARNING : BROWSER_STORAGE_WRITE_WARNING
      ]
    };
  }

  return result;
}

export function deleteBrowserStorage(storage: BrowserStorage | null | undefined = browserStorage()): void {
  try {
    storage?.removeItem(AGENTSCOPE_BROWSER_STORAGE_KEY);
    for (const key of AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS) {
      storage?.removeItem(key);
    }
  } catch {
    return;
  }
}

export function addRecentSession(
  state: BrowserStorageState,
  sessionId: string
): BrowserStorageState {
  return {
    ...state,
    recentSessions: normalizeRecentSessions([sessionId, ...state.recentSessions])
  };
}

export function addPromptHistory(
  state: BrowserStorageState,
  entry: Omit<BrowserPromptHistoryEntry, "submittedAt"> & { submittedAt?: string }
): BrowserStorageState {
  return {
    ...state,
    promptHistory: normalizePromptHistory([
      {
        ...entry,
        submittedAt: entry.submittedAt ?? new Date().toISOString()
      },
      ...state.promptHistory
    ])
  };
}

export function addCommandHistory(
  state: BrowserStorageState,
  entry: Omit<BrowserCommandHistoryEntry, "runAt"> & { runAt?: string }
): BrowserStorageState {
  return {
    ...state,
    commandHistory: normalizeCommandHistory([
      {
        ...entry,
        runAt: entry.runAt ?? new Date().toISOString()
      },
      ...state.commandHistory
    ])
  };
}

export function addRecentWorkspace(
  state: BrowserStorageState,
  workspace: string,
  lastSessionId: string | null = null
): BrowserStorageState {
  return {
    ...state,
    recentWorkspaces: normalizeRecentWorkspaces([
      {
        path: workspace,
        lastSessionId,
        updatedAt: new Date().toISOString()
      },
      ...state.recentWorkspaces
    ])
  };
}

export function normalizeBrowserStorage(value: unknown): BrowserStorageResult {
  const warnings: string[] = [];
  if (!isRecord(value)) {
    return {
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage schema is unsupported."]
    };
  }
  if (value.schemaVersion === 1) {
    return migrateBrowserStorageV1(value, warnings);
  }
  if (value.schemaVersion === 2) {
    return migrateBrowserStorageV2(value, warnings);
  }
  if (value.schemaVersion !== AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION) {
    return {
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage schema is unsupported."]
    };
  }

  return {
    state: {
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: normalizePromptDraft(value.promptDraft, warnings),
      promptHistory: normalizePromptHistory(value.promptHistory),
      commandHistory: normalizeCommandHistory(value.commandHistory),
      ui: normalizeUiPreferences(value.ui),
      recentSessions: normalizeRecentSessions(value.recentSessions),
      recentWorkspaces: normalizeRecentWorkspaces(value.recentWorkspaces),
      demoFixtures: value.demoFixtures === true
    },
    warnings
  };
}

export function isSecretLikeText(text: string): boolean {
  return containsSecretLikeText(text);
}

function normalizePromptDraft(value: unknown, warnings: string[]): BrowserPromptDraft | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value) || typeof value.templateId !== "string" || typeof value.text !== "string") {
    warnings.push("Prompt draft was ignored because it is malformed.");
    return null;
  }
  if (value.text.length > PROMPT_DRAFT_MAX_CHARS) {
    warnings.push("Prompt draft was not saved because it is too large.");
    return null;
  }
  if (isSecretLikeText(value.text)) {
    warnings.push("Prompt draft was not saved because it looks sensitive.");
    return null;
  }

  return {
    templateId: value.templateId,
    text: value.text,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date(0).toISOString()
  };
}

function normalizeUiPreferences(value: unknown): BrowserUiPreferences {
  const record = isRecord(value) ? value : {};
  return {
    density: record.density === "compact" ? "compact" : "comfortable",
    selectedPanel: normalizeSelectedPanel(record.selectedPanel),
    timeline: normalizeTimelineControlsState(record.timeline)
  };
}

function migrateBrowserStorageV1(
  value: Record<string, unknown>,
  warnings: string[]
): BrowserStorageResult {
  const record = isRecord(value.ui) ? value.ui : {};
  return {
    state: {
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: normalizePromptDraft(value.promptDraft, warnings),
      promptHistory: [],
      commandHistory: [],
      ui: {
        density: record.density === "compact" ? "compact" : "comfortable",
        selectedPanel: normalizeSelectedPanel(record.selectedPanel),
        timeline: defaultTimelineControlsState()
      },
      recentSessions: normalizeRecentSessions(value.recentSessions),
      recentWorkspaces: [],
      demoFixtures: value.demoFixtures === true
    },
    warnings
  };
}

function migrateBrowserStorageV2(
  value: Record<string, unknown>,
  warnings: string[]
): BrowserStorageResult {
  return {
    state: {
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: normalizePromptDraft(value.promptDraft, warnings),
      promptHistory: normalizePromptHistory(value.promptHistory),
      commandHistory: normalizeCommandHistory(value.commandHistory),
      ui: normalizeUiPreferences(value.ui),
      recentSessions: normalizeRecentSessions(value.recentSessions),
      recentWorkspaces: normalizeRecentWorkspaces(value.recentWorkspaces),
      demoFixtures: value.demoFixtures === true
    },
    warnings
  };
}

function normalizeRecentSessions(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [];
  return Array.from(new Set(
    values.filter((entry): entry is string =>
      typeof entry === "string" &&
      entry.trim().length > 0 &&
      entry.length <= 200 &&
      !isSecretLikeText(entry)
    )
  )).slice(0, RECENT_SESSIONS_LIMIT);
}

function normalizePromptHistory(value: unknown): BrowserPromptHistoryEntry[] {
  const values = Array.isArray(value) ? value : [];
  const entries: BrowserPromptHistoryEntry[] = [];
  const seen = new Set<string>();

  for (const entry of values) {
    if (!isRecord(entry) || typeof entry.templateId !== "string" || typeof entry.text !== "string") {
      continue;
    }
    if (entry.text.trim().length === 0) {
      continue;
    }
    if (entry.text.length > PROMPT_DRAFT_MAX_CHARS) {
      continue;
    }
    if (isSecretLikeText(entry.text)) {
      continue;
    }

    const templateId = normalizeBoundedText(entry.templateId, 100);
    if (!templateId) {
      continue;
    }
    const key = `${templateId}\0${entry.text}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    entries.push({
      templateId,
      text: entry.text,
      submittedAt: typeof entry.submittedAt === "string" ? entry.submittedAt : new Date(0).toISOString()
    });
    if (entries.length >= PROMPT_HISTORY_LIMIT) {
      break;
    }
  }

  return entries;
}

function normalizeCommandHistory(value: unknown): BrowserCommandHistoryEntry[] {
  const values = Array.isArray(value) ? value : [];
  const entries: BrowserCommandHistoryEntry[] = [];
  const seen = new Set<string>();

  for (const entry of values) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.label !== "string") {
      continue;
    }
    const id = normalizeBoundedText(entry.id, 160);
    const label = normalizeBoundedText(entry.label, 160);
    if (!id || !label || seen.has(id) || isSecretLikeText(id) || isSecretLikeText(label)) {
      continue;
    }
    seen.add(id);
    const shortcut = typeof entry.shortcut === "string" ? normalizeBoundedText(entry.shortcut, 80) : undefined;
    const source = typeof entry.source === "string" ? normalizeBoundedText(entry.source, 120) : undefined;
    entries.push({
      id,
      label,
      ...(shortcut ? { shortcut } : {}),
      ...(source ? { source } : {}),
      runAt: typeof entry.runAt === "string" ? entry.runAt : new Date(0).toISOString()
    });
    if (entries.length >= COMMAND_HISTORY_LIMIT) {
      break;
    }
  }

  return entries;
}

function normalizeRecentWorkspaces(value: unknown): BrowserRecentWorkspace[] {
  const values = Array.isArray(value) ? value : [];
  const entries: BrowserRecentWorkspace[] = [];
  const seen = new Set<string>();

  for (const entry of values) {
    const path = typeof entry === "string"
      ? normalizeWorkspacePath(entry)
      : isRecord(entry) && typeof entry.path === "string"
        ? normalizeWorkspacePath(entry.path)
        : null;
    if (!path || seen.has(path)) {
      continue;
    }
    seen.add(path);
    const lastSessionId = isRecord(entry) && typeof entry.lastSessionId === "string"
      ? normalizeRecentSessions([entry.lastSessionId])[0] ?? null
      : null;
    entries.push({
      path,
      lastSessionId,
      updatedAt: isRecord(entry) && typeof entry.updatedAt === "string"
        ? entry.updatedAt
        : new Date(0).toISOString()
    });
    if (entries.length >= RECENT_WORKSPACES_LIMIT) {
      break;
    }
  }

  return entries;
}

function normalizeWorkspacePath(value: string): string | null {
  const normalized = value.trim();
  if (
    normalized.length === 0 ||
    normalized.length > RECENT_WORKSPACE_MAX_CHARS ||
    normalized.includes("\0") ||
    isSecretLikeText(normalized)
  ) {
    return null;
  }
  return normalized;
}

function normalizeBoundedText(value: string, limit: number): string | null {
  const normalized = value.trim();
  if (
    normalized.length === 0 ||
    normalized.length > limit ||
    normalized.includes("\0")
  ) {
    return null;
  }
  return normalized;
}

function normalizeSelectedPanel(value: unknown): BrowserSelectedPanel {
  if (value === "mcp") {
    return "mcps";
  }
  return isSelectedPanel(value) ? value : "timeline";
}

function isSelectedPanel(value: unknown): value is BrowserSelectedPanel {
  return [
    "timeline",
    "permissions",
    "events",
    "workspace",
    "sessions",
    "templates",
    "command-palette",
    "setup-doctor",
    "theme",
    "mcps",
    "hooks",
    "plugins",
    "memory",
    "plan",
    "terminal-setup"
  ].includes(String(value));
}

function browserStorage(): BrowserStorage | undefined {
  try {
    const storage = globalThis.localStorage as BrowserStorage | undefined;
    return storage &&
      typeof storage.getItem === "function" &&
      typeof storage.setItem === "function" &&
      typeof storage.removeItem === "function"
      ? storage
      : undefined;
  } catch {
    return undefined;
  }
}

function readStoredBrowserState(storage: BrowserStorage): string | null {
  const current = storage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY);
  if (current) {
    return current;
  }
  for (const key of AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS) {
    const legacy = storage.getItem(key);
    if (legacy) {
      return legacy;
    }
  }
  return null;
}

function isQuotaExceededError(error: unknown): boolean {
  if (!isRecord(error)) {
    return false;
  }
  const name = typeof error.name === "string" ? error.name : "";
  const code = typeof error.code === "number" ? error.code : undefined;
  return name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
