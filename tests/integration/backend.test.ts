import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../../server/app";
import { loadConfig } from "../../server/config";
import type { AgentScopeRuntime } from "../../server/runtime";
import type { AgentScopeServerMessage } from "../../src/lib/events";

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
      debugRaw: false
    });
    expect(session).toMatchObject({
      sessionId: "mock-session-001",
      workspace: process.cwd()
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

    const thought = waitForEvent(ws, "agent_thought_chunk");
    const tool = waitForEvent(ws, "tool_call");
    const plan = waitForEvent(ws, "plan_updated");
    const message = waitForEvent(ws, "agent_message_chunk");
    ws.send(JSON.stringify({ type: "prompt", text: "Summarize the repo." }));

    await expect(thought).resolves.toMatchObject({
      type: "event",
      event: { type: "agent_thought_chunk", text: /Inspecting repository context/ }
    });
    await expect(tool).resolves.toMatchObject({
      type: "event",
      event: { type: "tool_call", name: "x.ai/fs/list", risk: "read" }
    });
    await expect(plan).resolves.toMatchObject({
      type: "event",
      event: { type: "plan_updated", entries: expect.arrayContaining([
        expect.objectContaining({ text: "Read repository structure" })
      ]) }
    });
    await expect(message).resolves.toMatchObject({
      type: "event",
      event: { type: "agent_message_chunk", text: /mocked Grok Build ACP events/ }
    });
  });

  it("broadcasts runtime updates to multiple WebSocket clients", async () => {
    const app = await startTestApp();
    apps.push(app);
    const sender = await connectWebSocket(app.wsUrl);
    const receiver = await connectWebSocket(app.wsUrl);
    app.sockets.push(sender, receiver);

    await waitForMessage(sender, (message) => message.type === "state");
    await waitForMessage(receiver, (message) => message.type === "state");
    const senderMessage = waitForEvent(sender, "agent_message_chunk");
    const receiverMessage = waitForEvent(receiver, "agent_message_chunk");

    sender.send(JSON.stringify({ type: "prompt", text: "Summarize the repo." }));

    await expect(senderMessage).resolves.toMatchObject({ event: { type: "agent_message_chunk" } });
    await expect(receiverMessage).resolves.toMatchObject({ event: { type: "agent_message_chunk" } });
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
      [{ type: "prompt" }, "Prompt message requires a text field."],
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

    const unsupported = waitForEvent(ws, "unsupported_request");
    const permission = waitForEvent(ws, "permission_requested");
    ws.send(JSON.stringify({ type: "prompt", text: "Trigger permission request." }));

    await expect(unsupported).resolves.toMatchObject({
      event: { type: "unsupported_request", method: "x.ai/terminal/create", risk: "execute" }
    });
    await expect(permission).resolves.toMatchObject({
      event: {
        type: "permission_requested",
        method: "x.ai/terminal/create",
        status: "unsupported"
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
  eventType: string
): Promise<AgentScopeServerMessage> {
  return waitForMessage(
    ws,
    (message) => message.type === "event" && message.event.type === eventType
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
