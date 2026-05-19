import { describe, expect, it } from "vitest";
import type { JsonRpcNotification, JsonRpcRequest } from "../../server/acp/AcpTypes";
import {
  classifyToolCategory,
  classifyToolRisk,
  normalizeUnsupportedRequest,
  normalizeUpdate
} from "../../server/acp/normalizeUpdate";

const options = { debugRaw: false, workspace: "/repo" };

describe("normalizeUpdate", () => {
  it("normalizes agent message chunks", () => {
    const [event] = normalizeUpdate(notification("agent_message_chunk", "hello"), options);

    expect(event.type).toBe("agent_message_chunk");
    expect(event).toMatchObject({ text: "hello", sessionId: "s1" });
    expect(event.raw).toBeUndefined();
  });

  it("redacts secret-looking text in normalized message, thought, and plan events", () => {
    const [message] = normalizeUpdate(notification("agent_message_chunk", "Bearer secret"), options);
    const [thought] = normalizeUpdate(notification("agent_thought_chunk", "token=secret"), options);
    const [plan] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "plan",
            entries: [{ id: "1", text: "password=secret", status: "authorization=secret" }]
          }
        }
      },
      options
    );

    expect(message).toMatchObject({ text: "[redacted]" });
    expect(thought).toMatchObject({ text: "[redacted]" });
    expect(plan).toMatchObject({
      type: "plan_updated",
      entries: [{ id: "1", text: "[redacted]", status: "[redacted]" }]
    });
  });

  it("normalizes thought chunks separately", () => {
    const [event] = normalizeUpdate(notification("agent_thought_chunk", "thinking"), options);

    expect(event.type).toBe("agent_thought_chunk");
    expect(event).toMatchObject({ text: "thinking" });
  });

  it("normalizes non-session notifications as raw events", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "telemetry/update",
        params: { token: "sk-secret" }
      },
      { ...options, debugRaw: true }
    );

    expect(event).toMatchObject({
      type: "raw_acp_event",
      label: "raw_acp_notification",
      method: "telemetry/update",
      raw: { token: "[redacted]" }
    });
  });

  it("accepts x.ai session updates, direct params, kind fields, and text fallbacks", () => {
    const [direct] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "x.ai/session/update",
        params: {
          sessionId: "s2",
          kind: "agent_message_chunk",
          text: "direct text"
        }
      },
      options
    );
    const [content] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            sessionUpdateType: "agent_thought_chunk",
            content: "content text"
          }
        }
      },
      options
    );

    expect(direct).toMatchObject({
      type: "agent_message_chunk",
      sessionId: "s2",
      text: "direct text"
    });
    expect(content).toMatchObject({
      type: "agent_thought_chunk",
      text: "content text"
    });
  });

  it("normalizes tool calls with risk", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "tool_call",
            name: "x.ai/fs/read_file",
            arguments: { path: "README.md" },
            status: "started"
          }
        }
      },
      options
    );

    expect(event.type).toBe("tool_call");
    expect(event).toMatchObject({
      name: "x.ai/fs/read_file",
      status: "started",
      risk: "read",
      category: "filesystem"
    });
  });

  it("normalizes memory runtime status, injection, compaction, flush, and dream events", () => {
    const [status] = normalizeUpdate(
      memoryNotification("memory_status", {
        enabled: true,
        message: "Memory toggled on."
      }),
      options
    );
    const [firstTurn] = normalizeUpdate(
      memoryNotification("memory_initial_injection", {
        status: "completed",
        resultCount: 3
      }),
      options
    );
    const [disabled] = normalizeUpdate(memoryNotification("memory_disabled", {}), options);
    const [compaction] = normalizeUpdate(
      memoryNotification("memory_post_compaction_search", {
        state: "done",
        matches: 2
      }),
      options
    );
    const [flush] = normalizeUpdate(
      memoryNotification("memory_flush", {
        status: "saved",
        outputPath: "~/.grok/memory/project/sessions/2026-05-18.md"
      }),
      options
    );
    const [dream] = normalizeUpdate(
      memoryNotification("memory_dream", {
        state: "success",
        path: "~/.grok/memory/project/MEMORY.md"
      }),
      options
    );

    expect(status).toMatchObject({
      type: "memory_runtime",
      kind: "status",
      status: "enabled",
      summary: "Memory toggled on."
    });
    expect(firstTurn).toMatchObject({
      type: "memory_runtime",
      kind: "first_turn_injection",
      status: "completed",
      resultCount: 3,
      summary: "First-turn memory injection completed (3 results)."
    });
    expect(disabled).toMatchObject({
      type: "memory_runtime",
      kind: "status",
      status: "disabled",
      summary: "Memory runtime is disabled."
    });
    expect(compaction).toMatchObject({
      type: "memory_runtime",
      kind: "post_compaction_search",
      status: "completed",
      resultCount: 2,
      summary: "Post-compaction memory search completed (2 results)."
    });
    expect(flush).toMatchObject({
      type: "memory_runtime",
      kind: "flush",
      status: "saved",
      path: "~/.grok/memory/project/sessions/2026-05-18.md",
      summary: "Memory saved by /flush -> ~/.grok/memory/project/sessions/2026-05-18.md."
    });
    expect(dream).toMatchObject({
      type: "memory_runtime",
      kind: "dream",
      status: "saved",
      path: "~/.grok/memory/project/MEMORY.md",
      summary: "Memory consolidated by /dream -> ~/.grok/memory/project/MEMORY.md."
    });
  });

  it("normalizes MCP search_tool and use_tool calls for timeline and inspector surfaces", () => {
    const [searchTool] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "tool_call",
            name: "x.ai/mcp/search_tool",
            arguments: { server: "docs", query: "session/update" },
            status: "completed",
            output: { matches: 2 }
          }
        }
      },
      options
    );
    const [useTool] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "tool_call",
            toolName: "x.ai/mcp/use_tool",
            args: { server: "github", tool: "issues.get", input: { id: 123 } },
            state: "completed",
            result: { status: "ok" }
          }
        }
      },
      options
    );

    expect(searchTool).toMatchObject({
      type: "tool_call",
      name: "x.ai/mcp/search_tool",
      status: "completed",
      arguments: { server: "docs", query: "session/update" },
      output: { matches: 2 },
      risk: "read",
      category: "mcp"
    });
    expect(useTool).toMatchObject({
      type: "tool_call",
      name: "x.ai/mcp/use_tool",
      status: "completed",
      arguments: { server: "github", tool: "issues.get", input: { id: 123 } },
      output: { status: "ok" },
      risk: "unknown",
      category: "mcp"
    });
  });

  it("redacts normalized tool arguments and output even when raw debug is disabled", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "tool_call",
            name: "x.ai/fs/read_file",
            arguments: {
              path: "README.md",
              Authorization: "Bearer secret"
            },
            output: {
              stdout: "safe",
              token: "sk-secret"
            },
            hookAnnotations: [
              {
                source: "PreToolUse hook",
                hookName: "Safe Shell",
                decision: "allowed",
                stdout: "ok token=sk-secret"
              }
            ]
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "tool_call",
      arguments: {
        path: "README.md",
        Authorization: "[redacted]"
      },
      output: {
        stdout: "safe",
        token: "[redacted]"
      },
      annotations: [
        {
          source: "hook",
          label: "Safe Shell",
          status: "allowed",
          output: "ok [redacted]"
        }
      ],
      raw: undefined
    });
    expect(JSON.stringify(event)).not.toContain("sk-secret");
  });

  it("normalizes tool call fallbacks for tool objects, call objects, args, and state", () => {
    const [toolObject] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            tool: { name: "x.ai/fs/write_file" },
            args: { path: "TODO.md" },
            state: "running"
          }
        }
      },
      { ...options, debugRaw: true }
    );
    const [callObject] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            call: { name: "x.ai/terminal/run", arguments: { command: "npm test" } }
          }
        }
      },
      options
    );

    expect(toolObject).toMatchObject({
      type: "tool_call",
      name: "x.ai/fs/write_file",
      status: "running",
      arguments: { path: "TODO.md" },
      risk: "write",
      category: "filesystem",
      raw: expect.any(Object)
    });
    expect(callObject).toMatchObject({
      type: "tool_call",
      name: "x.ai/terminal/run",
      status: "unknown",
      arguments: { command: "npm test" },
      risk: "execute",
      category: "terminal"
    });
  });

  it("normalizes hook errors as fail-open hook failures", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "hook_error",
            hookName: "safe-shell",
            hookEvent: "PreToolUse",
            message: "stderr token=sk-secret",
            output: { stderr: "token=sk-secret" }
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "hook_failure",
      sessionId: "s1",
      hookName: "safe-shell",
      hookEvent: "PreToolUse",
      status: "fail-open",
      failOpen: true,
      summary: "safe-shell failed open: stderr [redacted]",
      output: { stderr: "[redacted]" }
    });
    expect(JSON.stringify(event)).not.toContain("sk-secret");
  });

  it("normalizes tool task ids and sanitized command output", () => {
    const longLine = "x".repeat(2_050);
    const [terminal] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            name: "x.ai/terminal/run",
            taskId: "task-1",
            stdout: `\u001b[31mok\u001b[0m\u0007\n${longLine}`
          }
        }
      },
      options
    );
    const [binary] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            name: "x.ai/background/output",
            args: { id: "bg-1" },
            output: ["safe", "bad\u0000value"]
          }
        }
      },
      options
    );
    const [numeric] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            name: "x.ai/terminal/run",
            output: 0
          }
        }
      },
      options
    );

    expect(terminal).toMatchObject({
      type: "tool_call",
      category: "terminal",
      taskId: "task-1",
      output: expect.stringContaining("ok")
    });
    expect(String((terminal as { output: unknown }).output)).not.toContain("\u001b");
    expect(String((terminal as { output: unknown }).output)).not.toContain("\u0007");
    expect(String((terminal as { output: unknown }).output)).toContain("[line truncated]");
    expect(binary).toMatchObject({
      type: "tool_call",
      category: "background",
      taskId: "bg-1",
      output: ["safe", "[binary-looking output redacted]"]
    });
    expect(numeric).toMatchObject({
      type: "tool_call",
      category: "terminal",
      output: 0
    });
  });

  it("falls back to unknown tool names and empty text when payloads are sparse", () => {
    const [toolEvent] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: { update: { type: "tool_call" } }
      },
      options
    );
    const [messageEvent] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: { update: { type: "agent_message_chunk", content: { value: "ignored" } } }
      },
      options
    );

    expect(toolEvent).toMatchObject({ type: "tool_call", name: "unknown", category: "unknown" });
    expect(messageEvent).toMatchObject({ type: "agent_message_chunk", text: "" });
  });

  it("normalizes documented sessionUpdate fields from Grok ACP", () => {
    const [messageEvent] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "agent_message_chunk",
            content: { text: "hello from grok" }
          }
        }
      },
      options
    );
    const [toolEvent] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "tool_call",
            tool: "x.ai/fs/list",
            status: "completed"
          }
        }
      },
      options
    );

    expect(messageEvent).toMatchObject({
      type: "agent_message_chunk",
      text: "hello from grok"
    });
    expect(toolEvent).toMatchObject({
      type: "tool_call",
      name: "x.ai/fs/list",
      risk: "read",
      category: "filesystem"
    });
  });

  it("normalizes tool call status updates as tool call events", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "tool_call_update",
            tool: "x.ai/terminal/run",
            status: "completed",
            output: "done"
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "tool_call",
      sessionId: "s1",
      name: "x.ai/terminal/run",
      status: "completed",
      category: "terminal",
      output: "done"
    });
  });

  it("normalizes session update permission requests, errors, and notifications", () => {
    const [permission] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "permission_request",
            requestId: "perm-1",
            toolName: "x.ai/fs/write_file",
            reason: "token=secret",
            status: "pending"
          }
        }
      },
      options
    );
    const [error] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "error",
            error: {
              code: "SESSION_WARNING",
              message: "Authorization: Bearer secret",
              recoverable: true
            }
          }
        }
      },
      options
    );
    const [commands] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "available_commands_update",
            availableCommands: [
              { name: "flush", description: "writes memory" },
              { name: "dream", description: "consolidates memory" }
            ]
          }
        }
      },
      options
    );

    expect(permission).toMatchObject({
      type: "permission_requested",
      sessionId: "s1",
      requestId: "perm-1",
      method: "x.ai/fs/write_file",
      status: "pending",
      risk: "write",
      reason: "[redacted]"
    });
    expect(error).toMatchObject({
      type: "error",
      sessionId: "s1",
      code: "SESSION_WARNING",
      message: "[redacted] secret",
      recoverable: true
    });
    expect(commands).toMatchObject({
      type: "session_notification",
      sessionId: "s1",
      kind: "available_commands",
      severity: "info",
      summary: "2 available commands updated.",
      details: { commandCount: 2 }
    });
    expect(JSON.stringify([permission, error, commands])).not.toContain("Bearer secret");
  });

  it("normalizes x.ai session notifications with bounded redacted details", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "x.ai/session_notification",
        params: {
          sessionId: "s1",
          notification: {
            type: "approval_required",
            title: "Approval required",
            message: "Run command with api_key=secret",
            details: { command: "npm test", token: "sk-secret" },
            _meta: { correlationId: "turn-1" }
          }
        }
      },
      { ...options, debugRaw: true }
    );

    expect(event).toMatchObject({
      type: "session_notification",
      sessionId: "s1",
      kind: "approval_required",
      severity: "warning",
      summary: "Approval required: Run command with [redacted]",
      correlationId: "turn-1",
      details: { command: "npm test", token: "[redacted]" },
      raw: expect.any(Object)
    });
    expect(JSON.stringify(event)).not.toContain("sk-secret");
  });

  it("preserves ACP metadata when the source provides routing and causality fields", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          sequence: 12,
          _meta: {
            correlationId: "turn-1",
            parentId: "parent-1",
            targetClientId: "client-1"
          },
          update: {
            type: "agent_message_chunk",
            content: { text: "hello" }
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "agent_message_chunk",
      sessionId: "s1",
      sequence: 12,
      correlationId: "turn-1",
      parentId: "parent-1",
      targetClientId: "client-1",
      source: "acp"
    });
  });

  it("normalizes plans", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            type: "plan",
            entries: [{ id: "1", text: "Inspect repo", status: "done" }]
          }
        }
      },
      options
    );

    expect(event.type).toBe("plan_updated");
    expect(event).toMatchObject({
      entries: [{ id: "1", text: "Inspect repo", status: "done" }]
    });
  });

  it("normalizes plan entries from nested plans, strings, titles, and content", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "plan",
            plan: {
              entries: [
                "String entry",
                { id: 7, title: "Title entry", state: "pending" },
                { content: "Content entry" },
                null
              ]
            }
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "plan_updated",
      entries: [
        { id: "0", text: "String entry" },
        { id: "7", text: "Title entry", status: "pending" },
        { id: "2", text: "Content entry" },
        { id: "3", text: "" }
      ]
    });
  });

  it("normalizes empty plans when no entries are present", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "plan",
            plan: {}
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "plan_updated",
      entries: []
    });
  });

  it("preserves unknown updates as raw events without payload when debug is off", () => {
    const [event] = normalizeUpdate(notification("new_kind", "payload"), options);

    expect(event.type).toBe("raw_acp_event");
    expect(event).toMatchObject({ sessionId: "s1" });
    expect(event.raw).toBeUndefined();
  });

  it("labels sparse session updates as unknown", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {}
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "raw_acp_event",
      label: "unknown session/update: unknown"
    });
  });

  it("includes redacted raw payloads when debug is enabled", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "agent_message_chunk",
            content: { text: "hello" },
            api_key: "sk-secret"
          }
        }
      },
      { ...options, debugRaw: true }
    );

    expect(event.raw).toMatchObject({ api_key: "[redacted]" });
  });

  it("truncates oversized raw debug payloads before exposing them", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "telemetry/update",
        params: {
          payload: "x".repeat(40_000),
          api_key: "sk-secret"
        }
      },
      { ...options, debugRaw: true }
    );

    expect(event).toMatchObject({
      type: "raw_acp_event",
      raw: {
        truncated: true,
        maxBytes: 32 * 1024,
        originalBytes: expect.any(Number),
        preview: expect.any(String)
      }
    });
    expect(JSON.stringify(event.raw)).not.toContain("sk-secret");
  });

  it("truncates oversized normalized tool arguments", () => {
    const [event] = normalizeUpdate(
      {
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          update: {
            type: "tool_call",
            name: "x.ai/fs/write_file",
            arguments: {
              content: "x".repeat(40_000),
              password: "secret"
            }
          }
        }
      },
      options
    );

    expect(event).toMatchObject({
      type: "tool_call",
      category: "filesystem",
      arguments: {
        truncated: true,
        maxBytes: 32 * 1024,
        originalBytes: expect.any(Number),
        preview: expect.any(String)
      }
    });
    expect(JSON.stringify(event)).not.toContain("secret");
  });

  it("normalizes unsupported requests fail-closed", () => {
    const request: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: 7,
      method: "x.ai/terminal/create",
      params: {
        command: "npm test",
        _meta: {
          correlationId: "turn-2",
          parentId: "parent-2",
          targetClientId: "client-2"
        }
      }
    };

    const event = normalizeUnsupportedRequest(request, options);

    expect(event).toMatchObject({
      type: "unsupported_request",
      requestId: 7,
      risk: "execute",
      source: "acp",
      correlationId: "turn-2",
      parentId: "parent-2",
      targetClientId: "client-2"
    });
  });

  it("redacts unsupported request raw payloads when debug is enabled", () => {
    const request: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: null,
      method: "x.ai/fs/read_file",
      params: { Authorization: "Bearer secret" }
    };

    const event = normalizeUnsupportedRequest(request, { ...options, debugRaw: true });

    expect(event).toMatchObject({
      type: "unsupported_request",
      requestId: null,
      risk: "read",
      raw: { params: { Authorization: "[redacted]" } }
    });
  });

  it("classifies tool risks", () => {
    expect(classifyToolRisk("x.ai/fs/read_file")).toBe("read");
    expect(classifyToolRisk("x.ai/fs/write_file")).toBe("write");
    expect(classifyToolRisk("x.ai/terminal/create")).toBe("execute");
    expect(classifyToolRisk("x.ai/oauth/get_url")).toBe("network");
    expect(classifyToolRisk("unknown")).toBe("unknown");
  });

  it("classifies tool categories", () => {
    expect(classifyToolCategory("x.ai/scheduler/create")).toBe("scheduler");
    expect(classifyToolCategory("x.ai/background/list")).toBe("background");
    expect(classifyToolCategory("x.ai/terminal/run")).toBe("terminal");
    expect(classifyToolCategory("x.ai/mcp/search_tool")).toBe("mcp");
    expect(classifyToolCategory("x.ai/memory/recall")).toBe("memory");
    expect(classifyToolCategory("x.ai/todo/update")).toBe("todo");
    expect(classifyToolCategory("x.ai/subagent/task")).toBe("task");
    expect(classifyToolCategory("x.ai/git/status")).toBe("git");
    expect(classifyToolCategory("x.ai/search/rg")).toBe("search");
    expect(classifyToolCategory("x.ai/web/fetch")).toBe("web");
    expect(classifyToolCategory("x.ai/fs/read_file")).toBe("filesystem");
    expect(classifyToolCategory("unknown")).toBe("unknown");
  });
});

function notification(type: string, text: string): JsonRpcNotification {
  return {
    jsonrpc: "2.0",
    method: "session/update",
    params: {
      sessionId: "s1",
      update: {
        type,
        content: { text }
      }
    }
  };
}

function memoryNotification(type: string, update: Record<string, unknown>): JsonRpcNotification {
  return {
    jsonrpc: "2.0",
    method: "session/update",
    params: {
      sessionId: "s1",
      update: {
        type,
        ...update
      }
    }
  };
}
