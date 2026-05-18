import { describe, expect, it } from "vitest";
import type { JsonRpcNotification, JsonRpcRequest } from "../../server/acp/AcpTypes";
import {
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

  it("normalizes thought chunks separately", () => {
    const [event] = normalizeUpdate(notification("agent_thought_chunk", "thinking"), options);

    expect(event.type).toBe("agent_thought_chunk");
    expect(event).toMatchObject({ text: "thinking" });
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
      risk: "read"
    });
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
      risk: "read"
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

  it("preserves unknown updates as raw events without payload when debug is off", () => {
    const [event] = normalizeUpdate(notification("new_kind", "payload"), options);

    expect(event.type).toBe("raw_acp_event");
    expect(event.raw).toBeUndefined();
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

  it("normalizes unsupported requests fail-closed", () => {
    const request: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: 7,
      method: "x.ai/terminal/create",
      params: { command: "npm test" }
    };

    const event = normalizeUnsupportedRequest(request, options);

    expect(event).toMatchObject({
      type: "unsupported_request",
      requestId: 7,
      risk: "execute"
    });
  });

  it("classifies tool risks", () => {
    expect(classifyToolRisk("x.ai/fs/read_file")).toBe("read");
    expect(classifyToolRisk("x.ai/fs/write_file")).toBe("write");
    expect(classifyToolRisk("x.ai/terminal/create")).toBe("execute");
    expect(classifyToolRisk("x.ai/oauth/get_url")).toBe("network");
    expect(classifyToolRisk("unknown")).toBe("unknown");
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
