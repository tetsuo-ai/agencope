import { describe, expect, it } from "vitest";
import {
  AGENTSCOPE_EVENT_SCHEMA_VERSION,
  AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
  AGENTSCOPE_RELEASE_SCHEMA_VERSION,
  migrateAgentScopeEvent,
  parseClientMessageJson,
  parseServerMessageJson,
  serializeClientMessage,
  serverEventMessage,
  serverStateMessage,
  validateClientMessage,
  validateServerMessage,
  versionAgentScopeEvent,
  type AgentScopeEvent,
  type AgentScopeState
} from "../../src/lib/events";
import { AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES } from "../../src/lib/security";

describe("message and event schema contracts", () => {
  it("serializes client messages and server envelopes with current schema versions", () => {
    expect(JSON.parse(serializeClientMessage({ type: "prompt", text: "hello" }))).toEqual({
      schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
      type: "prompt",
      text: "hello"
    });
    expect(JSON.parse(serializeClientMessage({ schemaVersion: 99, type: "resetSession" }))).toEqual({
      schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
      type: "resetSession"
    });

    expect(serverStateMessage(connectedState())).toEqual({
      schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
      type: "state",
      state: connectedState()
    });

    const event = baseEvent("agent_message_chunk", {
      text: "hello",
      source: "runtime",
      sequence: 7,
      correlationId: "turn-1",
      parentId: "parent-1",
      targetClientId: "client-1",
      raw: { redacted: true }
    });
    expect(versionAgentScopeEvent(event).schemaVersion).toBe(AGENTSCOPE_EVENT_SCHEMA_VERSION);
    expect(serverEventMessage(event)).toMatchObject({
      schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
      type: "event",
      event: { schemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION, text: "hello" }
    });
    expect(migrateAgentScopeEvent({ ...event, schemaVersion: 0 })).toMatchObject({
      schemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
      type: "agent_message_chunk"
    });
    expect(migrateAgentScopeEvent({ ...event, schemaVersion: 2 })).toBeNull();
    expect(migrateAgentScopeEvent(null)).toBeNull();
  });

  it("accepts valid client messages and preserves legacy unversioned clients", () => {
    expect(parseClientMessageJson(JSON.stringify({ type: "prompt", text: "hello" }))).toEqual({
      ok: true,
      message: { type: "prompt", text: "hello", parts: [{ type: "text", text: "hello" }] }
    });
    expect(validateClientMessage({
      schemaVersion: 1,
      type: "prompt",
      parts: [{ type: "text", text: "hello" }],
      attachments: [{ type: "file_reference", path: "src/App.tsx", status: "placeholder" }]
    })).toEqual({
      ok: true,
      message: {
        schemaVersion: 1,
        type: "prompt",
        text: "hello",
        parts: [{ type: "text", text: "hello" }],
        attachments: [{ type: "file_reference", path: "src/App.tsx", status: "placeholder" }]
      }
    });
    expect(validateClientMessage({ schemaVersion: 1, type: "resetSession" })).toEqual({
      ok: true,
      message: { schemaVersion: 1, type: "resetSession" }
    });
    expect(validateClientMessage({ schemaVersion: 1, type: "loadSession", sessionId: "s1" })).toEqual({
      ok: true,
      message: { schemaVersion: 1, type: "loadSession", sessionId: "s1" }
    });
    expect(validateClientMessage({ schemaVersion: 1, type: "cancelPrompt" })).toEqual({
      ok: true,
      message: { schemaVersion: 1, type: "cancelPrompt" }
    });
    expect(validateClientMessage({
      schemaVersion: 1,
      type: "permission",
      requestId: 123,
      decision: "approved"
    })).toEqual({
      ok: true,
      message: { schemaVersion: 1, type: "permission", requestId: 123, decision: "approved" }
    });
    expect(validateClientMessage({
      schemaVersion: 1,
      type: "permission",
      requestId: "req-1",
      decision: "denied"
    })).toEqual({
      ok: true,
      message: { schemaVersion: 1, type: "permission", requestId: "req-1", decision: "denied" }
    });
  });

  it("rejects malformed client messages with stable errors", () => {
    const cases: Array<[unknown, string]> = [
      [null, "Invalid WebSocket message shape."],
      [{ schemaVersion: 2, type: "prompt", text: "hello" }, "Unsupported WebSocket message schema version."],
      [{ type: "prompt", text: "hello", extra: true }, "Prompt message contains unsupported fields."],
      [{ type: "prompt" }, "Prompt message requires text or text parts."],
      [{ type: "prompt", text: 1 }, "Prompt message requires text or text parts."],
      [{ type: "prompt", parts: [] }, "Prompt message parts must contain text parts."],
      [{ type: "prompt", parts: [{ type: "file", path: "README.md" }] }, "Prompt message parts must contain text parts."],
      [{ type: "prompt", text: "hello", attachments: "README.md" }, "Prompt attachments must be placeholder file references."],
      [{ type: "prompt", text: "hello", attachments: [{ type: "file_reference", path: "../secret", status: "placeholder" }] }, "Prompt attachments must be placeholder file references."],
      [{ type: "resetSession", extra: true }, "Reset session message contains unsupported fields."],
      [{ type: "loadSession", sessionId: "s1", extra: true }, "Load session message contains unsupported fields."],
      [{ type: "loadSession", sessionId: 1 }, "Load session message requires a sessionId field."],
      [{ type: "cancelPrompt", extra: true }, "Cancel prompt message contains unsupported fields."],
      [{ type: "permission", requestId: "req-1", decision: "approved", extra: true }, "Permission message contains unsupported fields."],
      [{ type: "permission", requestId: true, decision: "approved" }, "Permission message requires requestId and decision fields."],
      [{ type: "permission", requestId: "req-1", decision: "maybe" }, "Permission message requires requestId and decision fields."],
      [{}, "Unknown WebSocket message type."],
      [{ type: "unknown" }, "Unknown WebSocket message type."]
    ];

    expect(parseClientMessageJson("{")).toEqual({
      ok: false,
      error: "Invalid WebSocket JSON message."
    });
    expect(parseClientMessageJson("x".repeat(AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES + 1))).toEqual({
      ok: false,
      error: "WebSocket message is too large."
    });
    for (const [message, error] of cases) {
      expect(validateClientMessage(message)).toEqual({ ok: false, error });
    }
  });

  it("parses valid server state and event messages", () => {
    const state = connectedState();
    expect(parseServerMessageJson(JSON.stringify(serverStateMessage(state)))).toEqual({
      schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
      type: "state",
      state
    });

    for (const event of validEvents()) {
      const parsed = parseServerMessageJson(JSON.stringify(serverEventMessage(event)));
      expect(parsed).toMatchObject({
        schemaVersion: AGENTSCOPE_MESSAGE_SCHEMA_VERSION,
        type: "event",
        event: {
          schemaVersion: AGENTSCOPE_EVENT_SCHEMA_VERSION,
          type: event.type
        }
      });
    }
  });

  it("rejects malformed server state messages", () => {
    expect(parseServerMessageJson({ not: "a string" })).toBeNull();
    expect(parseServerMessageJson("{")).toBeNull();
    expect(validateServerMessage(null)).toBeNull();
    expect(validateServerMessage({ schemaVersion: 2, type: "state", state: connectedState() })).toBeNull();
    expect(validateServerMessage({ type: "state", state: connectedState(), extra: true })).toBeNull();
    expect(validateServerMessage({ type: "event", event: validEvents()[0], extra: true })).toBeNull();
    expect(validateServerMessage({ type: "unknown" })).toBeNull();

    const invalidStates = [
      "not-state",
      { ...connectedState(), connection: "lost" },
      { ...connectedState(), promptStatus: "waiting" },
      { ...connectedState(), session: { sessionId: "s1" } },
      { ...connectedState(), session: { sessionId: "s1", workspace: "/repo", model: 1 } },
      { ...connectedState(), session: { sessionId: "s1", workspace: "/repo", loadedFromEnv: "false" } },
      { ...connectedState(), debugRaw: "false" },
      { ...connectedState(), promptQueuePolicy: { mode: "queue", maxInFlight: 1, retry: "manual", reconnect: "restore-active-state" } },
      { ...connectedState(), promptQueuePolicy: { mode: "reject-while-running", maxInFlight: 2, retry: "manual", reconnect: "restore-active-state" } },
      { ...connectedState(), promptQueuePolicy: { mode: "reject-while-running", maxInFlight: 1, retry: "auto", reconnect: "restore-active-state" } },
      { ...connectedState(), promptQueuePolicy: { mode: "reject-while-running", maxInFlight: 1, retry: "manual", reconnect: "replay" } },
      { ...connectedState(), localOnly: "true" },
      { ...connectedState(), yoloWarning: "false" },
      { ...connectedState(), errors: "none" },
      { ...connectedState(), errors: ["ok", 1] },
      { ...connectedState(), release: { ...connectedState().release, schemaVersion: 2 } },
      { ...connectedState(), release: { ...connectedState().release, buildMode: "staging" } },
      { ...connectedState(), acp: { protocolVersion: 1, serverInfo: {}, capabilities: {}, warnings: [] } },
      { ...connectedState(), acp: { protocolVersion: "1", serverInfo: null, capabilities: {}, warnings: [] } },
      { ...connectedState(), acp: { protocolVersion: "1", serverInfo: {}, capabilities: null, warnings: [] } },
      { ...connectedState(), acp: { protocolVersion: "1", serverInfo: {}, capabilities: {}, warnings: [1] } },
      { ...connectedState(), acp: { protocolVersion: "1", serverInfo: {}, capabilities: {}, extensions: [{ category: "danger" }], warnings: [] } }
    ];

    for (const invalidState of invalidStates) {
      expect(validateServerMessage({ type: "state", state: invalidState })).toBeNull();
    }
  });

  it("rejects malformed server events fail-closed", () => {
    const invalidEvents = [
      null,
      { ...baseEvent("agent_message_chunk", { text: "hello" }), schemaVersion: 2 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), id: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), type: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), timestamp: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), sequence: "1" },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), correlationId: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), parentId: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), targetClientId: 1 },
      { ...baseEvent("agent_message_chunk", { text: "hello" }), source: "remote" },
      baseEvent("unknown"),
      { ...baseEvent("session_ready", { session: connectedState().session }), extra: true },
      baseEvent("session_ready", { session: { sessionId: "s1" } }),
      baseEvent("session_ready", { session: { sessionId: "s1", workspace: "/repo", model: 1 } }),
      baseEvent("user_prompt", { text: "hello", summary: "Submitted", partCount: 1, attachmentCount: 0 }),
      baseEvent("user_prompt", { sessionId: "s1", text: 1, summary: "Submitted", partCount: 1, attachmentCount: 0 }),
      baseEvent("user_prompt", { sessionId: "s1", text: "hello", summary: 1, partCount: 1, attachmentCount: 0 }),
      baseEvent("user_prompt", { sessionId: "s1", text: "hello", summary: "Submitted", partCount: -1, attachmentCount: 0 }),
      baseEvent("user_prompt", { sessionId: "s1", text: "hello", summary: "Submitted", partCount: 1, attachmentCount: 0.5 }),
      baseEvent("agent_message_chunk"),
      baseEvent("agent_thought_chunk", { sessionId: 1, text: "thinking" }),
      baseEvent("tool_call", { sessionId: "s1", name: "read", status: "done", risk: "destructive", category: "filesystem" }),
      baseEvent("tool_call", { name: 1, status: "done", risk: "read", category: "filesystem" }),
      baseEvent("tool_call", { name: "read", status: 1, risk: "read", category: "filesystem" }),
      baseEvent("tool_call", { name: "read", status: "done", risk: "read", category: "danger" }),
      baseEvent("tool_call", { name: "read", status: "done", risk: "read", category: "filesystem", taskId: 1 }),
      baseEvent("tool_call", { name: "read", status: "done", risk: "read", category: "filesystem", annotations: "hook" }),
      baseEvent("tool_call", { name: "read", status: "done", risk: "read", category: "filesystem", annotations: [{ source: "remote", label: "hook" }] }),
      baseEvent("tool_call", { name: "read", status: "done", risk: "read", category: "filesystem", annotations: [{ source: "hook", label: 1 }] }),
      baseEvent("hook_failure", { status: "denied", summary: "Hook failed", failOpen: true }),
      baseEvent("hook_failure", { status: "fail-open", summary: 1, failOpen: true }),
      baseEvent("hook_failure", { status: "fail-open", summary: "Hook failed", failOpen: false }),
      baseEvent("memory_runtime", { kind: "toggle", status: "enabled", summary: "Memory on" }),
      baseEvent("memory_runtime", { kind: "status", status: "waiting", summary: "Memory on" }),
      baseEvent("memory_runtime", { kind: "status", status: "enabled", summary: 1 }),
      baseEvent("memory_runtime", { kind: "status", status: "enabled", summary: "Memory on", path: 1 }),
      baseEvent("memory_runtime", { kind: "status", status: "enabled", summary: "Memory on", resultCount: "1" }),
      baseEvent("runtime_activity", { kind: "future", status: "completed", label: "Diff", summary: "Diff", risk: "write" }),
      baseEvent("runtime_activity", { kind: "diff", status: "waiting", label: "Diff", summary: "Diff", risk: "write" }),
      baseEvent("runtime_activity", { kind: "diff", status: "completed", label: 1, summary: "Diff", risk: "write" }),
      baseEvent("runtime_activity", { kind: "diff", status: "completed", label: "Diff", summary: 1, risk: "write" }),
      baseEvent("runtime_activity", { kind: "diff", status: "completed", label: "Diff", summary: "Diff", risk: "danger" }),
      baseEvent("runtime_activity", { kind: "diff", status: "completed", label: "Diff", summary: "Diff", risk: "write", target: 1 }),
      baseEvent("runtime_activity", { kind: "diff", status: "completed", label: "Diff", summary: "Diff", risk: "write", taskId: 1 }),
      baseEvent("plan_updated", { entries: [{ id: "p1", text: "Plan", extra: true }] }),
      baseEvent("plan_updated", { entries: [{ id: "p1", text: 1 }] }),
      baseEvent("plan_updated", { sessionId: 1, entries: [] }),
      baseEvent("permission_requested", {
        requestId: true,
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: 1,
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "waiting",
        summary: "Write",
        workspace: "/repo",
        risk: "write"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: 1,
        workspace: "/repo",
        risk: "write"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: 1,
        risk: "write"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "danger"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write",
        operation: "danger"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write",
        scopeSupport: [{ scope: "session", supported: "yes" }]
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write",
        extensionCategory: "danger",
        reason: "requires approval"
      }),
      baseEvent("permission_requested", {
        requestId: "req-1",
        method: "fs.write",
        status: "pending",
        summary: "Write",
        workspace: "/repo",
        risk: "write",
        reason: 1
      }),
      baseEvent("unsupported_request", {
        requestId: "req-1",
        method: 1,
        summary: "Unsupported",
        workspace: "/repo",
        risk: "unknown"
      }),
      baseEvent("unsupported_request", {
        requestId: "req-1",
        method: "unknown",
        summary: 1,
        workspace: "/repo",
        risk: "unknown"
      }),
      baseEvent("unsupported_request", {
        requestId: "req-1",
        method: "unknown",
        summary: "Unsupported",
        workspace: 1,
        risk: "unknown"
      }),
      baseEvent("unsupported_request", {
        requestId: "req-1",
        method: "unknown",
        summary: "Unsupported",
        workspace: "/repo",
        risk: "danger"
      }),
      baseEvent("unsupported_request", {
        requestId: "req-1",
        method: "unknown",
        summary: "Unsupported",
        workspace: "/repo",
        risk: "unknown",
        extensionCategory: "danger"
      }),
      baseEvent("extension_audit", { requestId: "req-1", method: 1, category: "terminal", status: "blocked", summary: "Blocked", risk: "execute" }),
      baseEvent("extension_audit", { requestId: "req-1", method: "x.ai/terminal/create", category: "danger", status: "blocked", summary: "Blocked", risk: "execute" }),
      baseEvent("extension_audit", { requestId: "req-1", method: "x.ai/terminal/create", category: "terminal", status: "approved", summary: "Blocked", risk: "execute" }),
      baseEvent("extension_audit", { requestId: "req-1", method: "x.ai/terminal/create", category: "terminal", status: "blocked", summary: 1, risk: "execute" }),
      baseEvent("extension_audit", { requestId: "req-1", method: "x.ai/terminal/create", category: "terminal", status: "blocked", summary: "Blocked", risk: "danger" }),
      baseEvent("error", { message: 1, recoverable: true }),
      baseEvent("error", { message: "Boom", code: 1, recoverable: true }),
      baseEvent("error", { message: "Boom", recoverable: "yes" }),
      baseEvent("process_lifecycle", { phase: "spawned", summary: "Started" }),
      baseEvent("process_lifecycle", { phase: "ready", summary: 1 }),
      baseEvent("process_lifecycle", { phase: "ready", summary: "Ready", extra: true }),
      baseEvent("raw_acp_event", { method: 1, label: "payload" }),
      baseEvent("raw_acp_event", { label: 1 }),
      baseEvent("session_notification", { kind: "unknown", severity: "info", summary: "notice", sessionId: 1 }),
      baseEvent("session_notification", { kind: "future", severity: "info", summary: "notice" }),
      baseEvent("session_notification", { kind: "notification", severity: "critical", summary: "notice" }),
      baseEvent("session_notification", { kind: "notification", severity: "info", summary: 1 }),
      baseEvent("session_notification", { kind: "notification", severity: "info", summary: "notice", extra: true }),
      baseEvent("permission_audit", { requestId: true, method: "fs.write", status: "denied", summary: "Denied" }),
      baseEvent("permission_audit", { requestId: "req-1", method: 1, status: "denied", summary: "Denied" }),
      baseEvent("permission_audit", { requestId: "req-1", method: "fs.write", status: "waiting", summary: "Denied" }),
      baseEvent("permission_audit", { requestId: "req-1", method: "fs.write", status: "denied", summary: 1 }),
      baseEvent("prompt_result", { status: "done", summary: "Prompt done" }),
      baseEvent("prompt_result", { status: "complete", summary: 1 }),
      baseEvent("prompt_result", { requestId: true, status: "complete", summary: "Prompt done" }),
      baseEvent("safety_audit", { action: "unknown", target: "export", status: "copied", summary: "Copied", risk: "read" }),
      baseEvent("safety_audit", { action: "export", target: 1, status: "copied", summary: "Copied", risk: "read" }),
      baseEvent("safety_audit", { action: "export", target: "export", status: "waiting", summary: "Copied", risk: "read" }),
      baseEvent("safety_audit", { action: "export", target: "export", status: "copied", summary: 1, risk: "read" }),
      baseEvent("safety_audit", { action: "export", target: "export", status: "copied", summary: "Copied", risk: "danger" })
    ];

    for (const event of invalidEvents) {
      expect(validateServerMessage({ type: "event", event })).toBeNull();
    }
  });
});

function connectedState(): AgentScopeState {
  return {
    connection: "connected",
    promptStatus: "idle",
    session: { sessionId: "s1", workspace: "/repo", model: "grok-build" },
    acp: {
      protocolVersion: "1",
      serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
      capabilities: { session: true, streaming: true, permissions: true },
      extensions: [{
        category: "terminal",
        capabilityKey: "terminal",
        supported: false,
        methods: ["x.ai/terminal/create"],
        requestSchema: "TerminalExtensionRequest",
        responseSchema: "TerminalExtensionResponse",
        errorSchema: "GrokExtensionError"
      }],
      warnings: []
    },
    release: {
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: "0.0.0",
      buildMode: "test",
      debugRaw: false,
      acpProtocolVersion: "1",
      grokVersion: "0.0.0"
    },
    promptQueuePolicy: {
      mode: "reject-while-running",
      maxInFlight: 1,
      retry: "manual",
      reconnect: "restore-active-state"
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: []
  };
}

function baseEvent(type: string, overrides: Record<string, unknown> = {}): AgentScopeEvent {
  return {
    id: `${type}-1`,
    type,
    timestamp: "2026-05-18T00:00:00.000Z",
    ...overrides
  } as AgentScopeEvent;
}

function validEvents(): AgentScopeEvent[] {
  return [
    baseEvent("session_ready", {
      session: {
        sessionId: null,
        workspace: "/repo",
        createdAt: "now",
        loadedFromEnv: false,
        model: "grok-build"
      }
    }),
    baseEvent("user_prompt", {
      sessionId: "s1",
      text: "Summarize this repository.",
      summary: "Submitted 1 prompt part: Summarize this repository.",
      partCount: 1,
      attachmentCount: 0
    }),
    baseEvent("agent_message_chunk", { sessionId: "s1", text: "hello" }),
    baseEvent("agent_thought_chunk", { text: "thinking" }),
    baseEvent("tool_call", {
      sessionId: "s1",
      name: "read_file",
      status: "complete",
      risk: "read",
      category: "filesystem",
      taskId: "task-1",
      arguments: { path: "README.md" },
      output: { preview: "done" },
      annotations: [
        {
          source: "hook",
          label: "Safe shell",
          status: "allowed",
          output: "stdout ok"
        }
      ]
    }),
    baseEvent("hook_failure", {
      sessionId: "s1",
      hookName: "Safe Shell",
      hookEvent: "PreToolUse",
      status: "fail-open",
      summary: "Safe Shell failed open",
      failOpen: true,
      output: { stderr: "safe" }
    }),
    baseEvent("memory_runtime", {
      sessionId: "s1",
      kind: "flush",
      status: "saved",
      summary: "Memory saved by /flush.",
      path: "~/.grok/memory/project/sessions/2026-05-18.md",
      resultCount: 2
    }),
    baseEvent("runtime_activity", {
      sessionId: "s1",
      kind: "diff",
      status: "completed",
      label: "Diff",
      summary: "Diff completed for src/App.tsx.",
      target: "src/App.tsx",
      risk: "write",
      taskId: "task-1",
      details: { files: 1 }
    }),
    baseEvent("plan_updated", { sessionId: "s1", entries: [{ id: "p1", text: "Plan", status: "done" }] }),
    baseEvent("permission_requested", {
      requestId: null,
      method: "fs.write",
      status: "pending",
      summary: "Write file",
      workspace: "/repo",
      risk: "write",
      operation: "filesystem",
      scopeSupport: [
        { scope: "one-time", supported: true },
        { scope: "session", supported: false, reason: "Unsupported" }
      ],
      extensionCategory: "filesystem",
      reason: "requires approval"
    }),
    baseEvent("unsupported_request", {
      requestId: 2,
      method: "host.remote",
      summary: "Remote request",
      workspace: "/repo",
      risk: "network",
      extensionCategory: "auth"
    }),
    baseEvent("extension_audit", {
      requestId: 2,
      method: "x.ai/terminal/create",
      category: "terminal",
      status: "blocked",
      summary: "Blocked terminal request",
      risk: "execute"
    }),
    baseEvent("error", { message: "Boom", code: "E_TEST", recoverable: false }),
    baseEvent("process_lifecycle", {
      phase: "stderr",
      summary: "Grok stderr output truncated for display.",
      details: { truncated: true, maxBytes: 32768 }
    }),
    baseEvent("raw_acp_event", { method: "session/update", label: "Raw event", payload: { redacted: true } }),
    baseEvent("session_notification", {
      sessionId: "s1",
      kind: "turn_complete",
      severity: "info",
      summary: "Turn completed.",
      details: { durationMs: 25 }
    }),
    baseEvent("permission_audit", {
      requestId: "req-1",
      method: "fs.write",
      status: "denied",
      summary: "Denied"
    }),
    baseEvent("prompt_result", {
      sessionId: "s1",
      requestId: 3,
      status: "complete",
      summary: "Prompt completed.",
      result: { ok: true }
    }),
    baseEvent("safety_audit", {
      action: "export",
      target: "JSON replay bundle",
      status: "copied",
      summary: "Copied replay export.",
      risk: "read"
    })
  ];
}
