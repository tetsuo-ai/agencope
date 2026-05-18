import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import {
  parseClientMessageJson,
  serverEventMessage,
  serverStateMessage,
  type AgentScopeServerMessage
} from "../../src/lib/events";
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
    broadcast(wss, serverEventMessage(event));
  });

  wss.on("connection", (ws) => {
    send(ws, serverStateMessage(runtime.state()));

    ws.on("message", async (data) => {
      const parsed = parseClientMessageJson(data.toString());
      if (!parsed.ok) {
        runtime.reportClientError(parsed.error);
        send(ws, serverStateMessage(runtime.state()));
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

      send(ws, serverStateMessage(runtime.state()));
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
