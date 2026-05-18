import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectAgentScope, httpApiUrl, websocketUrl } from "../../src/lib/client";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION, type AgentScopeState } from "../../src/lib/events";

describe("client websocketUrl", () => {
  it("connects directly to the backend port during local Vite development", () => {
    const location = new URL("http://127.0.0.1:5173/");

    expect(websocketUrl(location)).toBe("ws://127.0.0.1:5179/ws");
  });

  it("builds production and secure WebSocket URLs", () => {
    expect(websocketUrl(new URL("https://example.test/app"))).toBe(
      "wss://example.test/ws"
    );
    expect(websocketUrl(new URL("https://localhost:3000/app"))).toBe(
      "wss://localhost:5179/ws"
    );
    expect(websocketUrl(new URL("http://localhost:5179/app"))).toBe(
      "ws://localhost:5179/ws"
    );
  });

  it("uses explicit configured WebSocket URLs", () => {
    const location = new URL("https://example.test/app");

    expect(websocketUrl(location, "ws://127.0.0.1:9999/ws")).toBe(
      "ws://127.0.0.1:9999/ws"
    );
  });
});

describe("client httpApiUrl", () => {
  it("uses relative API paths without an explicit backend WebSocket URL", () => {
    expect(httpApiUrl("/api/doctor", undefined)).toBe("/api/doctor");
  });

  it("derives HTTP API URLs from configured WebSocket URLs", () => {
    expect(httpApiUrl("/api/doctor", "ws://127.0.0.1:6179/ws")).toBe(
      "http://127.0.0.1:6179/api/doctor"
    );
    expect(httpApiUrl("/health", "wss://agent.example.test/ws?debug=1")).toBe(
      "https://agent.example.test/health"
    );
  });
});

describe("connectAgentScope", () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal("WebSocket", FakeWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes server state, events, close, and error callbacks", () => {
    const onState = vi.fn();
    const onEvent = vi.fn();
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const onError = vi.fn();

    connectAgentScope(
      { onState, onEvent, onOpen, onClose, onError },
      "ws://127.0.0.1:5179/ws"
    );
    const socket = FakeWebSocket.instances[0];
    const state = connectedState();

    socket.emit("open");
    socket.emit("message", {
      data: JSON.stringify({ type: "state", state })
    });
    socket.emit("message", {
      data: JSON.stringify({
        type: "event",
        event: {
          id: "m1",
          type: "agent_message_chunk",
          timestamp: new Date().toISOString(),
          text: "hello"
        }
      })
    });
    socket.emit("message", { data: { not: "a string" } });
    socket.emit("message", { data: "not json" });
    socket.emit("message", { data: JSON.stringify({ type: "unknown" }) });
    socket.emit("error");
    socket.emit("close");

    expect(socket.url).toBe("ws://127.0.0.1:5179/ws");
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onState).toHaveBeenCalledWith(state);
    expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ text: "hello" }));
    expect(onError).toHaveBeenCalledWith("WebSocket connection failed.");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("sends serialized client messages only while open", () => {
    const connection = connectAgentScope(
      { onState: vi.fn(), onEvent: vi.fn() },
      "ws://127.0.0.1:5179/ws"
    );
    const socket = FakeWebSocket.instances[0];

    connection.send({ type: "prompt", text: "hello" });
    socket.readyState = FakeWebSocket.CLOSED;
    connection.send({ type: "prompt", text: "ignored" });
    connection.close();

    expect(socket.sent.map((message) => JSON.parse(message))).toEqual([
      { schemaVersion: 1, type: "prompt", text: "hello" }
    ]);
    expect(socket.closed).toBe(true);
  });
});

class FakeWebSocket {
  static readonly OPEN = 1;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];
  readonly listeners = new Map<string, Array<(event: any) => void>>();
  readonly sent: string[] = [];
  readyState = FakeWebSocket.OPEN;
  closed = false;

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener(event: string, handler: (event: any) => void): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), handler]);
  }

  send(message: string): void {
    this.sent.push(message);
  }

  close(): void {
    this.closed = true;
    this.readyState = FakeWebSocket.CLOSED;
  }

  emit(event: string, payload: unknown = {}): void {
    for (const handler of this.listeners.get(event) ?? []) {
      handler(payload);
    }
  }
}

function connectedState(): AgentScopeState {
  return {
    connection: "connected",
    promptStatus: "idle",
    session: { sessionId: "s1", workspace: "/repo" },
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
