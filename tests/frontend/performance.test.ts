import { describe, expect, it } from "vitest";
import type { AgentScopeEvent } from "../../src/lib/events";
import { defaultBrowserStorageState } from "../../src/lib/browserStorage";
import { defaultLocalState } from "../../server/localState";
import {
  AGENTSCOPE_PERFORMANCE_SCHEMA_VERSION,
  PERFORMANCE_BUDGETS,
  PERFORMANCE_LIMITS,
  appendBoundedEvents,
  createPerformanceSnapshot,
  estimateJsonBytes,
  renderStrategyForEventCount,
  truncatePreviewText
} from "../../src/lib/performance";
import {
  AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
  fetchDiagnosticsSnapshot,
  validateDiagnosticsSnapshot
} from "../../src/lib/observability";

describe("performance and reliability policy", () => {
  it("defines budgets, limits, and snapshots for local performance state", () => {
    const browserStorage = {
      ...defaultBrowserStorageState(),
      promptDraft: {
        templateId: "repo",
        text: "Inspect",
        updatedAt: "2026-05-18T00:00:00.000Z"
      },
      promptHistory: [{
        templateId: "repo",
        text: "Inspect",
        submittedAt: "2026-05-18T00:00:01.000Z"
      }],
      commandHistory: [{
        id: "new-session",
        label: "New session",
        runAt: "2026-05-18T00:00:02.000Z"
      }],
      recentSessions: ["s1"],
      recentWorkspaces: [{
        path: "/repo",
        lastSessionId: "s1",
        updatedAt: "2026-05-18T00:00:03.000Z"
      }],
      demoFixtures: true
    };
    const snapshot = createPerformanceSnapshot({
      events: Array.from({ length: PERFORMANCE_LIMITS.dashboardEvents }, (_entry, index) => event(index)),
      localState: {
        schemaVersion: 1,
        enabled: true,
        state: {
          ...defaultLocalState("2026-05-18T00:00:00.000Z"),
          recentSessions: [{
            sessionId: "s1",
            workspace: "/repo",
            updatedAt: "2026-05-18T00:00:00.000Z"
          }],
          replayEvents: [{
            id: "e1",
            type: "agent_message_chunk",
            timestamp: "2026-05-18T00:00:00.000Z",
            event: { text: "hello" }
          }]
        },
        warnings: ["retention near limit"]
      },
      browserStorage,
      diagnostics: diagnostics(),
      storageWarning: "storage warning",
      now: "2026-05-18T00:00:00.000Z"
    });

    expect(snapshot).toMatchObject({
      schemaVersion: AGENTSCOPE_PERFORMANCE_SCHEMA_VERSION,
      generatedAt: "2026-05-18T00:00:00.000Z",
      budgets: PERFORMANCE_BUDGETS,
      eventBacklog: PERFORMANCE_LIMITS.dashboardEvents,
      retainedEvents: PERFORMANCE_LIMITS.dashboardEvents,
      renderStrategy: "bounded",
      localState: {
        enabled: true,
        recentSessions: 1,
        replayEvents: 1,
        warnings: 1
      },
      browserStorage: {
        recentSessions: 1,
        recentWorkspaces: 1,
        promptHistory: 1,
        commandHistory: 1,
        promptDraftChars: 7,
        demoFixtures: true,
        storageWarning: "storage warning"
      },
      reliability: {
        connection: "connected",
        activeClients: 2,
        reconnectAttempts: 1,
        rejectedMessages: 3,
        droppedMessages: 4
      },
      warnings: expect.arrayContaining([
        "Dashboard event history is at its bounded retention limit.",
        "storage warning",
        "Local state: retention near limit"
      ])
    });
    expect(snapshot.estimatedEventBytes).toBeGreaterThan(0);
  });

  it("handles missing optional diagnostics and memory budget warnings", () => {
    const huge = event(1, "x".repeat((PERFORMANCE_BUDGETS.memoryMb * 1024 * 1024) + 1));
    const snapshot = createPerformanceSnapshot({
      events: [huge],
      localState: null,
      browserStorage: defaultBrowserStorageState(),
      diagnostics: null,
      storageWarning: null,
      now: "2026-05-18T00:00:00.000Z"
    });

    expect(snapshot.renderStrategy).toBe("standard");
    expect(snapshot.localState.enabled).toBe(false);
    expect(snapshot.browserStorage.storageWarning).toBeNull();
    expect(snapshot.reliability.connection).toBe("unknown");
    expect(snapshot.warnings).toEqual(["Estimated event memory exceeds the configured budget."]);
  });

  it("bounds event lists, preview text, and render strategy decisions", () => {
    expect(appendBoundedEvents([1, 2], 3, 2)).toEqual([2, 3]);
    expect(truncatePreviewText("abcdef", 3)).toBe("abc...[truncated]");
    expect(truncatePreviewText("abc", 3)).toBe("abc");
    expect(renderStrategyForEventCount(10)).toBe("standard");
    expect(renderStrategyForEventCount(PERFORMANCE_LIMITS.renderedTimelineItems + 1)).toBe("bounded");
    expect(renderStrategyForEventCount(PERFORMANCE_LIMITS.dashboardEvents + 1)).toBe("virtualized-recommended");
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(estimateJsonBytes(circular)).toBe(PERFORMANCE_LIMITS.maxTextPreviewChars);
  });

  it("validates and fetches diagnostics snapshots through the browser boundary", async () => {
    expect(validateDiagnosticsSnapshot(diagnostics())).toEqual({
      ok: true,
      snapshot: diagnostics()
    });
    expect(validateDiagnosticsSnapshot({
      ...diagnostics(),
      process: { ...diagnostics().process, sessionId: null }
    })).toMatchObject({ ok: true });
    expect(validateDiagnosticsSnapshot(null)).toEqual({
      ok: false,
      error: "Diagnostics response has an unsupported shape."
    });
    expect(validateDiagnosticsSnapshot({ ...diagnostics(), schemaVersion: 2 })).toEqual({
      ok: false,
      error: "Diagnostics response schema is unsupported."
    });
    expect(validateDiagnosticsSnapshot({ ...diagnostics(), process: { connection: "connected" } })).toEqual({
      ok: false,
      error: "Diagnostics response is malformed."
    });
    expect(validateDiagnosticsSnapshot({ ...diagnostics(), websocket: { activeClients: 1 } })).toEqual({
      ok: false,
      error: "Diagnostics response is malformed."
    });
    expect(validateDiagnosticsSnapshot({ ...diagnostics(), http: { localOnly: true } })).toEqual({
      ok: false,
      error: "Diagnostics response is malformed."
    });
    expect(validateDiagnosticsSnapshot({ ...diagnostics(), localState: {} })).toEqual({
      ok: false,
      error: "Diagnostics response is malformed."
    });

    const fetched = await fetchDiagnosticsSnapshot(async () => new Response(JSON.stringify(diagnostics()), {
      status: 200,
      headers: { "content-type": "application/json" }
    }) as Response, "ws://127.0.0.1:5179/ws");
    expect(fetched).toEqual(diagnostics());
    await expect(fetchDiagnosticsSnapshot(async () => new Response("no", { status: 500 }) as Response))
      .rejects.toThrow("Diagnostics request failed with HTTP 500.");
    await expect(fetchDiagnosticsSnapshot(async () => new Response(JSON.stringify({ bad: true }), { status: 200 }) as Response))
      .rejects.toThrow("Diagnostics response has an unsupported shape.");
  });
});

function event(index: number, text = "hello"): AgentScopeEvent {
  return {
    id: `event-${index}`,
    type: "agent_message_chunk",
    timestamp: "2026-05-18T00:00:00.000Z",
    text
  };
}

function diagnostics() {
  return {
    schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
    generatedAt: "2026-05-18T00:00:00.000Z",
    startedAt: "2026-05-18T00:00:00.000Z",
    process: {
      connection: "connected",
      promptStatus: "idle",
      sessionId: "s1",
      eventSequence: 5,
      errorCount: 0,
      reconnectAttempts: 1
    },
    websocket: {
      activeClients: 2,
      listenerCount: 2,
      rejectedMessages: 3,
      droppedMessages: 4
    },
    http: {
      localOnly: true,
      debugRaw: false
    },
    localState: {
      enabled: true
    }
  } as const;
}
