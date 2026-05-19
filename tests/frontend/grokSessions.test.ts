import { describe, expect, it, vi } from "vitest";
import {
  fetchGrokSessionReplaySnapshot,
  fetchGrokSessionsSnapshot,
  validateGrokSessionReplayApiResponse,
  validateGrokSessionsApiResponse
} from "../../src/lib/grokSessions";

describe("Grok sessions browser client", () => {
  it("validates complete Grok session snapshots", () => {
    expect(validateGrokSessionsApiResponse(grokSessionsResponse())).toEqual({
      ok: true,
      snapshot: grokSessionsResponse()
    });
  });

  it("validates complete Grok session replay snapshots", () => {
    expect(validateGrokSessionReplayApiResponse(grokSessionReplayResponse())).toEqual({
      ok: true,
      snapshot: grokSessionReplayResponse()
    });
  });

  it("fails closed for malformed Grok session responses", () => {
    const valid = grokSessionsResponse();
    const cases: Array<[unknown, string]> = [
      [null, "Grok sessions response has an unsupported shape."],
      [{ ...valid, extra: true }, "Grok sessions response has an unsupported shape."],
      [{ ...valid, schemaVersion: 2 }, "Grok sessions response schema is unsupported."],
      [{ ...valid, root: 1 }, "Grok sessions response fields are malformed."],
      [{ ...valid, warnings: [1] }, "Grok sessions response fields are malformed."],
      [{ ...valid, sessions: "bad" }, "Grok sessions response fields are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], extra: true }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], sessionKey: 1 }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], sessionId: 1 }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], messageCount: "1" }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], parentSessionId: 1 }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], tokenUsage: { input: 1, extra: 2 } }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], tokenUsage: { input: "1" } }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], status: "unknown" }] }, "Grok sessions summaries are malformed."],
      [{ ...valid, sessions: [{ ...valid.sessions[0], warnings: [1] }] }, "Grok sessions summaries are malformed."]
    ];

    for (const [payload, error] of cases) {
      expect(validateGrokSessionsApiResponse(payload)).toEqual({ ok: false, error });
    }
  });

  it("fails closed for malformed Grok session replay responses", () => {
    const valid = grokSessionReplayResponse();
    const cases: Array<[unknown, string]> = [
      [null, "Grok session replay response has an unsupported shape."],
      [{ ...valid, extra: true }, "Grok session replay response has an unsupported shape."],
      [{ ...valid, schemaVersion: 2 }, "Grok session replay response schema is unsupported."],
      [{ ...valid, sessionKey: 1 }, "Grok session replay response fields are malformed."],
      [{ ...valid, status: "bad" }, "Grok session replay response fields are malformed."],
      [{ ...valid, events: [{ ...valid.events[0], id: 1 }] }, "Grok session replay events are malformed."],
      [{ ...valid, chatHistory: [{ ...valid.chatHistory[0], line: "1" }] }, "Grok session replay metadata is malformed."],
      [{ ...valid, plan: { source: "bad", entries: [] } }, "Grok session replay response fields are malformed."],
      [{ ...valid, plan: { source: "updates.jsonl", entries: [{ id: 1, text: "x" }] } }, "Grok session replay response fields are malformed."],
      [{ ...valid, rewindPoints: [{ ...valid.rewindPoints[0], status: "bad" }] }, "Grok session replay metadata is malformed."],
      [{ ...valid, progress: { ...valid.progress, truncated: "no" } }, "Grok session replay response fields are malformed."],
      [{ ...valid, quarantine: [{ ...valid.quarantine[0], file: "bad" }] }, "Grok session replay quarantine is malformed."],
      [{ ...valid, warnings: [1] }, "Grok session replay response fields are malformed."]
    ];

    for (const [payload, error] of cases) {
      expect(validateGrokSessionReplayApiResponse(payload)).toEqual({ ok: false, error });
    }
  });

  it("fetches Grok sessions through the local API and surfaces failures", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(grokSessionsResponse()));

    await expect(fetchGrokSessionsSnapshot(fetchImpl, "ws://127.0.0.1:6179/ws"))
      .resolves.toEqual(grokSessionsResponse());
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:6179/api/grok-sessions", {
      headers: { accept: "application/json" }
    });

    await expect(fetchGrokSessionsSnapshot(
      vi.fn().mockResolvedValue(new Response("bad", { status: 500 }))
    )).rejects.toThrow("Grok sessions request failed with HTTP 500.");
    await expect(fetchGrokSessionsSnapshot(
      vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 2 }))
    )).rejects.toThrow("Grok sessions response schema is unsupported.");
  });

  it("fetches Grok session replay through the local API and surfaces failures", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(grokSessionReplayResponse()));

    await expect(fetchGrokSessionReplaySnapshot(
      "11111111111111111111111111111111",
      fetchImpl,
      "ws://127.0.0.1:6179/ws"
    )).resolves.toEqual(grokSessionReplayResponse());
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:6179/api/grok-sessions/replay", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({ sessionKey: "11111111111111111111111111111111" })
    });

    await expect(fetchGrokSessionReplaySnapshot(
      "11111111111111111111111111111111",
      vi.fn().mockResolvedValue(new Response("bad", { status: 404 }))
    )).rejects.toThrow("Grok session replay request failed with HTTP 404.");
    await expect(fetchGrokSessionReplaySnapshot(
      "11111111111111111111111111111111",
      vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 2 }))
    )).rejects.toThrow("Grok session replay response schema is unsupported.");
  });
});

function grokSessionsResponse() {
  return {
    schemaVersion: 1,
    root: "~/.grok/sessions",
    sessions: [
      {
        sessionKey: "11111111111111111111111111111111",
        sessionId: "session-1",
        workspace: "~/repo",
        encodedWorkspace: "%2Frepo",
        title: "Repo audit",
        model: "grok-build",
        createdAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:10:00.000Z",
        messageCount: 4,
        parentSessionId: null,
        turnCount: 2,
        tokenUsage: { input: 10, output: 20, total: 30 },
        diskBytes: 1024,
        status: "ready",
        warnings: []
      },
      {
        sessionKey: "22222222222222222222222222222222",
        sessionId: "session-2",
        workspace: "~/repo",
        encodedWorkspace: "%2Frepo",
        title: "No usage",
        model: "grok-build",
        createdAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:10:00.000Z",
        messageCount: null,
        parentSessionId: null,
        turnCount: null,
        tokenUsage: null,
        diskBytes: 0,
        status: "warning",
        warnings: ["metadata missing"]
      }
    ],
    warnings: []
  };
}

function grokSessionReplayResponse() {
  return {
    schemaVersion: 1,
    sessionKey: "11111111111111111111111111111111",
    sessionId: "session-1",
    workspace: "~/repo",
    status: "warning" as const,
    events: [
      {
        schemaVersion: 1,
        id: "event-1",
        type: "agent_message_chunk",
        timestamp: "2026-05-18T00:00:00.000Z",
        text: "Replay text"
      }
    ],
    chatHistory: [
      {
        id: "chat-1",
        line: 1,
        role: "user",
        text: "Prompt",
        syntheticReason: null
      }
    ],
    plan: {
      source: "updates.jsonl" as const,
      entries: [{ id: "step-1", text: "Plan", status: "done" }]
    },
    rewindPoints: [
      {
        id: "rewind-1",
        line: 3,
        promptIndex: 1,
        createdAt: "2026-05-18T00:00:00.000Z",
        fileSnapshotCount: 2,
        afterSnapshotCount: 1,
        status: "available" as const,
        warnings: []
      }
    ],
    progress: {
      bytesRead: 100,
      totalBytes: 100,
      entriesRead: 3,
      eventsRead: 1,
      truncated: false,
      limitBytes: 5_242_880,
      limitEntries: 5_000
    },
    quarantine: [
      {
        file: "updates.jsonl" as const,
        line: 2,
        reason: "bad json"
      }
    ],
    warnings: ["warning"]
  };
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
