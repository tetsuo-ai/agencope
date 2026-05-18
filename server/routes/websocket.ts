import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import {
  makeEventId,
  parseClientMessageJson,
  serverEventMessage,
  serverStateMessage,
  type AgentScopeServerMessage
} from "../../src/lib/events";
import { isAllowedOrigin, type AgentScopeConfig } from "../config";
import type { AgentScopeRuntime } from "../runtime";
import { AGENTSCOPE_WS_MAX_PAYLOAD_BYTES } from "../../src/lib/security";

export function registerWebSocket(
  server: Server,
  runtime: AgentScopeRuntime,
  config: AgentScopeConfig
): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: AGENTSCOPE_WS_MAX_PAYLOAD_BYTES
  });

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

  wss.on("connection", (ws) => {
    const clientId = makeEventId("client");
    runtime.clientConnected();
    const unsubscribe = runtime.onEvent((event) => {
      if (!event.targetClientId || event.targetClientId === clientId) {
        if (!send(ws, serverEventMessage(event))) {
          runtime.recordDroppedMessage();
        }
      }
    });

    send(ws, serverStateMessage(runtime.state()));

    ws.on("message", async (data) => {
      const parsed = parseClientMessageJson(data.toString());
      if (!parsed.ok) {
        runtime.recordRejectedClientMessage();
        runtime.reportClientError(parsed.error, "CLIENT_MESSAGE_INVALID", { clientId });
        send(ws, serverStateMessage(runtime.state()));
        return;
      }
      const message = parsed.message;

      switch (message.type) {
        case "prompt":
          await runtime.prompt(message.text, { clientId });
          break;
        case "resetSession":
          await runtime.resetSession({ clientId });
          break;
        case "loadSession":
          await runtime.loadSession(message.sessionId, { clientId });
          break;
        case "cancelPrompt":
          runtime.cancelPrompt({ clientId });
          break;
        case "permission":
          await runtime.permissionDecision(message.requestId, message.decision, { clientId });
          break;
      }

      send(ws, serverStateMessage(runtime.state()));
    });

    ws.on("close", () => {
      unsubscribe();
      runtime.clientDisconnected();
    });
  });

  return wss;
}

function send(ws: WebSocket, message: AgentScopeServerMessage): boolean {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(message));
    return true;
  }
  return false;
}
