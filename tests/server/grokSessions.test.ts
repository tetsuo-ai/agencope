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
  GROK_SESSION_DISCOVERY_LIMIT,
  GROK_SESSION_DISK_ENTRY_LIMIT,
  GROK_SESSION_SIGNALS_MAX_BYTES,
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
  }
): { workspaceDir: string; sessionDir: string; summaryBytes: number } {
  const workspaceDir = join(home, ".grok", "sessions", encodeURIComponent(workspace));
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
  return { workspaceDir, sessionDir, summaryBytes: Buffer.byteLength(summary, "utf8") };
}
