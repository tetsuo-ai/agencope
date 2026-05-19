import { describe, expect, it, vi } from "vitest";
import {
  fetchGrokSessionsSnapshot,
  validateGrokSessionsApiResponse
} from "../../src/lib/grokSessions";

describe("Grok sessions browser client", () => {
  it("validates complete Grok session snapshots", () => {
    expect(validateGrokSessionsApiResponse(grokSessionsResponse())).toEqual({
      ok: true,
      snapshot: grokSessionsResponse()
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
});

function grokSessionsResponse() {
  return {
    schemaVersion: 1,
    root: "~/.grok/sessions",
    sessions: [
      {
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

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
