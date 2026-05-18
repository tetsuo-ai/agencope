import type {
  AgentScopeClientMessage,
  AgentScopeEvent,
  AgentScopeServerMessage,
  AgentScopeState
} from "./events";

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
    const parsed = parseServerMessage(message.data);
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
        ws.send(JSON.stringify(message));
      }
    },
    close() {
      ws.close();
    }
  };
}

function websocketUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

function parseServerMessage(value: unknown): AgentScopeServerMessage | null {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as AgentScopeServerMessage;
    return parsed.type === "state" || parsed.type === "event" ? parsed : null;
  } catch {
    return null;
  }
}
