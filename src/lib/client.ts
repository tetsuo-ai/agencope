import type {
  AgentScopeClientMessage,
  AgentScopeEvent,
  AgentScopeState
} from "./events";
import { parseServerMessageJson, serializeClientMessage } from "./events";

export interface AgentScopeClientHandlers {
  onState: (state: AgentScopeState) => void;
  onEvent: (event: AgentScopeEvent) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (message: string) => void;
}

export interface AgentScopeConnection {
  send: (message: AgentScopeClientMessage) => void;
  close: () => void;
}

export function connectAgentScope(
  handlers: AgentScopeClientHandlers,
  url = websocketUrl()
): AgentScopeConnection {
  const ws = new WebSocket(url);

  ws.addEventListener("open", () => handlers.onOpen?.());
  ws.addEventListener("close", () => handlers.onClose?.());
  ws.addEventListener("error", () => handlers.onError?.("WebSocket connection failed."));
  ws.addEventListener("message", (message) => {
    const parsed = parseServerMessageJson(message.data);
    if (!parsed) {
      return;
    }

    if (parsed.type === "state") {
      handlers.onState(parsed.state);
    } else {
      handlers.onEvent(parsed.event);
    }
  });

  return {
    send(message) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serializeClientMessage(message));
      }
    },
    close() {
      ws.close();
    }
  };
}

interface BrowserLocationParts {
  protocol: string;
  hostname: string;
  host: string;
  port: string;
}

export function websocketUrl(
  location: BrowserLocationParts = window.location,
  configured = import.meta.env.VITE_AGENTSCOPE_WS_URL
): string {
  if (configured) {
    return configured;
  }

  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const { hostname, port } = location;

  if ((hostname === "127.0.0.1" || hostname === "localhost") && port !== "5179") {
    return `${protocol}//${hostname}:5179/ws`;
  }

  return `${protocol}//${location.host}/ws`;
}

export function httpApiUrl(
  path: string,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): string {
  if (!configuredWebSocketUrl) {
    return path;
  }

  const url = new URL(configuredWebSocketUrl);
  url.protocol = url.protocol === "wss:" ? "https:" : "http:";
  url.pathname = path;
  url.search = "";
  url.hash = "";
  return url.toString();
}
