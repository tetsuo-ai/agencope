import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { AgentScopeClientMessage, AgentScopeServerMessage } from "../../src/lib/events";
import { isAllowedOrigin, type AgentScopeConfig } from "../config";
import type { AgentScopeRuntime } from "../runtime";

export function registerWebSocket(
  server: Server,
  runtime: AgentScopeRuntime,
  config: AgentScopeConfig
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    if (request.url !== "/ws") {
      socket.destroy();
      return;
    }

    if (!isAllowedOrigin(request.headers.origin, config.allowedOrigins)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  });

  runtime.onEvent((event) => {
    broadcast(wss, { type: "event", event });
  });

  wss.on("connection", (ws) => {
    send(ws, { type: "state", state: runtime.state() });

    ws.on("message", async (data) => {
      const parsed = parseClientMessage(data.toString());
      if (!parsed.ok) {
        runtime.reportClientError(parsed.error);
        send(ws, { type: "state", state: runtime.state() });
        return;
      }
      const message = parsed.message;

      switch (message.type) {
        case "prompt":
          await runtime.prompt(message.text);
          break;
        case "resetSession":
          await runtime.resetSession();
          break;
        case "loadSession":
          await runtime.loadSession(message.sessionId);
          break;
        case "permission":
          await runtime.permissionDecision(message.requestId, message.decision);
          break;
      }

      send(ws, { type: "state", state: runtime.state() });
    });
  });

  return wss;
}

function broadcast(wss: WebSocketServer, message: AgentScopeServerMessage): void {
  for (const client of wss.clients) {
    send(client, message);
  }
}

function send(ws: WebSocket, message: AgentScopeServerMessage): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

type ParseResult =
  | { ok: true; message: AgentScopeClientMessage }
  | { ok: false; error: string };

function parseClientMessage(value: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as AgentScopeClientMessage;
  } catch {
    return { ok: false, error: "Invalid WebSocket JSON message." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Invalid WebSocket message shape." };
  }

  const message = parsed as Record<string, unknown>;
  switch (message.type) {
    case "prompt":
      return typeof message.text === "string"
        ? { ok: true, message: { type: "prompt", text: message.text } }
        : { ok: false, error: "Prompt message requires a text field." };
    case "resetSession":
      return { ok: true, message: { type: "resetSession" } };
    case "loadSession":
      return typeof message.sessionId === "string"
        ? { ok: true, message: { type: "loadSession", sessionId: message.sessionId } }
        : { ok: false, error: "Load session message requires a sessionId field." };
    case "permission":
      if (
        (typeof message.requestId === "string" || typeof message.requestId === "number") &&
        (message.decision === "approved" || message.decision === "denied")
      ) {
        return {
          ok: true,
          message: {
            type: "permission",
            requestId: message.requestId,
            decision: message.decision
          }
        };
      }
      return { ok: false, error: "Permission message requires requestId and decision fields." };
    default:
      return { ok: false, error: "Unknown WebSocket message type." };
  }
}
