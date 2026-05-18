export const AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION = 1;
export const AGENTSCOPE_BROWSER_STORAGE_KEY = "agentscope.browserState.v1";
export const PROMPT_DRAFT_MAX_CHARS = 4_000;
export const RECENT_SESSIONS_LIMIT = 10;

export type BrowserDensity = "comfortable" | "compact";
export type BrowserSelectedPanel = "timeline" | "permissions" | "mcp" | "memory" | "events";

export interface BrowserPromptDraft {
  templateId: string;
  text: string;
  updatedAt: string;
}

export interface BrowserUiPreferences {
  density: BrowserDensity;
  selectedPanel: BrowserSelectedPanel;
}

export interface BrowserStorageState {
  schemaVersion: number;
  promptDraft: BrowserPromptDraft | null;
  ui: BrowserUiPreferences;
  recentSessions: string[];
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
  ui: {
    density: "comfortable",
    selectedPanel: "timeline"
  },
  recentSessions: [],
  demoFixtures: false
};

export function defaultBrowserStorageState(): BrowserStorageState {
  return structuredClone(defaultState);
}

export function loadBrowserStorage(storage: BrowserStorage | null | undefined = browserStorage()): BrowserStorageResult {
  if (!storage) {
    return { state: defaultBrowserStorageState(), warnings: [] };
  }

  try {
    const raw = storage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY);
    if (!raw) {
      return { state: defaultBrowserStorageState(), warnings: [] };
    }
    return normalizeBrowserStorage(JSON.parse(raw) as unknown);
  } catch {
    return {
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage could not be read."]
    };
  }
}

export function saveBrowserStorage(
  state: BrowserStorageState,
  storage: BrowserStorage | null | undefined = browserStorage()
): BrowserStorageResult {
  const result = normalizeBrowserStorage(state);
  if (!storage) {
    return result;
  }

  try {
    storage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, JSON.stringify(result.state));
  } catch {
    return {
      state: result.state,
      warnings: [...result.warnings, "Browser storage could not be written."]
    };
  }

  return result;
}

export function deleteBrowserStorage(storage: BrowserStorage | null | undefined = browserStorage()): void {
  try {
    storage?.removeItem(AGENTSCOPE_BROWSER_STORAGE_KEY);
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

export function normalizeBrowserStorage(value: unknown): BrowserStorageResult {
  const warnings: string[] = [];
  if (!isRecord(value) || value.schemaVersion !== AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION) {
    return {
      state: defaultBrowserStorageState(),
      warnings: ["Browser storage schema is unsupported."]
    };
  }

  return {
    state: {
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: normalizePromptDraft(value.promptDraft, warnings),
      ui: normalizeUiPreferences(value.ui),
      recentSessions: normalizeRecentSessions(value.recentSessions),
      demoFixtures: value.demoFixtures === true
    },
    warnings
  };
}

export function isSecretLikeText(text: string): boolean {
  return /(?:sk-|xai-|Bearer\s+|api[_-]?key\s*[:=]|authorization\s*[:=]|password\s*[:=]|token\s*[:=])/i.test(text);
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
    selectedPanel: isSelectedPanel(record.selectedPanel) ? record.selectedPanel : "timeline"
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

function isSelectedPanel(value: unknown): value is BrowserSelectedPanel {
  return ["timeline", "permissions", "mcp", "memory", "events"].includes(String(value));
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
