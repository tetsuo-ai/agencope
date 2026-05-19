import { describe, expect, it } from "vitest";
import {
  AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
  AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
  OBSERVABILITY_IMPORT_MAX_BYTES,
  OBSERVABILITY_EXPORT_EVENT_LIMIT,
  buildEventLogEntries,
  createClientDiagnostics,
  createMarkdownTranscript,
  createMarkdownTranscriptExport,
  createReplayBundle,
  createStaticReplayHtml,
  deterministicReplayFixture,
  filterEventLogEntries,
  redactEventForExport,
  replayEventsFromBundle,
  validateMarkdownTranscriptExport,
  validateReplayBundleText,
  validateReplayBundle
} from "../../src/lib/observability";
import { defaultTimelineFilters } from "../../src/lib/timeline";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION, type AgentScopeEvent, type AgentScopeState } from "../../src/lib/events";

describe("observability and replay exports", () => {
  it("builds searchable event log entries with severity, duration, and metadata", () => {
    const entries = buildEventLogEntries([
      {
        id: "m1",
        type: "agent_message_chunk",
        timestamp: "2026-01-01T00:00:00.000Z",
        sequence: 1,
        source: "runtime",
        correlationId: "turn-1",
        text: "hello"
      },
      {
        id: "p1",
        type: "permission_requested",
        timestamp: "2026-01-01T00:00:00.025Z",
        sequence: 2,
        source: "acp",
        requestId: "req",
        method: "x.ai/fs/write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write"
      },
      {
        id: "e1",
        type: "error",
        timestamp: "bad-time",
        message: "boom",
        code: "E_TEST",
        recoverable: true,
        raw: { token: "sk-secret" }
      },
      {
        id: "sa1",
        type: "safety_audit",
        timestamp: "2026-01-01T00:00:00.030Z",
        action: "mcp_action",
        target: "project-mcp",
        status: "blocked",
        summary: "Blocked MCP action.",
        risk: "network"
      },
      {
        id: "rt1",
        type: "runtime_activity",
        timestamp: "2026-01-01T00:00:00.040Z",
        kind: "telemetry_status",
        status: "failed",
        label: "Telemetry",
        summary: "Telemetry failed.",
        risk: "network"
      },
      {
        id: "pl1",
        type: "process_lifecycle",
        timestamp: "2026-01-01T00:00:00.050Z",
        phase: "crash",
        summary: "Grok ACP process crashed."
      }
    ]);

    expect(entries).toMatchObject([
      {
        id: "m1",
        label: "agent_message_chunk",
        durationMs: null,
        sequence: 1,
        source: "runtime",
        severity: "info",
        correlationId: "turn-1",
        rawAvailable: false
      },
      {
        id: "p1",
        durationMs: 25,
        severity: "warning"
      },
      {
        id: "e1",
        label: "error:E_TEST",
        durationMs: null,
        source: "unknown",
        severity: "error",
        rawAvailable: true
      },
      {
        id: "sa1",
        label: "safety_audit:mcp_action",
        severity: "warning"
      },
      {
        id: "rt1",
        label: "runtime_activity:telemetry_status",
        severity: "error"
      },
      {
        id: "pl1",
        label: "process_lifecycle:crash",
        severity: "error"
      }
    ]);
    expect(filterEventLogEntries(entries, "write", ["warning", "error"]).map((entry) => entry.id)).toEqual(["p1"]);
    expect(filterEventLogEntries(entries, "", ["error"]).map((entry) => entry.id)).toEqual(["e1", "rt1", "pl1"]);
  });

  it("creates client diagnostics from visible UI state", () => {
    expect(createClientDiagnostics(
      deterministicReplayFixture(),
      "message",
      "tool",
      { ...defaultTimelineFilters(), raw: false },
      ["render failed"],
      "storage disabled",
      "2026-01-01T00:00:00.000Z"
    )).toEqual({
      schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
      generatedAt: "2026-01-01T00:00:00.000Z",
      eventBacklog: deterministicReplayFixture().length,
      selectedEventId: "message",
      currentQuery: "tool",
      enabledFilters: expect.not.arrayContaining(["raw"]),
      renderErrorCount: 1,
      storageWarning: "storage disabled"
    });
  });

  it("exports redacted markdown and replay bundles with bounded events", () => {
    const manyEvents = Array.from({ length: OBSERVABILITY_EXPORT_EVENT_LIMIT + 1 }, (_, index) => ({
      id: `m${index}`,
      type: "agent_message_chunk",
      timestamp: "2026-01-01T00:00:00.000Z",
      text: index === OBSERVABILITY_EXPORT_EVENT_LIMIT ? "Bearer token" : "ok"
    } satisfies AgentScopeEvent));
    const bundle = createReplayBundle(manyEvents, state(), true, "2026-01-01T00:00:00.000Z");
    const markdown = createMarkdownTranscript([
      ...deterministicReplayFixture(),
      {
        id: "plan-no-status",
        type: "plan_updated",
        timestamp: "2026-01-01T00:00:00.000Z",
        entries: [{ id: "todo", text: "No status" }]
      },
      {
        id: "hook-failure",
        type: "hook_failure",
        timestamp: "2026-01-01T00:00:00.000Z",
        status: "fail-open",
        summary: "Hook failed open",
        failOpen: true
      },
      {
        id: "memory-runtime",
        type: "memory_runtime",
        timestamp: "2026-01-01T00:00:00.000Z",
        kind: "status",
        status: "enabled",
        summary: "Memory enabled"
      },
      {
        id: "session-none",
        type: "session_ready",
        timestamp: "2026-01-01T00:00:00.000Z",
        session: { sessionId: null, workspace: "/repo" }
      },
      {
        id: "raw-secret",
        type: "raw_acp_event",
        timestamp: "2026-01-01T00:00:00.000Z",
        label: "Raw",
        payload: { Authorization: "Bearer token" },
        raw: { api_key: "sk-secret" }
      }
    ], state());
    const transcript = createMarkdownTranscriptExport(deterministicReplayFixture(), state(), "2026-01-01T00:00:00.000Z");

    expect(bundle.schemaVersion).toBe(AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION);
    expect(transcript.schemaVersion).toBe(AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION);
    expect(transcript.eventSchemaVersion).toBe(1);
    expect(transcript.markdown).toContain("- Transcript schema: 1");
    expect(transcript.markdown).toContain("- Event schema: 1");
    expect(bundle.events).toHaveLength(OBSERVABILITY_EXPORT_EVENT_LIMIT);
    expect(bundle.diagnostics).toMatchObject({ eventCount: OBSERVABILITY_EXPORT_EVENT_LIMIT + 1, truncated: true });
    expect(bundle.redaction.rawPayloads).toBe("redacted");
    expect(bundle.warnings[0]).toContain("most recent");
    expect(JSON.stringify(bundle)).not.toContain("Bearer token");
    expect(markdown).toContain("# AgentScope Transcript");
    expect(markdown).toContain("- Transcript schema: 1");
    expect(markdown).toContain("Session fixture");
    expect(markdown).toContain("[unknown] No status");
    expect(markdown).toContain("Session none");
    expect(markdown).not.toContain("sk-secret");
  });

  it("exports permission audit trails with redaction and correlation metadata", () => {
    const events: AgentScopeEvent[] = [
      {
        id: "audit-denied",
        type: "permission_audit",
        timestamp: "2026-01-01T00:00:00.000Z",
        correlationId: "turn-1",
        requestId: "req-1",
        method: "x.ai/fs/write_file",
        status: "denied",
        summary: "Denied write request with token=secret"
      },
      {
        id: "permission-blocked",
        type: "permission_requested",
        timestamp: "2026-01-01T00:00:00.010Z",
        correlationId: "turn-2",
        requestId: "req-2",
        method: "x.ai/terminal/run",
        status: "unsupported",
        summary: "Blocked terminal request with Authorization: Bearer secret",
        workspace: "/repo",
        risk: "execute"
      }
    ];
    const markdown = createMarkdownTranscript(events, state());
    const bundle = createReplayBundle(events, state(), false, "2026-01-01T00:00:00.000Z");

    expect(markdown).toContain("## permission_audit");
    expect(markdown).toContain("- Correlation: turn-1");
    expect(markdown).toContain("## permission_requested");
    expect(markdown).toContain("- Correlation: turn-2");
    expect(markdown).not.toContain("token=secret");
    expect(markdown).not.toContain("Bearer secret");
    expect(JSON.stringify(bundle)).not.toContain("token=secret");
    expect(JSON.stringify(bundle)).not.toContain("Bearer secret");
    expect(bundle.events).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: "permission_audit",
        correlationId: "turn-1",
        summary: expect.stringContaining("[redacted]")
      }),
      expect.objectContaining({
        type: "permission_requested",
        correlationId: "turn-2",
        summary: expect.stringContaining("[redacted]")
      })
    ]));
  });

  it("validates replay bundles, static replay html, and replay event copies", () => {
    const bundle = createReplayBundle(deterministicReplayFixture(), state(), false, "2026-01-01T00:00:00.000Z");
    const validated = validateReplayBundle(bundle);

    expect(validated).toMatchObject({ ok: true, warnings: [] });
    if (validated.ok) {
      const staticReplay = createStaticReplayHtml(validated.bundle);
      expect(replayEventsFromBundle(validated.bundle)).toEqual(validated.bundle.events);
      expect(replayEventsFromBundle(validated.bundle)).not.toBe(validated.bundle.events);
      expect(staticReplay).toContain("AgentScope Transcript");
      expect(staticReplay).toContain("class=\"static-replay\"");
      expect(staticReplay).toContain("class=\"markdown-transcript transcript-export\"");
      expect(staticReplay).toContain("@media print");
      expect(staticReplay).toContain("white-space:pre-wrap");
    }

    expect(validateReplayBundle(null)).toEqual({ ok: false, error: "Replay bundle must be an object." });
    expect(validateReplayBundle({ ...bundle, schemaVersion: 2 })).toEqual({
      ok: false,
      error: "Unsupported replay bundle schema version."
    });
    expect(validateReplayBundle({ ...bundle, eventSchemaVersion: 2 })).toEqual({
      ok: false,
      error: "Unsupported replay event schema version."
    });
    expect(validateReplayBundle({ ...bundle, session: { sessionId: "x" } })).toEqual({
      ok: false,
      error: "Replay bundle session is malformed."
    });
    expect(validateReplayBundle({ ...bundle, events: "bad" })).toEqual({
      ok: false,
      error: "Replay bundle events are malformed."
    });
    expect(validateReplayBundle({ ...bundle, events: [{ ...bundle.events[0], type: "unknown" }] })).toEqual({
      ok: false,
      error: "Replay bundle contains an invalid event."
    });
    expect(validateReplayBundle({
      ...bundle,
      exportedAt: 1,
      diagnostics: "bad",
      redaction: { rawPayloads: "redacted" },
      warnings: ["imported"]
    })).toMatchObject({
      ok: true,
      bundle: {
        diagnostics: {
          eventCount: bundle.events.length,
          exportedEventCount: bundle.events.length,
          truncated: false
        },
        redaction: { rawPayloads: "redacted" },
        exportedAt: "",
        warnings: ["imported"]
      },
      warnings: ["imported"]
    });
    expect(validateReplayBundle({ ...bundle, warnings: [1] })).toMatchObject({
      ok: true,
      warnings: []
    });
    expect(validateReplayBundle({
      schemaVersion: 0,
      exportedAt: "legacy",
      events: [{ ...bundle.events[0], schemaVersion: 0 }]
    })).toMatchObject({
      ok: true,
      bundle: {
        schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
        eventSchemaVersion: 1,
        session: { sessionId: null, workspace: "unknown" },
        events: [expect.objectContaining({ schemaVersion: 1 })]
      },
      warnings: ["Migrated legacy replay bundle to the current schema."]
    });
    expect(validateReplayBundle({
      schemaVersion: 0,
      session: state().session,
      events: [{ ...bundle.events[0], schemaVersion: 0 }],
      diagnostics: { eventCount: 10, exportedEventCount: 1, truncated: true }
    })).toMatchObject({
      ok: true,
      bundle: {
        exportedAt: "",
        session: state().session,
        diagnostics: { eventCount: 10, exportedEventCount: 1, truncated: true }
      }
    });
    expect(validateReplayBundle({ schemaVersion: 0, events: [{ ...bundle.events[0], schemaVersion: 2 }] })).toEqual({
      ok: false,
      error: "Replay bundle contains an invalid event."
    });
    expect(validateReplayBundle({ schemaVersion: 0, events: "bad" })).toEqual({
      ok: false,
      error: "Replay bundle events are malformed."
    });
    expect(validateReplayBundleText(JSON.stringify(bundle))).toMatchObject({ ok: true });
    expect(validateReplayBundleText("{")).toEqual({
      ok: false,
      error: "Replay bundle JSON is malformed."
    });
    expect(validateReplayBundleText("x".repeat(OBSERVABILITY_IMPORT_MAX_BYTES + 1))).toEqual({
      ok: false,
      error: "Replay bundle import is too large."
    });
  });

  it("validates current and legacy markdown transcript exports", () => {
    const transcript = createMarkdownTranscriptExport(deterministicReplayFixture(), state(), "2026-01-01T00:00:00.000Z");

    expect(validateMarkdownTranscriptExport(transcript)).toMatchObject({
      ok: true,
      transcript: {
        schemaVersion: AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
        eventSchemaVersion: 1,
        exportedAt: "2026-01-01T00:00:00.000Z"
      },
      warnings: []
    });
    expect(validateMarkdownTranscriptExport("# Legacy transcript\n")).toMatchObject({
      ok: true,
      transcript: {
        schemaVersion: AGENTSCOPE_TRANSCRIPT_SCHEMA_VERSION,
        eventSchemaVersion: 1,
        session: { sessionId: null, workspace: "unknown" },
        markdown: "# Legacy transcript\n"
      },
      warnings: ["Migrated legacy markdown transcript to the current schema."]
    });
    expect(validateMarkdownTranscriptExport({ schemaVersion: 0, markdown: "# Legacy object\n" })).toMatchObject({
      ok: true,
      transcript: { markdown: "# Legacy object\n" }
    });
    expect(validateMarkdownTranscriptExport(null)).toEqual({
      ok: false,
      error: "Transcript export must be an object or legacy markdown string."
    });
    expect(validateMarkdownTranscriptExport({ schemaVersion: 0, markdown: 1 })).toEqual({
      ok: false,
      error: "Legacy transcript export markdown is malformed."
    });
    expect(validateMarkdownTranscriptExport({ ...transcript, schemaVersion: 2 })).toEqual({
      ok: false,
      error: "Unsupported transcript export schema version."
    });
    expect(validateMarkdownTranscriptExport({ ...transcript, eventSchemaVersion: 2 })).toEqual({
      ok: false,
      error: "Unsupported transcript event schema version."
    });
    expect(validateMarkdownTranscriptExport({ ...transcript, session: { sessionId: "x" } })).toEqual({
      ok: false,
      error: "Transcript export session is malformed."
    });
    expect(validateMarkdownTranscriptExport({ ...transcript, markdown: 1 })).toEqual({
      ok: false,
      error: "Transcript export markdown is malformed."
    });
    expect(validateMarkdownTranscriptExport({ ...transcript, exportedAt: 1, warnings: [1] })).toMatchObject({
      ok: true,
      transcript: { exportedAt: "", warnings: [] },
      warnings: []
    });
  });

  it("redacts event exports and covers every deterministic event type", () => {
    const fixture = deterministicReplayFixture("<unsafe>");
    const redacted = redactEventForExport({
      id: "tool-secret",
      type: "tool_call",
      timestamp: "2026-01-01T00:00:00.000Z",
      name: "x.ai/terminal/run",
      status: "done",
      risk: "execute",
      category: "terminal",
      arguments: { password: "secret", note: "x".repeat(4_010) },
      raw: { token: "sk-secret" }
    }, false);

    expect(fixture.map((event) => event.type)).toEqual([
      "session_ready",
      "user_prompt",
      "agent_message_chunk",
      "agent_thought_chunk",
      "tool_call",
      "hook_failure",
      "memory_runtime",
      "plan_updated",
      "permission_requested",
      "unsupported_request",
      "extension_audit",
      "permission_audit",
      "runtime_activity",
      "session_notification",
      "prompt_result",
      "safety_audit",
      "process_lifecycle",
      "raw_acp_event",
      "error"
    ]);
    expect(JSON.stringify(redacted)).not.toContain("sk-secret");
    expect(JSON.stringify(redacted)).toContain("[redacted]");
    expect(JSON.stringify(redacted)).toContain("[truncated]");
    expect(createStaticReplayHtml(createReplayBundle(fixture, state()))).toContain("&lt;unsafe&gt;");
  });
});

function state(): AgentScopeState {
  return {
    connection: "connected",
    promptStatus: "idle",
    session: { sessionId: "fixture", workspace: "/repo" },
    release: {
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: "0.0.0",
      buildMode: "test",
      debugRaw: false,
      acpProtocolVersion: null,
      grokVersion: null
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: []
  };
}
