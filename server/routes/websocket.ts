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
import { PERFORMANCE_LIMITS } from "../../src/lib/performance";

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
    const url = new URL(webSocketRequestUrl(request.url), "http://127.0.0.1");
    if (url.pathname !== "/ws") {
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

  wss.on("connection", (ws, request) => {
    const clientId = parseWebSocketClientId(request.url) ?? makeEventId("client");
    const unsubscribe = runtime.onEvent((event) => {
      if (!event.targetClientId || event.targetClientId === clientId) {
        if (!send(ws, serverEventMessage(event))) {
          runtime.recordDroppedMessage();
        }
      }
    });

    runtime.clientConnected(clientId);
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
          {
            const prompt = runtime.prompt({
              text: message.text,
              parts: message.parts,
              attachments: message.attachments
            }, { clientId });
            send(ws, serverStateMessage(runtime.state()));
            await prompt;
          }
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
      runtime.clientDisconnected(clientId);
    });
  });

  return wss;
}

export function parseWebSocketClientId(value: string | undefined): string | null {
  const clientId = new URL(value ?? "/", "http://127.0.0.1").searchParams.get("clientId");
  return clientId && /^client-[a-zA-Z0-9._-]{6,120}$/.test(clientId)
    ? clientId
    : null;
}

export function webSocketRequestUrl(value: string | undefined): string {
  return value ?? "/";
}

export function canSendWebSocket(ws: Pick<WebSocket, "readyState" | "OPEN" | "bufferedAmount">): boolean {
  return ws.readyState === ws.OPEN && ws.bufferedAmount <= PERFORMANCE_LIMITS.websocketBackpressureBytes;
}

function send(ws: WebSocket, message: AgentScopeServerMessage): boolean {
  if (canSendWebSocket(ws)) {
    ws.send(JSON.stringify(message));
    return true;
  }
  return false;
}
