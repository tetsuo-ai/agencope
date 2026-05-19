import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { AcpClient } from "../../server/acp/AcpClient";
import type { RpcChild } from "../../server/acp/JsonRpcStream";
import { loadConfig } from "../../server/config";

describe("AcpClient", () => {
  it("initializes, authenticates, and creates sessions with sanitized MCP config", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({ AGENTSCOPE_GROK_ARGS: "agent stdio --model grok-cli" }, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: Array<{ type: string; phase?: string; session?: { model?: string } }> = [];
    client.onUpdate((event) => events.push(event));

    expect(client.isConnected()).toBe(false);
    expect(client.currentSession()).toBeNull();
    const initialized = client.initialize();
    child.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: initializeResult()
    }) + "\n");
    await initialized;
    await expect(client.authenticate()).resolves.toBeUndefined();
    expect(JSON.parse(child.writes[0])).toMatchObject({
      method: "initialize",
      params: {
        protocolVersion: "1",
        clientInfo: {
          name: "AgentScope",
          version: "0.0.0"
        },
        capabilities: {
          session: true,
          streaming: true,
          permissions: true
        }
      }
    });
    expect(client.isConnected()).toBe(true);
    expect(client.negotiation()).toMatchObject({
      protocolVersion: "1",
      serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
      capabilities: { session: true, streaming: true, permissions: true },
      extensions: expect.arrayContaining([
        expect.objectContaining({
          category: "filesystem",
          methods: expect.arrayContaining(["x.ai/fs/read_file"]),
          requestSchema: "FilesystemExtensionRequest"
        })
      ]),
      warnings: []
    });
    expect(events.map((event) => `${event.type}:${event.phase ?? ""}`)).toEqual([
      "process_lifecycle:spawn",
      "process_lifecycle:starting",
      "process_lifecycle:ready"
    ]);

    const session = client.newSession(process.cwd(), [
      {
        name: "local",
        command: "node",
        args: ["server.js"],
        enabled: true,
        env: { API_KEY: "sk-secret" },
        headers: { Authorization: "Bearer secret" },
        source: "test",
        sourcePath: "/tmp/mcp.json",
        status: "unknown"
      },
      {
        name: "no-env",
        command: "printf",
        enabled: true
      },
      {
        name: "remote",
        url: "https://docs.x.ai/api/mcp",
        enabled: true
      },
      {
        name: "disabled",
        command: "node",
        enabled: false
      }
    ]);
    const outbound = JSON.parse(child.writes[1]);
    expect(outbound.params.mcpServers).toEqual([
      {
        name: "local",
        command: "node",
        args: ["server.js"],
        env: [{ name: "API_KEY", value: "[redacted]" }]
      },
      {
        name: "no-env",
        command: "printf",
        args: [],
        env: []
      }
    ]);
    expect(outbound).toMatchObject({
      method: "session/new",
      params: {
        cwd: process.cwd()
      }
    });
    expect(JSON.stringify(outbound.params.mcpServers)).not.toContain("sourcePath");
    expect(JSON.stringify(outbound.params.mcpServers)).not.toContain("Authorization");
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 2, result: { sessionId: "s1" } }) + "\n");

    await expect(session).resolves.toMatchObject({ sessionId: "s1", model: "grok-cli" });
    expect(client.currentSession()).toMatchObject({ sessionId: "s1", model: "grok-cli" });
    expect(events.map((event) => event.type)).toContain("session_ready");
    expect(events.find((event) => event.type === "session_ready")).toMatchObject({
      session: {
        model: "grok-cli"
      }
    });
  });

  it("loads existing sessions and accepts nested ACP session IDs", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });

    const loaded = client.createOrLoadSession({
      sessionId: "existing",
      cwd: process.cwd(),
      mcpServers: []
    });
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } }) + "\n");
    await expect(loaded).resolves.toMatchObject({ sessionId: "existing" });

    const emptyLoaded = client.loadSession("", process.cwd(), []);
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 2, result: { ok: true } }) + "\n");
    await expect(emptyLoaded).resolves.toMatchObject({ sessionId: "" });

    const nested = client.newSession(process.cwd(), []);
    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        result: {
          session: {
            id: "nested",
            cwd: "/nested-workspace",
            createdAt: "2026-05-19T00:00:00.000Z",
            model: "nested-model"
          }
        }
      }) + "\n"
    );
    await expect(nested).resolves.toMatchObject({
      sessionId: "nested",
      cwd: "/nested-workspace",
      createdAt: "2026-05-19T00:00:00.000Z",
      model: "nested-model"
    });
  });

  it("records initialize compatibility warnings without failing setup", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });

    const initialized = client.initialize();
    child.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2",
        serverInfo: { name: "future-grok" },
        capabilities: { session: true }
      }
    }) + "\n");

    await initialized;

    expect(client.isConnected()).toBe(true);
    expect(client.negotiation()).toMatchObject({
      protocolVersion: "2",
      serverInfo: { name: "future-grok" },
      capabilities: { session: true },
      warnings: [
        "Expected ACP protocol version 1 but received 2.",
        "ACP server did not confirm required capability: streaming.",
        "ACP server did not confirm required capability: permissions."
      ]
    });

    const sparseChild = fakeChild();
    const sparseClient = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => sparseChild
      }
    });
    const sparseInitialized = sparseClient.initialize();
    sparseChild.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }) + "\n");
    await sparseInitialized;

    expect(sparseClient.negotiation()).toMatchObject({
      protocolVersion: null,
      serverInfo: {},
      capabilities: {},
      warnings: [
        "Expected ACP protocol version 1 but received unknown.",
        "ACP server did not report capabilities.",
        "ACP server did not confirm required capability: session.",
        "ACP server did not confirm required capability: streaming.",
        "ACP server did not confirm required capability: permissions."
      ]
    });
    sparseClient.dispose();
  });

  it("rejects session responses that omit a session id", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });

    const session = client.newSession(process.cwd(), []);
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } }) + "\n");

    await expect(session).rejects.toThrow("sessionId");
  });

  it("emits pending known permission requests and audits decisions", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: Array<{
      type: string;
      targetClientId?: string;
      correlationId?: string;
    }> = [];
    client.onUpdate((event) => events.push(event));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "perm-1",
        method: "permission/request",
        params: {
          toolName: "x.ai/fs/write_file",
          _meta: {
            targetClientId: "client-1",
            correlationId: "turn-1"
          }
        }
      }) + "\n"
    );

    expect(events[0]).toMatchObject({
      type: "permission_requested",
      targetClientId: "client-1",
      correlationId: "turn-1",
      extensionCategory: "filesystem",
      risk: "write"
    });
    await client.sendPermissionDecision("perm-1", "denied");
    expect(events[1]).toMatchObject({
      type: "permission_audit",
      targetClientId: "client-1",
      correlationId: "turn-1"
    });
    expect(child.writes.at(-1)).toContain('"decision":"denied"');
  });

  it("emits known permission requests without ids and falls back to unknown audits", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({ AGENTSCOPE_DEBUG_RAW: "1" }, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: Array<{ type: string; raw?: unknown; method?: string }> = [];
    client.onUpdate((event) => events.push(event));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        method: "session/request_permission",
        params: "not-an-object"
      }) + "\n"
    );
    await client.sendPermissionDecision("missing-request", "approved");

    expect(events[0]).toMatchObject({
      type: "permission_requested",
      method: "session/request_permission",
      operation: "unknown",
      scopeSupport: [
        { scope: "one-time", supported: true },
        {
          scope: "session",
          supported: false,
          reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
        },
        {
          scope: "workspace",
          supported: false,
          reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
        },
        {
          scope: "time-bounded",
          supported: false,
          reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
        }
      ],
      raw: expect.any(Object)
    });
    expect(events[1]).toMatchObject({
      type: "permission_audit",
      method: "unknown",
      status: "approved"
    });
    expect(child.writes).toEqual([]);
  });

  it("blocks unknown host requests", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: string[] = [];
    client.onUpdate((event) => events.push(event.type));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "r1",
        method: "x.ai/terminal/create",
        params: {}
      }) + "\n"
    );

    expect(events).toEqual(["extension_audit", "unsupported_request", "permission_requested"]);
    expect(child.writes.at(-1)).toContain("Request blocked");
  });

  it("includes redacted raw payloads for unsupported host requests in debug mode", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({ AGENTSCOPE_DEBUG_RAW: "1" }, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: unknown[] = [];
    client.onUpdate((event) => events.push(event));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "r1",
        method: "x.ai/terminal/create",
        params: { API_KEY: "sk-secret" }
      }) + "\n"
    );

    expect(events[0]).toMatchObject({
      type: "extension_audit",
      category: "terminal",
      raw: { params: { API_KEY: "[redacted]" } }
    });
    expect(events[1]).toMatchObject({
      type: "unsupported_request",
      extensionCategory: "terminal",
      raw: { params: { API_KEY: "[redacted]" } }
    });
    expect(events[2]).toMatchObject({
      type: "permission_requested",
      extensionCategory: "terminal",
      operation: "terminal",
      scopeSupport: expect.arrayContaining([
        {
          scope: "one-time",
          supported: false,
          reason: "Unsupported permission request blocked by AgentScope fail-closed policy."
        }
      ]),
      raw: { params: { API_KEY: "[redacted]" } }
    });
  });

  it("uses an extended timeout for prompt turns", async () => {
    vi.useFakeTimers();
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child,
        requestTimeoutMs: 10
      }
    });
    let rejected: Error | undefined;

    const promptPromise = client.prompt("session-1", [
      { type: "text", text: "Summarize the repo." }
    ]).catch((error) => {
      rejected = error;
    });

    await vi.advanceTimersByTimeAsync(11);
    await Promise.resolve();

    expect(rejected).toBeUndefined();
    const promptRequest = JSON.parse(child.writes[0]);
    expect(promptRequest).toMatchObject({
      method: "session/prompt",
      params: {
        sessionId: "session-1",
        prompt: [{ type: "text", text: "Summarize the repo." }]
      }
    });

    child.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: promptRequest.id, result: { ok: true, summary: "Done." } }) + "\n"
    );
    await expect(promptPromise).resolves.toMatchObject({
      requestId: promptRequest.id,
      summary: "Done.",
      result: { ok: true, summary: "Done." }
    });
    vi.useRealTimers();
  });

  it("cancels the active prompt request", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });

    const promptPromise = client.prompt("session-1", [
      { type: "text", text: "Stop me" }
    ]).catch((error) => error);
    const request = JSON.parse(child.writes[0]);

    expect(client.cancelPrompt()).toBe(true);
    expect(client.cancelPrompt()).toBe(false);
    expect(JSON.parse(child.writes[1])).toEqual({
      jsonrpc: "2.0",
      method: "$/cancelRequest",
      params: {
        id: request.id,
        reason: "Prompt cancelled by user."
      }
    });
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: request.id, result: { late: true } }) + "\n");

    await expect(promptPromise).resolves.toMatchObject({
      message: "Prompt cancelled by user."
    });
  });

  it("forwards sanitized stream lifecycle events, errors, exits, and dispose", () => {
    const child = fakeChild();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: Array<{ type: string; phase?: string; summary?: string; details?: unknown }> = [];
    client.onUpdate((event) => events.push(event));

    child.stderr.write("Bearer secret\n");
    child.stderr.write(`${"x".repeat(40_000)}\n`);
    child.emit("error", new Error("stream failed"));
    child.emit("exit", 0, null);
    client.dispose();

    expect(errorSpy).toHaveBeenCalledWith("[grok] [redacted]");
    expect(events.map((event) => `${event.type}:${event.phase ?? ""}`)).toEqual([
      "process_lifecycle:stderr",
      "process_lifecycle:stderr",
      "process_lifecycle:crash",
      "process_lifecycle:error",
      "error:",
      "process_lifecycle:exit",
      "error:",
      "process_lifecycle:shutdown"
    ]);
    expect(events[0]).toMatchObject({
      summary: "Grok stderr: [redacted]"
    });
    expect(events[1]).toMatchObject({
      summary: "Grok stderr output truncated for display.",
      details: { truncated: true }
    });
    expect(events[2]).toMatchObject({
      phase: "crash",
      details: { message: "stream failed" }
    });
    expect(events[5]).toMatchObject({
      phase: "exit",
      details: { code: 0, signal: null }
    });
    expect(client.isConnected()).toBe(false);
    expect(child.kill).toHaveBeenCalledWith("SIGTERM");
    errorSpy.mockRestore();
  });

  it("marks dispose exits as intentional shutdown without crash or error", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: Array<{ type: string; phase?: string; details?: unknown; code?: string }> = [];
    client.onUpdate((event) => events.push(event));

    client.dispose();
    child.emit("exit", null, "SIGTERM");

    expect(events.map((event) => `${event.type}:${event.phase ?? ""}`)).toEqual([
      "process_lifecycle:shutdown",
      "process_lifecycle:exit"
    ]);
    expect(events[1]).toMatchObject({
      details: { code: null, signal: "SIGTERM", intentional: true }
    });
  });

  it("does not emit session-ready when no session exists", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const listener = vi.fn();
    client.onUpdate(listener);

    (client as unknown as { emitSessionReady: (loadedFromEnv: boolean) => void })
      .emitSessionReady(false);

    expect(listener).not.toHaveBeenCalled();
  });
});

function fakeChild(): RpcChild & {
  writes: string[];
  stdout: PassThrough;
  stderr: PassThrough;
  emit: (event: "exit" | "error", ...args: unknown[]) => void;
  kill: ReturnType<typeof vi.fn>;
} {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const writes: string[] = [];
  const listeners = new Map<string, Function[]>();
  const child: RpcChild & {
    writes: string[];
    stdout: PassThrough;
    stderr: PassThrough;
    emit: (event: "exit" | "error", ...args: unknown[]) => void;
    kill: ReturnType<typeof vi.fn>;
  } = {
    stdin: {
      write(chunk: string | Uint8Array): boolean {
        writes.push(String(chunk).trim());
        return true;
      }
    } as NodeJS.WritableStream,
    stdout,
    stderr,
    writes,
    kill: vi.fn(),
    on(event: "exit" | "error", listener: Function) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return this;
    },
    emit(event: "exit" | "error", ...args: unknown[]): void {
      for (const listener of listeners.get(event) ?? []) {
        listener(...args);
      }
    }
  };
  return child;
}

function initializeResult() {
  return {
    protocolVersion: "1",
    serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
    capabilities: {
      session: true,
      streaming: true,
      permissions: true
    }
  };
}
