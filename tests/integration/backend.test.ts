import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../../server/app";
import { loadConfig } from "../../server/config";
import type { AgentScopeRuntime } from "../../server/runtime";
import type { AgentScopeServerMessage } from "../../src/lib/events";
import { AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES } from "../../src/lib/security";

const messageBuffers = new WeakMap<WebSocket, AgentScopeServerMessage[]>();

describe("backend integration", () => {
  const apps: TestApp[] = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it("starts against fake Grok and exposes health/session metadata", async () => {
    const app = await startTestApp();
    apps.push(app);

    const health = await fetchJson(`${app.httpUrl}/health`);
    const session = await fetchJson(`${app.httpUrl}/api/session`);

    expect(health).toMatchObject({
      ok: true,
      connection: "connected",
      grokConnected: true,
      debugRaw: false,
      release: {
        name: "AgentScope",
        buildMode: "test",
        debugRaw: false,
        acpProtocolVersion: "1",
        grokVersion: "0.0.0"
      },
      acp: {
        protocolVersion: "1",
        serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
        capabilities: { session: true, streaming: true, permissions: true },
        warnings: []
      }
    });
    expect(session).toMatchObject({
      schemaVersion: 1,
      session: {
        sessionId: "mock-session-001",
        workspace: process.cwd(),
        model: "grok-build"
      }
    });
  });

  it("streams prompt events over WebSocket in order", async () => {
    const app = await startTestApp();
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);

    const snapshot = await waitForMessage(ws, (message) => message.type === "state");
    expect(snapshot).toMatchObject({
      type: "state",
      state: { connection: "connected" }
    });

    const running = waitForMessage(
      ws,
      (entry) => entry.type === "state" && entry.state.promptStatus === "running"
    );
    const userPrompt = waitForEvent(ws, "user_prompt");
    const thought = waitForEvent(ws, "agent_thought_chunk");
    const tool = waitForEvent(ws, "tool_call");
    const plan = waitForEvent(ws, "plan_updated");
    const message = waitForEvent(ws, "agent_message_chunk");
    const result = waitForEvent(ws, "prompt_result");
    const completeState = waitForMessage(
      ws,
      (entry) => entry.type === "state" && entry.state.promptStatus === "complete"
    );
    ws.send(JSON.stringify({
      type: "prompt",
      text: "Summarize the repo.",
      parts: [{ type: "text", text: "Summarize the repo." }]
    }));

    await expect(running).resolves.toMatchObject({
      type: "state",
      state: { promptStatus: "running" }
    });
    const userPromptEvent = await userPrompt;
    const thoughtEvent = await thought;
    const toolEvent = await tool;
    const planEvent = await plan;
    const messageEvent = await message;
    await expect(result).resolves.toMatchObject({
      event: {
        type: "prompt_result",
        status: "complete",
        summary: "Prompt completed.",
        requestId: expect.any(Number)
      }
    });
    await expect(completeState).resolves.toMatchObject({
      type: "state",
      state: { promptStatus: "complete" }
    });

    expect(userPromptEvent).toMatchObject({
      type: "event",
      event: {
        type: "user_prompt",
        text: "Summarize the repo.",
        summary: "Submitted 1 prompt part: Summarize the repo.",
        source: "client",
        correlationId: expect.any(String),
        targetClientId: expect.any(String),
        sequence: expect.any(Number)
      }
    });
    expect(thoughtEvent).toMatchObject({
      type: "event",
      event: {
        type: "agent_thought_chunk",
        text: /Inspecting repository context/,
        source: "acp",
        correlationId: expect.any(String),
        targetClientId: expect.any(String),
        sequence: expect.any(Number)
      }
    });
    expect(toolEvent).toMatchObject({
      type: "event",
      event: { type: "tool_call", name: "x.ai/fs/list", risk: "read", category: "filesystem" }
    });
    expect(planEvent).toMatchObject({
      type: "event",
      event: { type: "plan_updated", entries: expect.arrayContaining([
        expect.objectContaining({ text: "Read repository structure" })
      ]) }
    });
    expect(messageEvent).toMatchObject({
      type: "event",
      event: { type: "agent_message_chunk", text: /mocked Grok Build ACP events/ }
    });
    const sequences = [userPromptEvent, thoughtEvent, toolEvent, planEvent, messageEvent].map((entry) => {
      if (entry.type !== "event") {
        throw new Error("Expected event envelope");
      }
      return entry.event.sequence;
    });
    expect(sequences).toEqual([...sequences].sort((left, right) => Number(left) - Number(right)));
  });

  it("streams normalized session update variants over WebSocket", async () => {
    const app = await startTestApp({ fakeMode: "session-update-variants" });
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    const permission = waitForEvent(ws, "permission_requested");
    const toolUpdate = waitForEvent(ws, "tool_call");
    const runtimeActivity = waitForEvent(ws, "runtime_activity");
    const error = waitForEvent(ws, "error");
    const commands = waitForMessage(
      ws,
      (message) => message.type === "event" &&
        message.event.type === "session_notification" &&
        message.event.kind === "available_commands"
    );
    const notification = waitForMessage(
      ws,
      (message) => message.type === "event" &&
        message.event.type === "session_notification" &&
        message.event.kind === "turn_complete"
    );

    ws.send(JSON.stringify({ type: "prompt", text: "stream variants" }));

    await expect(permission).resolves.toMatchObject({
      event: {
        type: "permission_requested",
        sessionId: "mock-session-001",
        method: "x.ai/fs/write_file",
        status: "pending",
        risk: "write"
      }
    });
    await expect(toolUpdate).resolves.toMatchObject({
      event: {
        type: "tool_call",
        sessionId: "mock-session-001",
        name: "x.ai/terminal/run",
        status: "completed",
        category: "terminal",
        output: "ok"
      }
    });
    await expect(runtimeActivity).resolves.toMatchObject({
      event: {
        type: "runtime_activity",
        sessionId: "mock-session-001",
        kind: "diff",
        status: "completed",
        target: "src/App.tsx",
        risk: "read"
      }
    });
    await expect(error).resolves.toMatchObject({
      event: {
        type: "error",
        sessionId: "mock-session-001",
        code: "SESSION_WARNING",
        message: "recoverable warning",
        recoverable: true
      }
    });
    await expect(commands).resolves.toMatchObject({
      event: {
        type: "session_notification",
        sessionId: "mock-session-001",
        kind: "available_commands",
        summary: "2 available commands updated."
      }
    });
    await expect(notification).resolves.toMatchObject({
      event: {
        type: "session_notification",
        sessionId: "mock-session-001",
        kind: "turn_complete",
        summary: "Turn complete"
      }
    });
  });

  it("broadcasts untargeted updates and isolates targeted prompt updates", async () => {
    const app = await startTestApp();
    apps.push(app);
    const sender = await connectWebSocket(app.wsUrl);
    const receiver = await connectWebSocket(app.wsUrl);
    app.sockets.push(sender, receiver);

    await waitForMessage(sender, (message) => message.type === "state");
    await waitForMessage(receiver, (message) => message.type === "state");
    const senderGlobal = waitForEvent(sender, "error");
    const receiverGlobal = waitForEvent(receiver, "error");

    app.runtime.reportClientError("Global runtime notice.", "GLOBAL_NOTICE");

    const senderGlobalMessage = await senderGlobal;
    const receiverGlobalMessage = await receiverGlobal;
    expect(senderGlobalMessage).toMatchObject({
      event: { type: "error", code: "GLOBAL_NOTICE" }
    });
    expect(receiverGlobalMessage).toMatchObject({
      event: { type: "error", code: "GLOBAL_NOTICE" }
    });
    if (senderGlobalMessage.type !== "event" || receiverGlobalMessage.type !== "event") {
      throw new Error("Expected event envelopes");
    }
    expect(senderGlobalMessage.event.targetClientId).toBeUndefined();
    expect(receiverGlobalMessage.event.targetClientId).toBeUndefined();

    const senderMessage = waitForEvent(sender, "agent_message_chunk");

    sender.send(JSON.stringify({ type: "prompt", text: "Summarize the repo." }));

    await expect(senderMessage).resolves.toMatchObject({
      event: {
        type: "agent_message_chunk",
        targetClientId: expect.any(String),
        correlationId: expect.any(String)
      }
    });
    await expect(waitForEvent(receiver, "agent_message_chunk", 250)).rejects.toThrow(
      "Timed out waiting for WebSocket message"
    );
  });

  it("turns invalid WebSocket messages into visible recoverable errors", async () => {
    const app = await startTestApp();
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    const errorEvent = waitForEvent(ws, "error");
    ws.send("not json");

    await expect(errorEvent).resolves.toMatchObject({
      type: "event",
      event: {
        type: "error",
        code: "CLIENT_MESSAGE_INVALID",
        recoverable: true,
        message: "Invalid WebSocket JSON message."
      }
    });
    const health = await fetchJson(`${app.httpUrl}/health`);
    expect(health).toMatchObject({ ok: true, connection: "connected" });
  });

  it("validates every supported WebSocket command shape", async () => {
    const app = await startTestApp({ fakeMode: "known-permission-request" });
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    for (const [payload, expectedMessage] of [
      [null, "Invalid WebSocket message shape."],
      [{ type: "prompt" }, "Prompt message requires text or text parts."],
      [{ type: "loadSession" }, "Load session message requires a sessionId field."],
      [
        { type: "permission", requestId: null, decision: "approved" },
        "Permission message requires requestId and decision fields."
      ],
      [{ type: "unknown" }, "Unknown WebSocket message type."]
    ] as const) {
      const error = waitForMessage(
        ws,
        (message) =>
          message.type === "event" &&
          message.event.type === "error" &&
          message.event.message === expectedMessage
      );
      ws.send(JSON.stringify(payload));
      await expect(error).resolves.toMatchObject({
        event: { type: "error", message: expectedMessage }
      });
    }

    const largeError = waitForMessage(
      ws,
      (message) =>
        message.type === "event" &&
        message.event.type === "error" &&
        message.event.message === "WebSocket message is too large."
    );
    ws.send("x".repeat(AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES + 1));
    await expect(largeError).resolves.toMatchObject({
      event: { type: "error", code: "CLIENT_MESSAGE_INVALID" }
    });

    ws.send(JSON.stringify({ type: "resetSession" }));
    await waitForMessage(
      ws,
      (message) => message.type === "state" && message.state.session.sessionId === "mock-session-001"
    );

    ws.send(JSON.stringify({ type: "loadSession", sessionId: "loaded-via-ws" }));
    await waitForMessage(
      ws,
      (message) => message.type === "state" && message.state.session.sessionId === "loaded-via-ws"
    );

    const noPrompt = waitForMessage(
      ws,
      (message) =>
        message.type === "event" &&
        message.event.type === "error" &&
        message.event.code === "PROMPT_NOT_RUNNING"
    );
    ws.send(JSON.stringify({ type: "cancelPrompt" }));
    await expect(noPrompt).resolves.toMatchObject({
      event: {
        type: "error",
        code: "PROMPT_NOT_RUNNING",
        message: "No prompt is currently running."
      }
    });

    const unsupportedAttachment = waitForMessage(
      ws,
      (message) =>
        message.type === "event" &&
        message.event.type === "error" &&
        message.event.code === "PROMPT_ATTACHMENTS_UNSUPPORTED"
    );
    ws.send(JSON.stringify({
      type: "prompt",
      text: "Inspect this file.",
      attachments: [{ type: "file_reference", path: "src/App.tsx", status: "placeholder" }]
    }));
    await expect(unsupportedAttachment).resolves.toMatchObject({
      event: {
        type: "error",
        code: "PROMPT_ATTACHMENTS_UNSUPPORTED",
        message: "Prompt attachments are not uploaded by AgentScope yet. Add @file references as prompt text instead."
      }
    });

    const permission = waitForEvent(ws, "permission_requested");
    const audit = waitForEvent(ws, "permission_audit");
    ws.send(JSON.stringify({ type: "prompt", text: "Trigger known permission." }));
    await expect(permission).resolves.toMatchObject({
      event: { type: "permission_requested", status: "pending" }
    });
    ws.send(JSON.stringify({ type: "permission", requestId: "known-request-1", decision: "denied" }));
    await expect(audit).resolves.toMatchObject({
      event: { type: "permission_audit", status: "denied" }
    });
  });

  it("restores in-flight prompt state across reconnect and cancels by stable client ID", async () => {
    const app = await startTestApp({ fakeMode: "hang-prompt" });
    apps.push(app);
    const stableUrl = `${app.wsUrl}?clientId=client-reconnect-test`;
    const ws = await connectWebSocket(stableUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    const runningState = waitForMessage(
      ws,
      (message) => message.type === "state" && message.state.promptStatus === "running"
    );
    ws.send(JSON.stringify({ type: "prompt", text: "Keep running." }));
    await expect(runningState).resolves.toMatchObject({
      state: { promptStatus: "running" }
    });

    ws.close();
    const reconnected = await connectWebSocket(stableUrl);
    app.sockets.push(reconnected);
    const reconnectLifecycle = waitForMessage(
      reconnected,
      (message) =>
        message.type === "event" &&
        message.event.type === "process_lifecycle" &&
        message.event.phase === "reconnect"
    );
    const restoredState = waitForMessage(
      reconnected,
      (message) => message.type === "state" && message.state.promptStatus === "running"
    );
    await expect(restoredState).resolves.toMatchObject({
      state: { promptStatus: "running" }
    });
    await expect(reconnectLifecycle).resolves.toMatchObject({
      event: {
        type: "process_lifecycle",
        phase: "reconnect",
        source: "runtime"
      }
    });

    const duplicate = waitForMessage(
      reconnected,
      (message) =>
        message.type === "event" &&
        message.event.type === "error" &&
        message.event.code === "PROMPT_ALREADY_RUNNING"
    );
    reconnected.send(JSON.stringify({ type: "prompt", text: "Duplicate while running." }));
    await expect(duplicate).resolves.toMatchObject({
      event: { type: "error", code: "PROMPT_ALREADY_RUNNING" }
    });

    const cancelled = waitForMessage(
      reconnected,
      (message) =>
        message.type === "event" &&
        message.event.type === "error" &&
        message.event.code === "PROMPT_CANCELLED"
    );
    const result = waitForEvent(reconnected, "prompt_result");
    const finalState = waitForMessage(
      reconnected,
      (message) => message.type === "state" && message.state.promptStatus === "error"
    );
    reconnected.send(JSON.stringify({ type: "cancelPrompt" }));
    await expect(cancelled).resolves.toMatchObject({
      event: { type: "error", code: "PROMPT_CANCELLED" }
    });
    await expect(result).resolves.toMatchObject({
      event: { type: "prompt_result", status: "cancelled" }
    });
    await expect(finalState).resolves.toMatchObject({
      state: { promptStatus: "error" }
    });
    expect(app.runtime.diagnostics().process.reconnectAttempts).toBeGreaterThanOrEqual(1);
  });

  it("surfaces prompt failures as final result state", async () => {
    const app = await startTestApp({ fakeMode: "prompt-error" });
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    const error = waitForEvent(ws, "error");
    const result = waitForEvent(ws, "prompt_result");
    const finalState = waitForMessage(
      ws,
      (message) => message.type === "state" && message.state.promptStatus === "error"
    );
    ws.send(JSON.stringify({ type: "prompt", text: "Fail." }));

    await expect(error).resolves.toMatchObject({
      event: { type: "error", code: "PROMPT_FAILED" }
    });
    await expect(result).resolves.toMatchObject({
      event: { type: "prompt_result", status: "error", summary: expect.stringContaining("prompt failed") }
    });
    await expect(finalState).resolves.toMatchObject({
      state: { promptStatus: "error" }
    });
  });

  it("destroys upgrades for non-WebSocket paths and accepts localhost origins", async () => {
    const app = await startTestApp();
    apps.push(app);

    await expect(connectWebSocket(app.wsUrl.replace("/ws", "/not-ws"))).rejects.toThrow(
      /socket hang up|Unexpected server response/
    );

    const ws = await connectWebSocket(app.wsUrl, "http://localhost:5173");
    app.sockets.push(ws);
    await expect(waitForMessage(ws, (message) => message.type === "state")).resolves.toMatchObject({
      type: "state"
    });

    const invalidClientId = await connectWebSocket(`${app.wsUrl}?clientId=not-valid`, "http://localhost:5173");
    app.sockets.push(invalidClientId);
    await expect(waitForMessage(invalidClientId, (message) => message.type === "state")).resolves.toMatchObject({
      type: "state"
    });
  });

  it("rejects non-local WebSocket origins", async () => {
    const app = await startTestApp();
    apps.push(app);

    await expect(connectWebSocket(app.wsUrl, "https://example.com")).rejects.toThrow(
      /403|Unexpected server response/
    );
  });

  it("omits raw ACP payloads by default and exposes redacted raw payloads only in debug mode", async () => {
    const defaultApp = await startTestApp();
    apps.push(defaultApp);
    const defaultWs = await connectWebSocket(defaultApp.wsUrl);
    defaultApp.sockets.push(defaultWs);
    await waitForMessage(defaultWs, (message) => message.type === "state");
    const defaultMessage = waitForEvent(defaultWs, "agent_message_chunk");
    defaultWs.send(JSON.stringify({ type: "prompt", text: "Summarize the repo." }));
    const defaultEvent = await defaultMessage;
    expect(defaultEvent.type).toBe("event");
    if (defaultEvent.type !== "event") {
      throw new Error("Expected event message");
    }
    expect(defaultEvent).toMatchObject({ event: { type: "agent_message_chunk" } });
    expect(defaultEvent.event.raw).toBeUndefined();

    const debugApp = await startTestApp({ debugRaw: true });
    apps.push(debugApp);
    const debugWs = await connectWebSocket(debugApp.wsUrl);
    debugApp.sockets.push(debugWs);
    await waitForMessage(debugWs, (message) => message.type === "state");
    const debugMessage = waitForEvent(debugWs, "agent_message_chunk");
    debugWs.send(JSON.stringify({ type: "prompt", text: "Summarize the repo." }));
    const event = await debugMessage;

    expect(event).toMatchObject({
      event: { type: "agent_message_chunk", raw: expect.any(Object) }
    });
  });

  it("keeps health green for unknown Grok responses", async () => {
    const app = await startTestApp({ fakeMode: "unknown-response" });
    apps.push(app);

    const health = await fetchJson(`${app.httpUrl}/health`);
    expect(health).toMatchObject({
      ok: true,
      connection: "connected",
      errors: []
    });
  });

  it("fails closed for unsupported ACP host requests", async () => {
    const app = await startTestApp({ fakeMode: "permission-request" });
    apps.push(app);
    const ws = await connectWebSocket(app.wsUrl);
    app.sockets.push(ws);
    await waitForMessage(ws, (message) => message.type === "state");

    const audit = waitForEvent(ws, "extension_audit");
    const unsupported = waitForEvent(ws, "unsupported_request");
    const permission = waitForEvent(ws, "permission_requested");
    ws.send(JSON.stringify({ type: "prompt", text: "Trigger permission request." }));

    await expect(audit).resolves.toMatchObject({
      event: {
        type: "extension_audit",
        method: "x.ai/terminal/create",
        category: "terminal",
        status: "blocked",
        risk: "execute"
      }
    });
    await expect(unsupported).resolves.toMatchObject({
      event: {
        type: "unsupported_request",
        method: "x.ai/terminal/create",
        risk: "execute",
        extensionCategory: "terminal"
      }
    });
    await expect(permission).resolves.toMatchObject({
      event: {
        type: "permission_requested",
        method: "x.ai/terminal/create",
        status: "unsupported",
        extensionCategory: "terminal"
      }
    });
  });
});

interface StartOptions {
  debugRaw?: boolean;
  fakeMode?: string;
}

interface TestApp {
  httpUrl: string;
  wsUrl: string;
  runtime: AgentScopeRuntime;
  server: Server;
  sockets: WebSocket[];
  close: () => Promise<void>;
}

async function startTestApp(options: StartOptions = {}): Promise<TestApp> {
  const previousMode = process.env.AGENTSCOPE_FAKE_GROK_MODE;
  if (options.fakeMode) {
    process.env.AGENTSCOPE_FAKE_GROK_MODE = options.fakeMode;
  } else {
    delete process.env.AGENTSCOPE_FAKE_GROK_MODE;
  }

  const config = loadConfig(
    {
      AGENTSCOPE_GROK_BIN: process.execPath,
      AGENTSCOPE_GROK_ARGS: "tests/fixtures/mock-grok-agent.mjs",
      AGENTSCOPE_DEBUG_RAW: options.debugRaw ? "1" : "0"
    },
    process.cwd()
  );
  const { server, runtime } = createApp(config);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  await runtime.start();

  if (previousMode === undefined) {
    delete process.env.AGENTSCOPE_FAKE_GROK_MODE;
  } else {
    process.env.AGENTSCOPE_FAKE_GROK_MODE = previousMode;
  }

  const address = server.address() as AddressInfo;
  const httpUrl = `http://127.0.0.1:${address.port}`;
  const sockets: WebSocket[] = [];
  return {
    httpUrl,
    wsUrl: `ws://127.0.0.1:${address.port}/ws`,
    runtime,
    server,
    sockets,
    close: async () => {
      for (const socket of sockets) {
        socket.close();
      }
      runtime.dispose();
      server.closeAllConnections();
      if (server.listening) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    }
  };
}

async function connectWebSocket(
  url: string,
  origin = "http://127.0.0.1:5173"
): Promise<WebSocket> {
  const ws = new WebSocket(url, { headers: { Origin: origin } });
  const buffer: AgentScopeServerMessage[] = [];
  messageBuffers.set(ws, buffer);
  ws.on("message", (data) => {
    buffer.push(JSON.parse(data.toString()) as AgentScopeServerMessage);
  });
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
    ws.once("unexpected-response", (_request, response) => {
      reject(new Error(`Unexpected server response: ${response.statusCode}`));
    });
  });
  return ws;
}

function waitForEvent(
  ws: WebSocket,
  eventType: string,
  timeoutMs?: number
): Promise<AgentScopeServerMessage> {
  return waitForMessage(
    ws,
    (message) => message.type === "event" && message.event.type === eventType,
    timeoutMs
  );
}

function waitForMessage(
  ws: WebSocket,
  predicate: (message: AgentScopeServerMessage) => boolean,
  timeoutMs = 5_000
): Promise<AgentScopeServerMessage> {
  const buffer = messageBuffers.get(ws) ?? [];
  const existingIndex = buffer.findIndex(predicate);
  if (existingIndex >= 0) {
    const [message] = buffer.splice(existingIndex, 1);
    return Promise.resolve(message);
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Timed out waiting for WebSocket message"));
    }, timeoutMs);
    const onMessage = (data: WebSocket.RawData) => {
      const message = JSON.parse(data.toString()) as AgentScopeServerMessage;
      if (!predicate(message)) {
        return;
      }
      cleanup();
      resolve(message);
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      clearTimeout(timeout);
      ws.off("message", onMessage);
      ws.off("error", onError);
    };
    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url);
  expect(response.ok).toBe(true);
  return response.json() as Promise<Record<string, unknown>>;
}
