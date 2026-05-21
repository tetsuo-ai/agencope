import type {
  AgenCopeClientMessage,
  AgenCopeEvent,
  AgenCopeState
} from "./events";
import { parseServerMessageJson, serializeClientMessage } from "./events";

export interface AgenCopeClientHandlers {
  onState: (state: AgenCopeState) => void;
  onEvent: (event: AgenCopeEvent) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (message: string) => void;
}

export interface AgenCopeConnection {
  send: (message: AgenCopeClientMessage) => void;
  close: () => void;
}

export const AGENCOPE_CLIENT_ID_STORAGE_KEY = "agencope.clientId";
let inMemoryClientId: string | null = null;

export function connectAgenCope(
  handlers: AgenCopeClientHandlers,
  url = websocketUrl()
): AgenCopeConnection {
  const ws = new WebSocket(withClientId(url, stableAgenCopeClientId()));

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

export function stableAgenCopeClientId(): string {
  const existing = readStoredClientId();
  if (existing) {
    inMemoryClientId = existing;
    return existing;
  }
  if (inMemoryClientId) {
    return inMemoryClientId;
  }

  const next = createClientId();
  inMemoryClientId = next;
  try {
    globalThis.localStorage?.setItem(AGENCOPE_CLIENT_ID_STORAGE_KEY, next);
  } catch {
    // Private browsing or disabled storage still gets a stable ID for this connection.
  }
  return next;
}

export function withClientId(url: string, clientId: string): string {
  const parsed = new URL(url, window.location.href);
  parsed.searchParams.set("clientId", clientId);
  return parsed.toString();
}

interface BrowserLocationParts {
  protocol: string;
  hostname: string;
  host: string;
  port: string;
}

export function websocketUrl(
  location: BrowserLocationParts = window.location,
  configured = import.meta.env.VITE_AGENCOPE_WS_URL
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
  configuredWebSocketUrl = import.meta.env.VITE_AGENCOPE_WS_URL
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

function readStoredClientId(): string | null {
  try {
    const existing = globalThis.localStorage?.getItem(AGENCOPE_CLIENT_ID_STORAGE_KEY) ?? null;
    return existing && /^client-[a-zA-Z0-9._-]{6,120}$/.test(existing)
      ? existing
      : null;
  } catch {
    return null;
  }
}

function createClientId(): string {
  const raw = typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
  return `client-${raw.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 100)}`;
}
