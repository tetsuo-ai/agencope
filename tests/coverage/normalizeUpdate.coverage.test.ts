import { describe, expect, it } from "vitest";
import type { JsonRpcNotification, JsonRpcRequest } from "../../server/acp/AcpTypes";
import {
  normalizeUnsupportedRequest,
  normalizeUpdate
} from "../../server/acp/normalizeUpdate";

const options = { debugRaw: false, workspace: "/repo" };

describe("normalizeUpdate coverage gaps", () => {
  it("normalizes non-Grok unsupported host requests with classified fallback risk", () => {
    const request: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: "host-1",
      method: "host.shell.run",
      params: {
        correlationId: "turn-1",
        parentId: "parent-1",
        targetClientId: "client-1"
      }
    };

    expect(normalizeUnsupportedRequest(request, options)).toMatchObject({
      type: "unsupported_request",
      requestId: "host-1",
      method: "host.shell.run",
      summary: "Agent requested host method \"host.shell.run\". AgentScope blocks unsupported host requests by default.",
      risk: "execute",
      extensionCategory: undefined,
      correlationId: "turn-1",
      parentId: "parent-1",
      targetClientId: "client-1"
    });
  });

  it("normalizes permission request fallback fields from update, request, and permission objects", () => {
    const events = [
      eventFor({ type: "permission_request", tool: "x.ai/fs/read_file", request_id: "rid-1", state: "approved" }),
      eventFor({
        type: "permission_request",
        request: {
          method: "x.ai/terminal/run",
          reason: "needs terminal",
          requestId: 42,
          status: "denied"
        }
      }),
      eventFor({ type: "permission_requested", request: { toolName: "x.ai/git/status", id: "rid-3" } }),
      eventFor({ type: "request_permission", request: { tool: "x.ai/search/rg" } }),
      eventFor({
        type: "session_request_permission",
        permission: {
          method: "x.ai/fs/create_file",
          reason: "needs file write",
          requestId: "rid-5",
          status: "expired"
        }
      }),
      eventFor({ type: "permission_request", permission: { toolName: "x.ai/web/fetch", id: "rid-6" } }),
      eventFor({ type: "permission_request", permission: { tool: "x.ai/mcp/use_tool" } }),
      eventFor({ type: "permission_request", id: { objectIdsAreRejected: true }, status: "unsupported" })
    ];

    expect(events).toMatchObject([
      { type: "permission_requested", method: "x.ai/fs/read_file", requestId: "rid-1", status: "approved" },
      { type: "permission_requested", method: "x.ai/terminal/run", requestId: 42, status: "denied", reason: "needs terminal" },
      { type: "permission_requested", method: "x.ai/git/status", requestId: "rid-3" },
      { type: "permission_requested", method: "x.ai/search/rg", requestId: null },
      { type: "permission_requested", method: "x.ai/fs/create_file", requestId: "rid-5", status: "expired", reason: "needs file write" },
      { type: "permission_requested", method: "x.ai/web/fetch", requestId: "rid-6", risk: "network" },
      { type: "permission_requested", method: "x.ai/mcp/use_tool", requestId: null },
      { type: "permission_requested", method: "unknown", requestId: null, status: "unsupported" }
    ]);

    expect(eventFor(
      { type: "permission_request", method: "x.ai/fs/read_file" },
      { ...options, debugRaw: true }
    )).toMatchObject({
      type: "permission_requested",
      raw: expect.objectContaining({ type: "permission_request" })
    });
  });

  it("normalizes error fallback messages, codes, and recoverability signals", () => {
    const events = [
      eventFor({ type: "error", summary: "top summary", errorCode: "E_TOP", recoverable: false }),
      eventFor({ type: "agent_error", text: "text message", error_code: "E_TEXT", fatal: true }),
      eventFor({ type: "session_error", error: { summary: "nested summary", code: "E_NESTED", fatal: false } }),
      eventFor({ type: "session_error", severity: "panic" }),
      eventFor({ type: "session_error", severity: "fatal" }),
      eventFor({ type: "session_error", severity: "crash" }),
      eventFor({ type: "session_error", severity: "crashed" }),
      eventFor({ type: "session_error", severity: "warning" }, { ...options, debugRaw: true }),
      eventFor({ type: "session_error", level: "fatal" }),
      eventFor({ type: "session_error", error: { severity: "fatal" } }),
      eventFor({ type: "session_error", error: { level: "fatal" } }),
      eventFor({ type: "session_error" })
    ];

    expect(events).toMatchObject([
      { type: "error", message: "top summary", code: "E_TOP", recoverable: false },
      { type: "error", message: "text message", code: "E_TEXT", recoverable: false },
      { type: "error", message: "nested summary", code: "E_NESTED", recoverable: true },
      {
        type: "error",
        message: "Grok reported an ACP session error.",
        code: "SESSION_ERROR",
        recoverable: false
      },
      { type: "error", recoverable: false },
      { type: "error", recoverable: false },
      { type: "error", recoverable: false },
      { type: "error", recoverable: true, raw: expect.objectContaining({ severity: "warning" }) },
      { type: "error", recoverable: false },
      { type: "error", recoverable: false },
      { type: "error", recoverable: false },
      { type: "error", recoverable: true }
    ]);
  });

  it("normalizes sparse and source-specific tool annotations", () => {
    const event = eventFor({
      type: "tool_call",
      name: "x.ai/terminal/run",
      annotations: [
        "plain note",
        "",
        {},
        { label: "fallback source" },
        { source: "Plugin hook", title: "plugin title", outcome: "allowed" },
        { kind: "child agent", name: "agent name" },
        { type: "custom", hookName: "hook name" },
        { source: "plugin", label: "plugin source" },
        { source: "agent" },
        { label: "" },
        { source: "other", hook: "hook alias", result: "done" },
        { message: "message label", stderr: "stderr text" },
        { text: "text label", output: "output text" }
      ]
    });

    expect(event).toMatchObject({
      type: "tool_call",
      annotations: [
        { source: "hook", label: "plain note" },
        { source: "hook", label: "fallback source" },
        { source: "hook", label: "plugin title", status: "allowed" },
        { source: "agent", label: "agent name" },
        { source: "unknown", label: "hook name" },
        { source: "plugin", label: "plugin source" },
        { source: "agent", label: "agent" },
        { source: "unknown", label: "hook alias", status: "done" },
        { source: "hook", label: "message label", output: "stderr text" },
        { source: "hook", label: "text label", output: "output text" }
      ]
    });

    expect(eventFor({
      type: "tool_call",
      name: "x.ai/terminal/run",
      hookAnnotations: { label: "single annotation object" }
    })).toMatchObject({
      type: "tool_call",
      annotations: [
        { source: "hook", label: "single annotation object" }
      ]
    });

    const toolWithoutAnnotations = eventFor({ type: "tool_call", name: "x.ai/terminal/run" });
    expect(toolWithoutAnnotations).toMatchObject({ type: "tool_call" });
    expect((toolWithoutAnnotations as { annotations?: unknown }).annotations).toBeUndefined();
  });

  it("normalizes hook failure fallbacks for labels, events, messages, and outputs", () => {
    const events = [
      eventFor({ type: "hook_failure", hook: "hook-prop", hook_event: "PostToolUse", error: "errored", result: "result output" }),
      eventFor({ type: "hook_failed", name: "name-prop", event: "SessionStart", reason: "reason text", stdout: "stdout output" }),
      eventFor({ type: "hook_error", hook: { name: "nested-hook" }, eventName: "UserPromptSubmit", stderr: "stderr output" }),
      eventFor({ type: "hook_failed", stdout: "only stdout" }),
      eventFor({ type: "hook_failed" })
    ];

    expect(events).toMatchObject([
      {
        type: "hook_failure",
        hookName: "hook-prop",
        hookEvent: "PostToolUse",
        summary: "hook-prop failed open: errored",
        output: "result output"
      },
      {
        type: "hook_failure",
        hookName: "name-prop",
        hookEvent: "SessionStart",
        summary: "name-prop failed open: reason text",
        output: "stdout output"
      },
      {
        type: "hook_failure",
        hookName: undefined,
        hookEvent: "UserPromptSubmit",
        summary: "UserPromptSubmit failed open: stderr output",
        output: "stderr output"
      },
      {
        type: "hook_failure",
        hookName: undefined,
        hookEvent: undefined,
        summary: "Hook failed open: only stdout",
        output: "only stdout"
      },
      {
        type: "hook_failure",
        hookName: undefined,
        hookEvent: undefined,
        summary: "Hook failed open.",
        output: undefined
      }
    ]);

    expect(eventFor(
      { type: "hook_failed", hook: "debug-hook" },
      { ...options, debugRaw: true }
    )).toMatchObject({
      type: "hook_failure",
      raw: expect.objectContaining({ hook: "debug-hook" })
    });
  });

  it("normalizes memory runtime status aliases and default saved states", () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ type: "memory_status", enabled: false }, "disabled"],
      [{ type: "memory_enabled" }, "enabled"],
      [{ type: "memory_state", status: "on" }, "enabled"],
      [{ type: "memory_state", state: "off" }, "disabled"],
      [{ type: "memory_state", outcome: "started" }, "running"],
      [{ type: "memory_state", status: "complete" }, "completed"],
      [{ type: "memory_state", status: "written" }, "saved"],
      [{ type: "memory_state", status: "error" }, "failed"],
      [{ type: "memory_state", status: "skip" }, "skipped"],
      [{ type: "memory_state", status: "mystery" }, "unknown"],
      [{ type: "memory_flush", status: "success", result: { path: "memory.md", count: 5 } }, "saved"],
      [{ type: "memory_dream" }, "saved"]
    ];

    const events = cases.map(([update]) => eventFor(update, { ...options, debugRaw: true }));

    expect(events.map((event) => event.type === "memory_runtime" ? event.status : null)).toEqual(
      cases.map(([, status]) => status)
    );
    expect(events[10]).toMatchObject({
      type: "memory_runtime",
      kind: "flush",
      path: "memory.md",
      resultCount: 5,
      raw: expect.any(Object)
    });
  });

  it("uses default runtime labels, unknown statuses, and fallback risks", () => {
    const events = [
      eventFor({ type: "file_change" }),
      eventFor({ type: "file_changed" }),
      eventFor({ type: "file_created" }),
      eventFor({ type: "file_updated" }),
      eventFor({ type: "loop" }),
      eventFor({ type: "mcp_tool" }),
      eventFor({ type: "hook_update" }),
      eventFor({ type: "plugin_update" }),
      eventFor({ type: "share" }),
      eventFor({ type: "status" }),
      eventFor({ type: "status", label: "Heartbeat" })
    ];

    expect(events).toMatchObject([
      { type: "runtime_activity", kind: "file_change" },
      { type: "runtime_activity", kind: "file_change" },
      { type: "runtime_activity", kind: "file_change" },
      { type: "runtime_activity", kind: "file_change" },
      { type: "runtime_activity", kind: "loop", label: "/loop task", status: "unknown", risk: "execute" },
      { type: "runtime_activity", kind: "mcp_tool", label: "MCP tool", status: "unknown", risk: "unknown" },
      { type: "runtime_activity", kind: "hook", label: "Hook event", status: "unknown", risk: "execute" },
      { type: "runtime_activity", kind: "plugin", label: "Plugin event", status: "unknown", risk: "execute" },
      { type: "runtime_activity", kind: "sharing", label: "Share session", status: "unknown", risk: "network" },
      { type: "runtime_activity", kind: "telemetry_status", label: "Telemetry status", status: "unknown", risk: "read" },
      { type: "runtime_activity", kind: "telemetry_status", label: "Heartbeat", status: "unknown", risk: "network" }
    ]);

    expect(eventFor(
      { type: "terminal_task", label: "debug task" },
      { ...options, debugRaw: true }
    )).toMatchObject({
      type: "runtime_activity",
      raw: expect.objectContaining({ label: "debug task" })
    });
  });

  it("normalizes session notification update fallbacks, severities, summaries, and command counts", () => {
    const events = [
      notificationEvent({ type: "session_ready" }),
      notificationEvent({ type: "turn_complete" }),
      notificationEvent({ type: "approval_required", status: "pending" }),
      notificationEvent({ type: "task_complete" }),
      notificationEvent({ type: "session_notification", event: "agent_error", status: "ok" }),
      notificationEvent({ type: "diff_review" }),
      notificationEvent({ type: "retry_state" }),
      notificationEvent({ type: "auto_compact" }),
      notificationEvent({ type: "notification" }),
      notificationEvent({ type: "available_commands_update", available_commands: [{ name: "/flush" }] }),
      notificationEvent({ type: "available_commands_update", commands: [{ name: "/dream" }, { name: "/memory" }] }),
      notificationEvent({ type: "available_commands_update" }),
      notificationEvent({ type: "task_complete", title: "Only title" }),
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            update: { type: "task_complete", level: "failed" }
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            notification: { kind: "turn_complete" }
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            notification: { event: "retry_state" }
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            notification: { notificationType: "auto_compact" }
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            notification: {}
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            type: "approval_required",
            level: "required"
          }
        },
        options
      )[0],
      normalizeUpdate(
        {
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId: "s1",
            type: "mystery_state"
          }
        },
        options
      )[0]
    ];

    expect(events).toMatchObject([
      { type: "session_notification", kind: "session_ready", severity: "info", summary: "Session is ready." },
      { type: "session_notification", kind: "turn_complete", severity: "info", summary: "Turn completed." },
      { type: "session_notification", kind: "approval_required", severity: "warning", summary: "Approval is required." },
      { type: "session_notification", kind: "task_complete", severity: "info", summary: "Task completed." },
      { type: "session_notification", kind: "agent_error", severity: "error", summary: "Agent reported an error." },
      { type: "session_notification", kind: "diff_review", severity: "info", summary: "Diff review state changed." },
      { type: "session_notification", kind: "retry_state", severity: "info", summary: "Retry state changed." },
      { type: "session_notification", kind: "auto_compact", severity: "info", summary: "Auto-compaction state changed." },
      { type: "session_notification", kind: "notification", severity: "info", summary: "Session notification received." },
      {
        type: "session_notification",
        kind: "available_commands",
        summary: "1 available command updated.",
        details: { commandCount: 1 }
      },
      {
        type: "session_notification",
        kind: "available_commands",
        summary: "2 available commands updated.",
        details: { commandCount: 2 }
      },
      {
        type: "session_notification",
        kind: "available_commands",
        summary: "0 available commands updated.",
        details: { commandCount: 0 }
      },
      { type: "session_notification", kind: "task_complete", summary: "Only title" },
      { type: "session_notification", kind: "task_complete", severity: "error", summary: "Task completed." },
      { type: "session_notification", kind: "turn_complete", summary: "Turn completed." },
      { type: "session_notification", kind: "retry_state", summary: "Retry state changed." },
      { type: "session_notification", kind: "auto_compact", summary: "Auto-compaction state changed." },
      { type: "session_notification", kind: "notification", summary: "Session notification received." },
      { type: "session_notification", kind: "approval_required", severity: "warning", summary: "Approval is required." },
      { type: "session_notification", kind: "unknown", severity: "info", summary: "Session notification received." }
    ]);
  });
});

function eventFor(
  update: Record<string, unknown>,
  normalizeOptions = options
) {
  return normalizeUpdate(sessionUpdate(update), normalizeOptions)[0];
}

function notificationEvent(update: Record<string, unknown>) {
  return eventFor(update);
}

function sessionUpdate(update: Record<string, unknown>): JsonRpcNotification {
  return {
    jsonrpc: "2.0",
    method: "session/update",
    params: {
      sessionId: "s1",
      update
    }
  };
}
