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
      const message = parseClientMessage(data.toString());
      if (!message) {
        return;
      }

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
          // Permission decisions are wired in the UI and event model. Known ACP
          // request approval flows stay blocked until request types are mapped.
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

function parseClientMessage(value: string): AgentScopeClientMessage | null {
  try {
    const parsed = JSON.parse(value) as AgentScopeClientMessage;
    if (
      parsed.type === "prompt" ||
      parsed.type === "resetSession" ||
      parsed.type === "loadSession" ||
      parsed.type === "permission"
    ) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}
