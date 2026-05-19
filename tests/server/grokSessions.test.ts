import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createGrokSessionKey,
  GROK_SESSION_DISCOVERY_LIMIT,
  GROK_SESSION_DISK_ENTRY_LIMIT,
  GROK_SESSION_CHAT_HISTORY_MAX_LINES,
  GROK_SESSION_REPLAY_MAX_BYTES,
  GROK_SESSION_SIGNALS_MAX_BYTES,
  inspectGrokSessionReplay,
  validateGrokSessionReplayRequest,
  inspectGrokSessions
} from "../../server/grokSessions";

const roots: string[] = [];

describe("Grok session summary discovery", () => {
  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reads bounded summary metadata across workspaces without transcript secrets", () => {
    const home = tempHome();
    const workspace = join(home, "repo-password=workspace-secret");
    const recent = createSession(home, workspace, "recent-session", {
      summary: {
        title: "Audit password=title-secret",
        model: "grok-build",
        created_at: "2026-05-01T10:00:00.000Z",
        updated_at: "2026-05-03T10:00:00.000Z",
        message_count: 4,
        parent_session_id: "xai-parent-secret"
      },
      signals: {
        turn_count: 7,
        token_usage: {
          input_tokens: 10,
          output_tokens: 20,
          total_tokens: 30
        }
      },
      updates: "token=updates-secret"
    });
    createSession(home, join(home, "other-repo"), "older-session", {
      summary: {
        title: "Older session",
        model: "grok-light",
        createdAt: "2026-05-01T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        messageCount: 2,
        parentSessionId: "parent-safe"
      },
      signals: {
        turnCount: 1,
        usage: {
          prompt_tokens: 3,
          completion_tokens: 5,
          total: 8
        }
      }
    });

    const snapshot = inspectGrokSessions({ home });

    expect(snapshot).toMatchObject({
      schemaVersion: 1,
      root: "~/.grok/sessions",
      warnings: []
    });
    expect(snapshot.sessions.map((session) => session.sessionId)).toEqual([
      "recent-session",
      "older-session"
    ]);
    expect(snapshot.sessions[0]).toMatchObject({
      workspace: "~/repo-[redacted]",
      title: "Audit [redacted]",
      model: "grok-build",
      createdAt: "2026-05-01T10:00:00.000Z",
      updatedAt: "2026-05-03T10:00:00.000Z",
      messageCount: 4,
      parentSessionId: "[redacted]",
      turnCount: 7,
      tokenUsage: {
        input: 10,
        output: 20,
        total: 30
      },
      status: "ready",
      warnings: []
    });
    expect(snapshot.sessions[0].diskBytes).toBeGreaterThan(recent.summaryBytes);
    expect(JSON.stringify(snapshot)).not.toContain("title-secret");
    expect(JSON.stringify(snapshot)).not.toContain("workspace-secret");
    expect(JSON.stringify(snapshot)).not.toContain("updates-secret");
  });

  it("reports missing home, missing root, malformed files, and fallback metadata", () => {
    const missingHome = inspectGrokSessions({ home: "" });
    expect(missingHome).toEqual({
      schemaVersion: 1,
      root: "",
      sessions: [],
      warnings: ["Home directory is unavailable; Grok sessions cannot be inspected."]
    });

    const home = tempHome();
    expect(inspectGrokSessions({ home })).toEqual({
      schemaVersion: 1,
      root: "~/.grok/sessions",
      sessions: [],
      warnings: ["Grok sessions directory is not present."]
    });

    const encodedWorkspace = "%";
    const sessionDir = join(home, ".grok", "sessions", encodedWorkspace, "bad-session");
    mkdirSync(join(sessionDir, "summary.json"), { recursive: true });
    writeFileSync(join(sessionDir, "signals.json"), "not json");
    writeFileSync(join(sessionDir, "chat_history.jsonl"), "secret=chat-secret");

    const snapshot = inspectGrokSessions({ home });
    expect(snapshot.sessions).toHaveLength(1);
    expect(snapshot.sessions[0]).toMatchObject({
      sessionId: "bad-session",
      workspace: "%",
      title: "Untitled session",
      model: "unknown",
      messageCount: null,
      parentSessionId: null,
      turnCount: null,
      tokenUsage: null,
      status: "warning",
      warnings: [
        "Workspace path encoding could not be decoded.",
        "summary.json is not a file.",
        "signals.json could not be parsed."
      ]
    });
    expect(snapshot.sessions[0].createdAt).toMatch(/^20/);
    expect(snapshot.sessions[0].updatedAt).toMatch(/^20/);
    expect(JSON.stringify(snapshot)).not.toContain("chat-secret");
  });

  it("warns for oversized and non-object metadata and limits discovery", () => {
    const home = tempHome();
    const workspace = join(home, "bulk");
    for (let index = 0; index < GROK_SESSION_DISCOVERY_LIMIT + 1; index += 1) {
      createSession(home, workspace, `bulk-${index}`, {
        summary: {
          title: "Bulk",
          model: "grok-build",
          updated_at: new Date(Date.UTC(2026, 4, 1, 0, index)).toISOString()
        },
        signals: { total_tokens: index }
      });
    }
    const odd = createSession(home, join(home, "odd"), "odd-session", {
      summaryText: "[]",
      signalsText: JSON.stringify({ filler: "x".repeat(GROK_SESSION_SIGNALS_MAX_BYTES) })
    });
    writeFileSync(join(odd.workspaceDir, "not-a-session.txt"), "ignored");
    writeFileSync(join(home, ".grok", "sessions", "not-a-workspace.txt"), "ignored");

    const snapshot = inspectGrokSessions({ home });

    expect(snapshot.sessions).toHaveLength(GROK_SESSION_DISCOVERY_LIMIT);
    expect(snapshot.warnings).toEqual([
      `Grok session discovery was limited to ${GROK_SESSION_DISCOVERY_LIMIT} recent sessions.`
    ]);
    expect(snapshot.sessions.some((session) =>
      session.warnings.includes("summary.json did not contain a JSON object.") ||
      session.warnings.includes(`signals.json exceeds the ${GROK_SESSION_SIGNALS_MAX_BYTES} byte metadata limit.`)
    )).toBe(true);
  });

  it("keeps discovery stable when metadata files or child stats disappear", () => {
    const home = tempHome();
    const created = createSession(home, join(home, "vanishing"), "vanishing-session", {
      summary: {
        title: "Vanishing",
        model: "grok-build"
      }
    });
    writeFileSync(join(created.sessionDir, "vanished.txt"), "gone");
    const snapshot = inspectGrokSessions({ home }, {
      existsSync,
      readFileSync,
      readdirSync,
      lstatSync: (path) => {
        if (
          String(path).endsWith("vanishing-session") ||
          String(path).endsWith("summary.json") ||
          String(path).endsWith("vanished.txt")
        ) {
          throw new Error("gone");
        }
        return lstatSync(path);
      }
    });

      expect(snapshot.sessions[0]).toMatchObject({
        title: "Untitled session",
        model: "unknown",
        createdAt: "1970-01-01T00:00:00.000Z",
        updatedAt: "1970-01-01T00:00:00.000Z",
        diskBytes: 0,
        status: "ready",
        warnings: []
      });
  });

  it("ignores unreadable workspace directories during discovery", () => {
    const home = tempHome();
    const workspaceDir = join(home, ".grok", "sessions", encodeURIComponent(join(home, "private")));
    mkdirSync(workspaceDir, { recursive: true });
    chmodSync(workspaceDir, 0);

    try {
      const snapshot = inspectGrokSessions({ home });
      expect(snapshot.sessions).toEqual([]);
    } finally {
      chmodSync(workspaceDir, 0o755);
    }
  });

  it("counts disk footprint without following symlink directories and reports truncation", () => {
    const home = tempHome();
    const created = createSession(home, join(home, "huge"), "huge-session", {
      summary: {
        title: "Huge",
        model: "grok-build",
        updated_at: "2026-05-04T10:00:00.000Z",
        message_count: -1
      },
      signals: {
        turn_count: -1,
        token_usage: {}
      }
    });
    const childDir = join(created.sessionDir, "files");
    mkdirSync(childDir, { recursive: true });
    for (let index = 0; index < GROK_SESSION_DISK_ENTRY_LIMIT + 1; index += 1) {
      writeFileSync(join(childDir, `entry-${index}.txt`), "x");
    }
    symlinkSync(childDir, join(created.sessionDir, "linked-files"));

    const snapshot = inspectGrokSessions({ home });

    expect(snapshot.sessions[0]).toMatchObject({
      messageCount: null,
      turnCount: null,
      tokenUsage: null,
      status: "warning"
    });
    expect(snapshot.sessions[0].warnings).toContain(
      `Disk footprint was truncated after ${GROK_SESSION_DISK_ENTRY_LIMIT} entries.`
    );
  });

  it("truncates very long display metadata before returning it", () => {
    const home = tempHome();
    createSession(home, join(home, "long"), "long-session", {
      summary: {
        title: "x".repeat(1_000),
        model: "grok-build",
        updated_at: "2026-05-04T10:00:00.000Z"
      }
    });

    const snapshot = inspectGrokSessions({ home });

    expect(snapshot.sessions[0].title.length).toBeLessThan(1_000);
    expect(snapshot.sessions[0].title.startsWith("\"")).toBe(true);
  });

  it("replays updates, chat history, plan state, and rewind metadata with deterministic redacted events", () => {
    const home = tempHome();
    const workspace = join(home, "repo-token=replay-secret");
    const created = createSession(home, workspace, "replay-session", {
      summary: {
        title: "Replay",
        model: "grok-build",
        chat_format_version: 1
      },
      updates: [
        JSON.stringify({
          method: "session/update",
          timestamp: "2026-05-18T00:00:00.000Z",
          params: {
            sessionId: "replay-session",
            update: {
              type: "agent_message_chunk",
              text: "Hello token=message-secret"
            }
          }
        }),
        JSON.stringify({
          type: "plan",
          entries: [{ id: "step-1", text: "Inspect token=plan-secret", status: "done" }]
        }),
        JSON.stringify({
          type: "compaction_checkpoint",
          status: "completed",
          summary: "Compacted sk-replay-secret"
        }),
        JSON.stringify({
          schemaVersion: 0,
          id: "legacy-thought",
          type: "agent_thought_chunk",
          timestamp: "2026-05-18T00:00:03.000Z",
          text: "Legacy password=thought-secret"
        }),
        JSON.stringify({
          type: "new_future_update",
          value: "password=future-secret"
        })
      ].join("\n"),
      chatHistory: [
        JSON.stringify({ type: "user", content: "Prompt token=chat-secret" }),
        JSON.stringify({ type: "assistant", content: [{ text: "Answer sk-chat-secret" }], synthetic_reason: "resume" })
      ].join("\n"),
      rewindPoints: JSON.stringify({
        prompt_index: 2,
        created_at: "2026-05-18T00:01:00.000Z",
        file_snapshots: { "src/App.tsx": {} },
        after_snapshots: [{ path: "src/App.tsx" }]
      }),
      plan: {
        entries: [{ id: "ignored", text: "Plan file ignored when updates carry plan" }]
      }
    });

    const sessionKey = createGrokSessionKey(created.encodedWorkspace, "replay-session");
    const replay = inspectGrokSessionReplay({ home }, sessionKey);
    const replayAgain = inspectGrokSessionReplay({ home }, sessionKey);

    expect(replay).toMatchObject({
      schemaVersion: 1,
      sessionKey,
      sessionId: "replay-session",
      workspace: "~/repo-[redacted]",
      status: "ready",
      progress: {
        entriesRead: 5,
        eventsRead: 5,
        truncated: false
      },
      plan: {
        source: "updates.jsonl",
        entries: [{ id: "step-1", text: "Inspect [redacted]", status: "done" }]
      },
      chatHistory: [
        { role: "user", text: "Prompt [redacted]", syntheticReason: null },
        { role: "assistant", text: "Answer [redacted]", syntheticReason: "resume" }
      ],
      rewindPoints: [{
        promptIndex: 2,
        createdAt: "2026-05-18T00:01:00.000Z",
        fileSnapshotCount: 1,
        afterSnapshotCount: 1,
        status: "available"
      }],
      quarantine: [],
      warnings: []
    });
    expect(replay?.events.map((event) => event.id)).toEqual(replayAgain?.events.map((event) => event.id));
    expect(replay?.events.map((event) => event.type)).toEqual([
      "agent_message_chunk",
      "plan_updated",
      "runtime_activity",
      "agent_thought_chunk",
      "raw_acp_event"
    ]);
    expect(replay?.events[2]).toMatchObject({
      type: "runtime_activity",
      kind: "compaction",
      status: "completed",
      summary: "Compacted [redacted]"
    });
    expect(replay?.events[4]).toMatchObject({
      type: "raw_acp_event",
      payload: undefined,
      raw: undefined
    });
    expect(JSON.stringify(replay)).not.toContain("secret");
  });

  it("quarantines malformed, partial, unsupported, and corrupt replay files as recoverable states", () => {
    const home = tempHome();
    const created = createSession(home, join(home, "broken"), "broken-session", {
      summary: {
        chat_format_version: 7
      },
      updates: [
        JSON.stringify({ type: "agent_message_chunk", text: "safe" }),
        "{bad",
        JSON.stringify({
          schemaVersion: 2,
          id: "newer-event",
          type: "agent_message_chunk",
          timestamp: "2026-05-18T00:00:00.000Z",
          text: "unsupported"
        }),
        JSON.stringify({ nope: true })
      ].join("\n"),
      chatHistory: "{bad",
      rewindPoints: JSON.stringify({
        prompt_index: -1,
        created_at: "not-a-date",
        file_snapshots: [],
        after_snapshots: {}
      }),
      planText: JSON.stringify({ entries: "bad" })
    });

    const replay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(created.encodedWorkspace, "broken-session")
    );

    expect(replay).toMatchObject({
      status: "warning",
      progress: {
        entriesRead: 4,
        eventsRead: 1,
        truncated: false
      },
      warnings: expect.arrayContaining([
        "Unsupported chat history schema version 7; replay is best-effort."
      ]),
      quarantine: expect.arrayContaining([
        expect.objectContaining({ file: "updates.jsonl", line: 2, reason: expect.stringMatching(/JSON|property|token/i) }),
        expect.objectContaining({ file: "updates.jsonl", line: 3, reason: "Unsupported AgentScope replay event schema version." }),
        expect.objectContaining({ file: "updates.jsonl", line: 4, reason: "Unsupported update entry shape." }),
        expect.objectContaining({ file: "chat_history.jsonl", line: 1, reason: "Chat history entry could not be parsed." }),
        expect.objectContaining({ file: "plan.json", line: null, reason: "plan.json did not contain supported plan entries." })
      ]),
      rewindPoints: [expect.objectContaining({
        promptIndex: null,
        createdAt: null,
        status: "warning",
        warnings: ["Timestamp could not be parsed."]
      })]
    });
  });

  it("reports huge, missing, unreadable, and unmatched replay sessions without exposing contents", () => {
    const home = tempHome();
    const created = createSession(home, join(home, "huge"), "huge-replay", {
      updates: `${"x".repeat(GROK_SESSION_REPLAY_MAX_BYTES + 2)}\n`,
      chatHistory: "",
      rewindPoints: ""
    });
    const hugeReplay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(created.encodedWorkspace, "huge-replay")
    );
    expect(hugeReplay).toMatchObject({
      status: "warning",
      progress: {
        bytesRead: GROK_SESSION_REPLAY_MAX_BYTES,
        totalBytes: GROK_SESSION_REPLAY_MAX_BYTES + 3,
        entriesRead: 0,
        eventsRead: 0,
        truncated: true
      },
      quarantine: [expect.objectContaining({
        file: "updates.jsonl",
        line: null,
        reason: "updates.jsonl was truncated in the middle of a line."
      })],
      warnings: expect.arrayContaining([
        `updates.jsonl exceeded ${GROK_SESSION_REPLAY_MAX_BYTES} bytes and was partially replayed.`
      ])
    });

    const missing = createSession(home, join(home, "missing"), "missing-replay", {});
    const missingReplay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(missing.encodedWorkspace, "missing-replay")
    );
    expect(missingReplay).toMatchObject({
      status: "warning",
      events: [],
      warnings: expect.arrayContaining([
        "updates.jsonl is missing.",
        "chat_history.jsonl is missing.",
        "rewind_points.jsonl is missing."
      ])
    });
    expect(inspectGrokSessionReplay({ home }, "00000000000000000000000000000000")).toBeNull();

    const unreadableReplay = inspectGrokSessionReplay({ home }, createGrokSessionKey(created.encodedWorkspace, "huge-replay"), {
      existsSync,
      readdirSync,
      lstatSync,
      readFileSync: (path, encoding) => {
        if (String(path).endsWith("updates.jsonl")) {
          throw new Error("permission denied");
        }
        return readFileSync(path, encoding);
      }
    });
    expect(unreadableReplay?.warnings).toContain("updates.jsonl could not be read; check local file permissions.");
  });

  it("covers replay fallback shapes for plan files, chat variants, max lines, non-files, and missing roots", () => {
    expect(inspectGrokSessionReplay({ home: "" }, "0".repeat(32))).toBeNull();
    const noRoot = tempHome();
    expect(inspectGrokSessionReplay({ home: noRoot }, "0".repeat(32))).toBeNull();

    const home = tempHome();
    const planOnly = createSession(home, join(home, "plan-only"), "plan-only-session", {
      summaryText: "[]",
      updates: [
        JSON.stringify({
          schemaVersion: 0,
          id: "legacy-bad-time",
          type: "agent_message_chunk",
          timestamp: "not-a-date",
          text: "Legacy fallback timestamp"
        }),
        JSON.stringify({ method: "x.ai/session_notification", params: { notification: { type: "notification" } } }),
        JSON.stringify({ method: "session/update" })
      ].join("\n") + "\n",
      chatHistory: [
        JSON.stringify({ content: "No role" }),
        JSON.stringify({ role: "assistant", content: { text: "Object content" } }),
        JSON.stringify({ role: "tool", text: "Text fallback" }),
        JSON.stringify({ role: "empty" }),
        JSON.stringify({ role: "array", content: [{}, { text: "Array text" }] }),
        ...Array.from({ length: GROK_SESSION_CHAT_HISTORY_MAX_LINES }, (_, index) =>
          JSON.stringify({ role: "bulk", content: `Bulk ${index}` })
        )
      ].join("\n"),
      rewindPoints: [
        "{bad",
        JSON.stringify({
          promptIndex: 0,
          fileSnapshots: ["a", "b"],
          afterSnapshots: { b: true }
        })
      ].join("\n"),
      plan: {
        entries: [
          "String plan entry",
          { id: "object-plan", title: "Object plan entry", state: "pending" },
          { content: "Content plan entry" },
          { text: "Text plan entry" }
        ]
      }
    });
    mkdirSync(join(planOnly.sessionDir, "nested-updates"), { recursive: true });

    const replay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(planOnly.encodedWorkspace, "plan-only-session")
    );

    expect(replay).toMatchObject({
      status: "warning",
      plan: {
        source: "plan.json",
        entries: [
          { id: "0", text: "String plan entry" },
          { id: "object-plan", text: "Object plan entry", status: "pending" },
          { id: "2", text: "Content plan entry" },
          { id: "3", text: "Text plan entry" }
        ]
      },
      progress: {
        entriesRead: 3,
        eventsRead: 3,
        truncated: false
      },
      quarantine: expect.arrayContaining([
        expect.objectContaining({ file: "rewind_points.jsonl", line: 1, reason: "Rewind point entry could not be parsed." })
      ]),
      warnings: expect.arrayContaining([
        `chat_history.jsonl replay was limited to ${GROK_SESSION_CHAT_HISTORY_MAX_LINES} entries.`
      ])
    });
    expect(replay?.events[0]).toMatchObject({
      timestamp: "1970-01-01T00:00:00.001Z",
      text: "Legacy fallback timestamp"
    });
    expect(replay?.chatHistory).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: "unknown", text: "No role" }),
      expect.objectContaining({ role: "assistant", text: "Object content" }),
      expect.objectContaining({ role: "tool", text: "Text fallback" }),
      expect.objectContaining({ role: "empty", text: "" }),
      expect.objectContaining({ role: "array", text: "Array text" })
    ]));
    expect(replay?.rewindPoints).toEqual([
      expect.objectContaining({
        promptIndex: 0,
        createdAt: null,
        fileSnapshotCount: 2,
        afterSnapshotCount: 1
      })
    ]);

    const nonFile = createSession(home, join(home, "non-file"), "non-file-session", {});
    mkdirSync(join(nonFile.sessionDir, "updates.jsonl"));
    const nonFileReplay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(nonFile.encodedWorkspace, "non-file-session")
    );
    expect(nonFileReplay?.warnings).toContain("updates.jsonl is not a file.");
  });

  it("validates strict replay request bodies", () => {
    expect(validateGrokSessionReplayRequest({ sessionKey: "a".repeat(32) })).toEqual({
      ok: true,
      sessionKey: "a".repeat(32)
    });
    expect(validateGrokSessionReplayRequest(null)).toEqual({
      ok: false,
      error: "Grok session replay request has an unsupported shape."
    });
    expect(validateGrokSessionReplayRequest({ sessionKey: "nope" })).toEqual({
      ok: false,
      error: "Grok session replay requires a valid sessionKey."
    });
    expect(validateGrokSessionReplayRequest({ sessionKey: "a".repeat(32), extra: true })).toEqual({
      ok: false,
      error: "Grok session replay request has an unsupported shape."
    });
  });
});

function tempHome(): string {
  const root = mkdtempSync(join(tmpdir(), "agentscope-grok-sessions-"));
  roots.push(root);
  mkdirSync(root, { recursive: true });
  return root;
}

function createSession(
  home: string,
  workspace: string,
  sessionId: string,
  options: {
    summary?: Record<string, unknown>;
    signals?: Record<string, unknown>;
    summaryText?: string;
    signalsText?: string;
    updates?: string;
    chatHistory?: string;
    rewindPoints?: string;
    plan?: Record<string, unknown>;
    planText?: string;
  }
): { encodedWorkspace: string; workspaceDir: string; sessionDir: string; summaryBytes: number } {
  const encodedWorkspace = encodeURIComponent(workspace);
  const workspaceDir = join(home, ".grok", "sessions", encodedWorkspace);
  const sessionDir = join(workspaceDir, sessionId);
  mkdirSync(sessionDir, { recursive: true });
  const summary = options.summaryText ?? JSON.stringify(options.summary ?? {}, null, 2);
  writeFileSync(join(sessionDir, "summary.json"), summary);
  if (options.signals || options.signalsText) {
    writeFileSync(join(sessionDir, "signals.json"), options.signalsText ?? JSON.stringify(options.signals, null, 2));
  }
  if (options.updates) {
    writeFileSync(join(sessionDir, "updates.jsonl"), options.updates);
  }
  if (options.chatHistory !== undefined) {
    writeFileSync(join(sessionDir, "chat_history.jsonl"), options.chatHistory);
  }
  if (options.rewindPoints !== undefined) {
    writeFileSync(join(sessionDir, "rewind_points.jsonl"), options.rewindPoints);
  }
  if (options.plan || options.planText) {
    writeFileSync(join(sessionDir, "plan.json"), options.planText ?? JSON.stringify(options.plan, null, 2));
  }
  return { encodedWorkspace, workspaceDir, sessionDir, summaryBytes: Buffer.byteLength(summary, "utf8") };
}
