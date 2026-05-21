#!/usr/bin/env node
import readline from "node:readline";
import process from "node:process";
import { WebSocket } from "ws";

let socket = null;

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity
});

rl.on("line", (line) => {
  if (!line.trim()) {
    return;
  }

  let message;
  try {
    message = JSON.parse(line);
  } catch {
    emit({ type: "error", message: "Invalid JSON from Neovim." });
    return;
  }

  handle(message).catch((error) => {
    emit({ type: "error", message: error instanceof Error ? error.message : String(error) });
  });
});

rl.on("close", () => {
  closeSocket();
  process.exit(0);
});

async function handle(message) {
  switch (message.type) {
    case "connect":
      connect(message.url, message.clientId);
      return;
    case "send":
      send(message.message);
      return;
    case "close":
      closeSocket();
      return;
    case "exit":
      closeSocket();
      process.exit(0);
      return;
    default:
      emit({ type: "error", message: `Unknown bridge command: ${String(message.type)}` });
  }
}

function connect(url, clientId) {
  if (typeof url !== "string" || !url) {
    emit({ type: "error", message: "Connect requires a WebSocket URL." });
    return;
  }

  closeSocket();
  const endpoint = withClientId(url, clientId);
  socket = new WebSocket(endpoint);

  socket.on("open", () => emit({ type: "open", url: endpoint }));
  socket.on("message", (data) => {
    try {
      emit({ type: "message", message: JSON.parse(data.toString()) });
    } catch {
      emit({ type: "error", message: "AgenCope sent invalid JSON." });
    }
  });
  socket.on("close", (code, reason) => {
    emit({ type: "close", code, reason: reason.toString() });
    socket = null;
  });
  socket.on("error", (error) => {
    emit({ type: "error", message: error instanceof Error ? error.message : String(error) });
  });
}

function send(message) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    emit({ type: "error", message: "AgenCope WebSocket is not connected." });
    return;
  }

  socket.send(JSON.stringify({
    ...message,
    schemaVersion: 1
  }));
}

function closeSocket() {
  if (socket) {
    const current = socket;
    socket = null;
    current.close();
  }
}

function withClientId(rawUrl, clientId) {
  const url = new URL(rawUrl);
  if (typeof clientId === "string" && /^client-[a-zA-Z0-9._-]{6,120}$/.test(clientId)) {
    url.searchParams.set("clientId", clientId);
  }
  return url.toString();
}

function emit(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}
