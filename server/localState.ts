import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { join } from "node:path";
import type { AgentScopeEvent, SessionMetadata } from "../src/lib/events";
import { sanitizeForDisplay } from "./config";

export const AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION = 2;
export const AGENTSCOPE_LOCAL_STATE_DIR = ".agentscope";
export const AGENTSCOPE_LOCAL_STATE_FILE = "state.json";
export const AGENTSCOPE_LOCAL_STATE_BACKUP_DIR = "backups";
export const LOCAL_STATE_RECENT_SESSION_LIMIT = 50;
export const LOCAL_STATE_REPLAY_EVENT_LIMIT = 500;

export interface LocalStateRetentionPolicy {
  maxRecentSessions: number;
  maxReplayEvents: number;
}

export interface LocalStateSessionRecord {
  sessionId: string;
  workspace: string;
  updatedAt: string;
  loadedFromEnv?: boolean;
  model?: string;
}

export interface LocalStateWorkspaceSessionIndex {
  workspace: string;
  sessionCount: number;
  latestUpdatedAt: string;
  sessionIds: string[];
}

export interface LocalStateSessionIndex {
  updatedAt: string;
  totalSessions: number;
  workspaces: LocalStateWorkspaceSessionIndex[];
}

export interface LocalStatePrivacyControls {
  scope: "workspace";
  stateDirectory: string;
  rawPayloads: "disabled";
  clearHistory: "recent-sessions-and-replay-events";
}

export interface LocalStateReplayEvent {
  id: string;
  type: string;
  timestamp: string;
  sequence?: number;
  correlationId?: string;
  parentId?: string;
  targetClientId?: string;
  source?: string;
  event: unknown;
}

export interface AgentScopeLocalState {
  schemaVersion: number;
  updatedAt: string;
  retention: LocalStateRetentionPolicy;
  sessionIndex: LocalStateSessionIndex;
  privacy: LocalStatePrivacyControls;
  recentSessions: LocalStateSessionRecord[];
  replayEvents: LocalStateReplayEvent[];
}

export interface LocalStateResult {
  state: AgentScopeLocalState;
  warnings: string[];
  backupPath?: string;
}

interface LocalStateStoreOptions {
  workspace: string;
  enabled: boolean;
  now?: () => string;
}

export class LocalStateStore {
  private readonly now: () => string;

  constructor(private readonly options: LocalStateStoreOptions) {
    this.now = options.now ?? (() => new Date().toISOString());
  }

  enabled(): boolean {
    return this.options.enabled;
  }

  paths(): { dir: string; file: string; backups: string } {
    const dir = join(this.options.workspace, AGENTSCOPE_LOCAL_STATE_DIR);
    return {
      dir,
      file: join(dir, AGENTSCOPE_LOCAL_STATE_FILE),
      backups: join(dir, AGENTSCOPE_LOCAL_STATE_BACKUP_DIR)
    };
  }

  load(): LocalStateResult {
    if (!this.options.enabled) {
      return { state: defaultLocalState(this.now()), warnings: [] };
    }

    const { file } = this.paths();
    if (!existsSync(file)) {
      return { state: defaultLocalState(this.now()), warnings: [] };
    }

    try {
      return normalizeLocalState(JSON.parse(readFileSync(file, "utf8")) as unknown, this.now());
    } catch {
      const backupPath = this.backupCorruptState();
      const state = defaultLocalState(this.now());
      this.save(state);
      return {
        state,
        warnings: ["Local AgentScope state was corrupt and has been reset."],
        backupPath
      };
    }
  }

  save(state: AgentScopeLocalState): LocalStateResult {
    const normalized = normalizeLocalState(state, this.now());
    const timestamp = this.now();
    const nextState = withDerivedLocalState({
      ...normalized.state,
      updatedAt: timestamp
    });
    if (!this.options.enabled) {
      return { ...normalized, state: nextState };
    }

    const { dir, file } = this.paths();
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, `${JSON.stringify(nextState, null, 2)}\n`);
    return { ...normalized, state: nextState };
  }

  recordSession(session: SessionMetadata): LocalStateResult {
    const loaded = this.load();
    const record = sessionRecord(session, this.now());
    return this.save({
      ...loaded.state,
      recentSessions: retainSessions([
        record,
        ...loaded.state.recentSessions
      ], loaded.state.retention.maxRecentSessions)
    });
  }

  recordEvent(event: AgentScopeEvent): LocalStateResult {
    const loaded = this.load();
    return this.save({
      ...loaded.state,
      replayEvents: retainEvents([
        ...loaded.state.replayEvents,
        eventRecord(event)
      ], loaded.state.retention.maxReplayEvents)
    });
  }

  clearHistory(): LocalStateResult {
    const loaded = this.load();
    return this.save({
      ...loaded.state,
      recentSessions: [],
      replayEvents: []
    });
  }

  exportState(): string {
    return `${JSON.stringify(this.load().state, null, 2)}\n`;
  }

  backup(label = "manual"): LocalStateResult {
    const loaded = this.load();
    if (!this.options.enabled) {
      return loaded;
    }

    const backupPath = this.backupPath(label);
    mkdirSync(this.paths().backups, { recursive: true });
    writeFileSync(backupPath, this.exportState());
    return { ...loaded, backupPath };
  }

  deleteAll(): void {
    if (!this.options.enabled) {
      return;
    }
    rmSync(this.paths().dir, { recursive: true, force: true });
  }

  private backupCorruptState(): string | undefined {
    const { file, backups } = this.paths();
    const backupPath = this.backupPath("corrupt");
    mkdirSync(backups, { recursive: true });
    copyFileSync(file, backupPath);
    return backupPath;
  }

  private backupPath(label: string): string {
    const safeLabel = label.replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "") || "backup";
    const safeTime = this.now().replace(/[^0-9a-z]+/gi, "-").replace(/^-+|-+$/g, "");
    return join(this.paths().backups, `${safeLabel}-${safeTime}.json`);
  }
}

export function defaultLocalState(now = new Date().toISOString()): AgentScopeLocalState {
  return withDerivedLocalState({
    schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
    updatedAt: now,
    retention: {
      maxRecentSessions: LOCAL_STATE_RECENT_SESSION_LIMIT,
      maxReplayEvents: LOCAL_STATE_REPLAY_EVENT_LIMIT
    },
    recentSessions: [],
    replayEvents: []
  });
}

export function normalizeLocalState(value: unknown, now = new Date().toISOString()): LocalStateResult {
  if (!isRecord(value)) {
    return {
      state: defaultLocalState(now),
      warnings: ["Local AgentScope state was not an object."]
    };
  }

  if (value.schemaVersion === 0) {
    return migrateLegacyState(value, now);
  }

  if (value.schemaVersion === 1) {
    return migrateVersionOneState(value, now);
  }

  if (value.schemaVersion !== AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION) {
    return {
      state: defaultLocalState(now),
      warnings: ["Local AgentScope state schema is unsupported."]
    };
  }

  const retention = retentionPolicy(value.retention);
  return {
    state: withDerivedLocalState({
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : now,
      retention,
      recentSessions: retainSessions(normalizeSessions(value.recentSessions, now), retention.maxRecentSessions),
      replayEvents: retainEvents(normalizeEvents(value.replayEvents), retention.maxReplayEvents)
    }),
    warnings: []
  };
}

function migrateLegacyState(value: Record<string, unknown>, now: string): LocalStateResult {
  const retention = defaultLocalState(now).retention;
  const sessions = Array.isArray(value.sessions)
    ? value.sessions.map((session) => {
        const record = isRecord(session) ? session : {};
        return {
          sessionId: String(record.id ?? ""),
          workspace: String(record.cwd ?? ""),
          updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : now
        };
      })
    : [];
  return {
    state: withDerivedLocalState({
      ...defaultLocalState(now),
      recentSessions: retainSessions(sessions, retention.maxRecentSessions),
      replayEvents: retainEvents(normalizeEvents(value.events), retention.maxReplayEvents)
    }),
    warnings: ["Local AgentScope state was migrated from schema version 0."]
  };
}

function migrateVersionOneState(value: Record<string, unknown>, now: string): LocalStateResult {
  const retention = retentionPolicy(value.retention);
  return {
    state: withDerivedLocalState({
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : now,
      retention,
      recentSessions: retainSessions(normalizeSessions(value.recentSessions, now), retention.maxRecentSessions),
      replayEvents: retainEvents(normalizeEvents(value.replayEvents), retention.maxReplayEvents)
    }),
    warnings: ["Local AgentScope state was migrated from schema version 1."]
  };
}

function sessionRecord(session: SessionMetadata, now: string): LocalStateSessionRecord {
  return {
    sessionId: session.sessionId ?? "",
    workspace: session.workspace,
    updatedAt: session.createdAt ?? now,
    loadedFromEnv: session.loadedFromEnv,
    model: session.model
  };
}

function eventRecord(event: AgentScopeEvent): LocalStateReplayEvent {
  return {
    id: event.id,
    type: event.type,
    timestamp: event.timestamp,
    sequence: event.sequence,
    correlationId: event.correlationId,
    parentId: event.parentId,
    targetClientId: event.targetClientId,
    source: event.source,
    event: sanitizeForDisplay(event)
  };
}

function retentionPolicy(value: unknown): LocalStateRetentionPolicy {
  const record = isRecord(value) ? value : {};
  return {
    maxRecentSessions: boundedInteger(
      record.maxRecentSessions,
      LOCAL_STATE_RECENT_SESSION_LIMIT,
      LOCAL_STATE_RECENT_SESSION_LIMIT
    ),
    maxReplayEvents: boundedInteger(
      record.maxReplayEvents,
      LOCAL_STATE_REPLAY_EVENT_LIMIT,
      LOCAL_STATE_REPLAY_EVENT_LIMIT
    )
  };
}

function boundedInteger(value: unknown, fallback: number, max: number): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= max
    ? value
    : fallback;
}

function normalizeSessions(value: unknown, now: string): LocalStateSessionRecord[] {
  const sessions = Array.isArray(value) ? value : [];
  return sessions
    .map((entry) => {
      const record = isRecord(entry) ? entry : {};
      return {
        sessionId: typeof record.sessionId === "string" ? record.sessionId.trim() : "",
        workspace: typeof record.workspace === "string" ? record.workspace : "",
        updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : now,
        loadedFromEnv: record.loadedFromEnv === true,
        model: typeof record.model === "string" ? record.model : undefined
      };
    })
    .filter((session) => session.sessionId.length > 0 && session.workspace.length > 0);
}

function retainSessions(
  sessions: LocalStateSessionRecord[],
  limit: number
): LocalStateSessionRecord[] {
  const seen = new Set<string>();
  return sessions
    .filter((session) => {
      const key = `${session.sessionId}\0${session.workspace}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return session.sessionId.length > 0 && session.workspace.length > 0;
    })
    .slice(0, limit);
}

function normalizeEvents(value: unknown): LocalStateReplayEvent[] {
  const events = Array.isArray(value) ? value : [];
  return events
    .map((entry) => {
      const record = isRecord(entry) ? entry : {};
      return {
        id: typeof record.id === "string" ? record.id : "",
        type: typeof record.type === "string" ? record.type : "",
        timestamp: typeof record.timestamp === "string" ? record.timestamp : "",
        sequence: typeof record.sequence === "number" ? record.sequence : undefined,
        correlationId: typeof record.correlationId === "string" ? record.correlationId : undefined,
        parentId: typeof record.parentId === "string" ? record.parentId : undefined,
        targetClientId: typeof record.targetClientId === "string" ? record.targetClientId : undefined,
        source: typeof record.source === "string" ? record.source : undefined,
        event: sanitizeForDisplay(record.event)
      };
    })
    .filter((event) => event.id.length > 0 && event.type.length > 0 && event.timestamp.length > 0);
}

function retainEvents(events: LocalStateReplayEvent[], limit: number): LocalStateReplayEvent[] {
  return events.slice(Math.max(0, events.length - limit));
}

function withDerivedLocalState(
  state: Omit<AgentScopeLocalState, "sessionIndex" | "privacy">
): AgentScopeLocalState {
  return {
    ...state,
    schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
    sessionIndex: buildSessionIndex(state.recentSessions, state.updatedAt),
    privacy: {
      scope: "workspace",
      stateDirectory: AGENTSCOPE_LOCAL_STATE_DIR,
      rawPayloads: "disabled",
      clearHistory: "recent-sessions-and-replay-events"
    }
  };
}

function buildSessionIndex(
  sessions: LocalStateSessionRecord[],
  updatedAt: string
): LocalStateSessionIndex {
  const workspaces = new Map<string, LocalStateWorkspaceSessionIndex>();
  for (const session of sessions) {
    const entry = workspaces.get(session.workspace) ?? {
      workspace: session.workspace,
      sessionCount: 0,
      latestUpdatedAt: session.updatedAt,
      sessionIds: []
    };
    entry.sessionCount += 1;
    if (entry.latestUpdatedAt < session.updatedAt) {
      entry.latestUpdatedAt = session.updatedAt;
    }
    entry.sessionIds.push(session.sessionId);
    workspaces.set(session.workspace, entry);
  }

  return {
    updatedAt,
    totalSessions: sessions.length,
    workspaces: [...workspaces.values()].sort((left, right) =>
      right.latestUpdatedAt.localeCompare(left.latestUpdatedAt) ||
      left.workspace.localeCompare(right.workspace)
    )
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
