import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentScopeEvent } from "../../src/lib/events";
import {
  AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
  LOCAL_STATE_REPLAY_EVENT_LIMIT,
  LOCAL_STATE_RECENT_SESSION_LIMIT,
  LocalStateStore,
  defaultLocalState,
  normalizeLocalState
} from "../../server/localState";

const workspaces: string[] = [];
const now = () => "2026-05-18T00:00:00.000Z";

describe("local state store", () => {
  afterEach(() => {
    for (const workspace of workspaces.splice(0)) {
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("stays inert when disabled and exposes deterministic defaults", () => {
    const workspace = tempWorkspace();
    const store = new LocalStateStore({ workspace, enabled: false, now });

    expect(store.enabled()).toBe(false);
    expect(store.load()).toEqual({ state: defaultLocalState(now()), warnings: [] });
    expect(store.save(defaultLocalState(now()))).toEqual({ state: defaultLocalState(now()), warnings: [] });
    expect(store.backup("manual")).toEqual({ state: defaultLocalState(now()), warnings: [] });
    expect(store.exportState()).toContain('"schemaVersion": 2');
    store.deleteAll();
    expect(existsSync(store.paths().dir)).toBe(false);
  });

  it("saves, loads, exports, backs up, and safely deletes current state", () => {
    const workspace = tempWorkspace();
    const store = new LocalStateStore({ workspace, enabled: true, now });

    expect(store.load()).toEqual({ state: defaultLocalState(now()), warnings: [] });
    store.recordSession({
      sessionId: "session-1",
      workspace,
      createdAt: "2026-05-18T00:00:01.000Z",
      loadedFromEnv: true,
      model: "grok-build"
    });
    store.recordEvent(event({
      sequence: 1,
      correlationId: "turn-1",
      parentId: "parent-1",
      targetClientId: "client-1",
      source: "acp",
      raw: { api_key: "sk-secret" }
    }));
    const loaded = store.load();

    expect(loaded.state.recentSessions).toEqual([
      {
        sessionId: "session-1",
        workspace,
        updatedAt: "2026-05-18T00:00:01.000Z",
        loadedFromEnv: true,
        model: "grok-build"
      }
    ]);
    expect(loaded.state.sessionIndex).toEqual({
      updatedAt: now(),
      totalSessions: 1,
      workspaces: [
        {
          workspace,
          sessionCount: 1,
          latestUpdatedAt: "2026-05-18T00:00:01.000Z",
          sessionIds: ["session-1"]
        }
      ]
    });
    expect(loaded.state.privacy).toEqual({
      scope: "workspace",
      stateDirectory: ".agentscope",
      rawPayloads: "disabled",
      clearHistory: "recent-sessions-and-replay-events"
    });
    expect(JSON.stringify(loaded.state.replayEvents[0].event)).not.toContain("sk-secret");
    expect(store.exportState()).toContain("session-1");

    const backup = store.backup("manual backup");
    expect(backup.backupPath).toContain("manual-backup");
    expect(existsSync(backup.backupPath as string)).toBe(true);
    expect(store.backup("!!!").backupPath).toContain("backup-2026");

    const cleared = store.clearHistory();
    expect(cleared.state.recentSessions).toEqual([]);
    expect(cleared.state.replayEvents).toEqual([]);
    expect(cleared.state.sessionIndex.totalSessions).toBe(0);
    expect(existsSync(store.paths().dir)).toBe(true);
    expect(existsSync(store.paths().backups)).toBe(true);

    store.deleteAll();
    expect(existsSync(store.paths().dir)).toBe(false);
  });

  it("normalizes, deduplicates, and retains bounded current state", () => {
    const manySessions = Array.from({ length: LOCAL_STATE_RECENT_SESSION_LIMIT + 2 }, (_item, index) => ({
      sessionId: `session-${index}`,
      workspace: "/repo",
      updatedAt: "now",
      loadedFromEnv: index === 0,
      model: index === 0 ? "grok" : 1
    }));
    const manyEvents = Array.from({ length: LOCAL_STATE_REPLAY_EVENT_LIMIT + 2 }, (_item, index) => ({
      id: `event-${index}`,
      type: "agent_message_chunk",
      timestamp: "now",
      sequence: index,
      correlationId: index === 0 ? "turn" : 1,
      parentId: index === 0 ? "parent" : 1,
      targetClientId: index === 0 ? "client" : 1,
      source: index === 0 ? "acp" : 1,
      event: { token: "sk-secret", text: "safe" }
    }));

    const result = normalizeLocalState({
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      updatedAt: 1,
      retention: {
        maxRecentSessions: 2,
        maxReplayEvents: 2
      },
      recentSessions: [
        manySessions[0],
        manySessions[0],
        { sessionId: "   ", workspace: "/repo" },
        null,
        ...manySessions.slice(1)
      ],
      replayEvents: [
        { id: "", type: "agent_message_chunk", timestamp: "now" },
        null,
        ...manyEvents
      ]
    }, now());

    expect(result.warnings).toEqual([]);
    expect(result.state.updatedAt).toBe(now());
    expect(result.state.retention).toEqual({ maxRecentSessions: 2, maxReplayEvents: 2 });
    expect(result.state.recentSessions).toHaveLength(2);
    expect(result.state.recentSessions[0]).toMatchObject({
      sessionId: "session-0",
      loadedFromEnv: true,
      model: "grok"
    });
    expect(result.state.sessionIndex).toMatchObject({
      updatedAt: now(),
      totalSessions: 2,
      workspaces: [
        {
          workspace: "/repo",
          sessionCount: 2,
          latestUpdatedAt: "now",
          sessionIds: ["session-0", "session-1"]
        }
      ]
    });
    expect(result.state.privacy.rawPayloads).toBe("disabled");
    expect(result.state.replayEvents).toHaveLength(2);
    expect(result.state.replayEvents[0].id).toBe(`event-${LOCAL_STATE_REPLAY_EVENT_LIMIT}`);
    expect(JSON.stringify(result.state.replayEvents)).not.toContain("sk-secret");
  });

  it("migrates legacy state and rejects unsupported shapes", () => {
    expect(normalizeLocalState(null, now())).toEqual({
      state: defaultLocalState(now()),
      warnings: ["Local AgentScope state was not an object."]
    });
    expect(normalizeLocalState({ schemaVersion: 99 }, now())).toEqual({
      state: defaultLocalState(now()),
      warnings: ["Local AgentScope state schema is unsupported."]
    });
    expect(normalizeLocalState({
      schemaVersion: 0,
      sessions: [
        { id: "legacy-session", cwd: "/repo", updatedAt: "legacy-time" },
        null
      ],
      events: [
        {
          id: "legacy-event",
          type: "agent_message_chunk",
          timestamp: "legacy-time",
          event: { password: "secret" }
        }
      ]
    }, now())).toMatchObject({
      state: {
        recentSessions: [
          { sessionId: "legacy-session", workspace: "/repo", updatedAt: "legacy-time" }
        ],
        replayEvents: [
          { id: "legacy-event", type: "agent_message_chunk", timestamp: "legacy-time" }
        ]
      },
      warnings: ["Local AgentScope state was migrated from schema version 0."]
    });
    expect(normalizeLocalState({ schemaVersion: 0 }, now()).state).toMatchObject({
      recentSessions: [],
      replayEvents: []
    });
    expect(normalizeLocalState({
      schemaVersion: 1,
      updatedAt: "v1-time",
      retention: {
        maxRecentSessions: 2,
        maxReplayEvents: 2
      },
      recentSessions: [
        { sessionId: "v1-session", workspace: "/repo", updatedAt: "v1-session-time" }
      ],
      replayEvents: [
        { id: "v1-event", type: "agent_message_chunk", timestamp: "v1-event-time", event: {} }
      ]
    }, now())).toMatchObject({
      state: {
        schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
        sessionIndex: {
          totalSessions: 1,
          workspaces: [{ workspace: "/repo", sessionIds: ["v1-session"] }]
        }
      },
      warnings: ["Local AgentScope state was migrated from schema version 1."]
    });
    expect(normalizeLocalState({
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      retention: {
        maxRecentSessions: -1,
        maxReplayEvents: LOCAL_STATE_REPLAY_EVENT_LIMIT + 1
      },
      recentSessions: "bad",
      replayEvents: "bad"
    }, now()).state.retention).toEqual({
      maxRecentSessions: LOCAL_STATE_RECENT_SESSION_LIMIT,
      maxReplayEvents: LOCAL_STATE_REPLAY_EVENT_LIMIT
    });
    expect(normalizeLocalState({
      schemaVersion: AGENTSCOPE_LOCAL_STATE_SCHEMA_VERSION,
      recentSessions: [],
      replayEvents: []
    }, now()).state.retention).toEqual({
      maxRecentSessions: LOCAL_STATE_RECENT_SESSION_LIMIT,
      maxReplayEvents: LOCAL_STATE_REPLAY_EVENT_LIMIT
    });
    const workspace = tempWorkspace();
    const store = new LocalStateStore({ workspace, enabled: true, now });
    store.recordSession({ sessionId: null, workspace });
    expect(store.load().state.recentSessions).toEqual([]);
  });

  it("backs up corrupt state before reset", () => {
    const workspace = tempWorkspace();
    const store = new LocalStateStore({ workspace, enabled: true, now });
    const { dir, file } = store.paths();
    store.save(defaultLocalState(now()));
    writeFileSync(file, "{", { flag: "w" });

    const loaded = store.load();

    expect(loaded).toMatchObject({
      state: defaultLocalState(now()),
      warnings: ["Local AgentScope state was corrupt and has been reset."]
    });
    expect(loaded.backupPath).toContain("corrupt");
    expect(readFileSync(loaded.backupPath as string, "utf8")).toBe("{");
    expect(existsSync(dir)).toBe(true);
  });
});

function tempWorkspace(): string {
  const workspace = mkdtempSync(join(tmpdir(), "agentscope-local-state-"));
  workspaces.push(workspace);
  return workspace;
}

function event(overrides: Partial<AgentScopeEvent> = {}): AgentScopeEvent {
  return {
    id: "event-1",
    type: "agent_message_chunk",
    timestamp: "2026-05-18T00:00:02.000Z",
    text: "hello",
    ...overrides
  } as AgentScopeEvent;
}
