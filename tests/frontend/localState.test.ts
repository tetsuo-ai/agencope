import { describe, expect, it, vi } from "vitest";
import {
  clearLocalStateHistory,
  deleteLocalStateSnapshot,
  fetchLocalStateSnapshot,
  validateClearLocalStateHistoryResponse,
  validateDeleteLocalStateResponse,
  validateLocalStateApiResponse
} from "../../src/lib/localState";

describe("local state browser client", () => {
  it("validates complete local state snapshots", () => {
    expect(validateLocalStateApiResponse(localStateResponse())).toEqual({
      ok: true,
      snapshot: localStateResponse()
    });
  });

  it("fails closed for malformed local state API responses", () => {
    const cases: Array<[unknown, string]> = [
      [null, "Local state response has an unsupported shape."],
      [{ ...localStateResponse(), extra: true }, "Local state response has an unsupported shape."],
      [{ ...localStateResponse(), schemaVersion: 2 }, "Local state response schema is unsupported."],
      [{ ...localStateResponse(), enabled: "yes" }, "Local state response fields are malformed."],
      [{ ...localStateResponse(), warnings: [1] }, "Local state response fields are malformed."],
      [{ ...localStateResponse(), state: null }, "Local state payload has an unsupported shape."],
      [
        { ...localStateResponse(), state: { ...localStateResponse().state, extra: true } },
        "Local state payload has an unsupported shape."
      ],
      [
        { ...localStateResponse(), state: { ...localStateResponse().state, schemaVersion: 3 } },
        "Local state payload schema is unsupported."
      ],
      [
        { ...localStateResponse(), state: { ...localStateResponse().state, updatedAt: 1 } },
        "Local state updatedAt is malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: { ...localStateResponse().state, retention: null }
        },
        "Local state retention policy is malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: { ...localStateResponse().state, sessionIndex: null }
        },
        "Local state session index is malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            sessionIndex: { ...localStateResponse().state.sessionIndex, totalSessions: -1 }
          }
        },
        "Local state session index is malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: { ...localStateResponse().state, privacy: null }
        },
        "Local state privacy controls are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            privacy: { ...localStateResponse().state.privacy, rawPayloads: "enabled" }
          }
        },
        "Local state privacy controls are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            retention: { maxRecentSessions: 0, maxReplayEvents: 500 }
          }
        },
        "Local state retention policy is malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: { ...localStateResponse().state, recentSessions: "bad" }
        },
        "Local state recent sessions are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            recentSessions: [{ ...localStateResponse().state.recentSessions[0], extra: true }]
          }
        },
        "Local state recent sessions are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            recentSessions: [{ ...localStateResponse().state.recentSessions[0], sessionId: 1 }]
          }
        },
        "Local state recent sessions are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: { ...localStateResponse().state, replayEvents: "bad" }
        },
        "Local state replay events are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            replayEvents: [{ ...localStateResponse().state.replayEvents[0], extra: true }]
          }
        },
        "Local state replay events are malformed."
      ],
      [
        {
          ...localStateResponse(),
          state: {
            ...localStateResponse().state,
            replayEvents: [{ ...localStateResponse().state.replayEvents[0], id: 1 }]
          }
        },
        "Local state replay events are malformed."
      ]
    ];

    for (const [payload, error] of cases) {
      expect(validateLocalStateApiResponse(payload)).toEqual({ ok: false, error });
    }
  });

  it("validates local state delete responses", () => {
    expect(validateDeleteLocalStateResponse({ schemaVersion: 1, ok: true })).toEqual({ ok: true });
    expect(validateDeleteLocalStateResponse(null)).toEqual({
      ok: false,
      error: "Local state delete response has an unsupported shape."
    });
    expect(validateDeleteLocalStateResponse({ schemaVersion: 1, ok: true, extra: true })).toEqual({
      ok: false,
      error: "Local state delete response has an unsupported shape."
    });
    expect(validateDeleteLocalStateResponse({ schemaVersion: 2, ok: true })).toEqual({
      ok: false,
      error: "Local state delete response schema is unsupported."
    });
    expect(validateDeleteLocalStateResponse({ schemaVersion: 1, ok: false })).toEqual({
      ok: false,
      error: "Local state delete response was not successful."
    });
  });

  it("validates local state history clear responses", () => {
    expect(validateClearLocalStateHistoryResponse({
      schemaVersion: 1,
      ok: true,
      state: localStateResponse().state,
      warnings: []
    })).toEqual({
      ok: true,
      snapshot: {
        state: localStateResponse().state,
        warnings: []
      }
    });
    expect(validateClearLocalStateHistoryResponse(null)).toEqual({
      ok: false,
      error: "Local state history clear response has an unsupported shape."
    });
    expect(validateClearLocalStateHistoryResponse({
      schemaVersion: 2,
      ok: true,
      state: localStateResponse().state,
      warnings: []
    })).toEqual({
      ok: false,
      error: "Local state history clear response schema is unsupported."
    });
    expect(validateClearLocalStateHistoryResponse({
      schemaVersion: 1,
      ok: false,
      state: localStateResponse().state,
      warnings: []
    })).toEqual({
      ok: false,
      error: "Local state history clear response fields are malformed."
    });
  });

  it("fetches and deletes local state through the local API", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse(localStateResponse()))
      .mockResolvedValueOnce(jsonResponse({
        schemaVersion: 1,
        ok: true,
        state: clearedLocalStateResponse().state,
        warnings: []
      }))
      .mockResolvedValueOnce(jsonResponse({ schemaVersion: 1, ok: true }));

    await expect(fetchLocalStateSnapshot(fetchImpl, "ws://127.0.0.1:6179/ws"))
      .resolves.toEqual(localStateResponse());
    await expect(clearLocalStateHistory(fetchImpl, "ws://127.0.0.1:6179/ws"))
      .resolves.toEqual({
        state: clearedLocalStateResponse().state,
        warnings: []
      });
    await expect(deleteLocalStateSnapshot(fetchImpl, "ws://127.0.0.1:6179/ws"))
      .resolves.toBeUndefined();

    expect(fetchImpl).toHaveBeenNthCalledWith(1, "http://127.0.0.1:6179/api/local-state", {
      headers: { accept: "application/json" }
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(2, "http://127.0.0.1:6179/api/local-state/history", {
      method: "DELETE",
      headers: { accept: "application/json" }
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(3, "http://127.0.0.1:6179/api/local-state", {
      method: "DELETE",
      headers: { accept: "application/json" }
    });
  });

  it("surfaces HTTP and schema failures from local state API calls", async () => {
    await expect(fetchLocalStateSnapshot(
      vi.fn().mockResolvedValue(new Response("bad", { status: 500 }))
    )).rejects.toThrow("Local state request failed with HTTP 500.");
    await expect(fetchLocalStateSnapshot(
      vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 2 }))
    )).rejects.toThrow("Local state response schema is unsupported.");
    await expect(deleteLocalStateSnapshot(
      vi.fn().mockResolvedValue(new Response("bad", { status: 500 }))
    )).rejects.toThrow("Local state delete failed with HTTP 500.");
    await expect(deleteLocalStateSnapshot(
      vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, ok: false }))
    )).rejects.toThrow("Local state delete response was not successful.");
    await expect(clearLocalStateHistory(
      vi.fn().mockResolvedValue(new Response("bad", { status: 500 }))
    )).rejects.toThrow("Local state history clear failed with HTTP 500.");
    await expect(clearLocalStateHistory(
      vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, ok: false }))
    )).rejects.toThrow("Local state history clear response fields are malformed.");
  });
});

function clearedLocalStateResponse() {
  return localStateResponse({
    recentSessions: [],
    replayEvents: [],
    sessionIndex: {
      updatedAt: "2026-05-18T00:00:00.000Z",
      totalSessions: 0,
      workspaces: []
    }
  });
}

function localStateResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    enabled: true,
    state: {
      schemaVersion: 2,
      updatedAt: "2026-05-18T00:00:00.000Z",
      retention: {
        maxRecentSessions: 50,
        maxReplayEvents: 500
      },
      sessionIndex: {
        updatedAt: "2026-05-18T00:00:00.000Z",
        totalSessions: 1,
        workspaces: [
          {
            workspace: "/repo",
            sessionCount: 1,
            latestUpdatedAt: "2026-05-18T00:00:00.000Z",
            sessionIds: ["session-1"]
          }
        ]
      },
      privacy: {
        scope: "workspace",
        stateDirectory: ".agentscope",
        rawPayloads: "disabled",
        clearHistory: "recent-sessions-and-replay-events"
      },
      recentSessions: [
        {
          sessionId: "session-1",
          workspace: "/repo",
          updatedAt: "2026-05-18T00:00:00.000Z",
          loadedFromEnv: true,
          model: "grok-build"
        }
      ],
      replayEvents: [
        {
          id: "event-1",
          type: "agent_message_chunk",
          timestamp: "2026-05-18T00:00:01.000Z",
          sequence: 1,
          correlationId: "turn-1",
          parentId: "parent-1",
          targetClientId: "client-1",
          source: "acp",
          event: { text: "safe" }
        }
      ],
      ...overrides
    },
    warnings: ["Recovered from backup."]
  };
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
