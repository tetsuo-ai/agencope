import { execFile } from "node:child_process";
import type { AddressInfo } from "node:net";
import { promisify } from "node:util";
import { WebSocket } from "ws";
import { createApp } from "../server/app";
import { loadConfig } from "../server/config";
import type { AgentScopeServerMessage } from "../src/lib/events";

const execFileAsync = promisify(execFile);
const sentinel = "AGENTSCOPE_REAL_GROK_OK";
const timeoutMs = Number(process.env.AGENTSCOPE_REAL_GROK_TIMEOUT_MS ?? 120_000);
const messageBuffers = new WeakMap<WebSocket, AgentScopeServerMessage[]>();

interface Diagnostics {
  grokVersion?: string;
  healthBefore?: unknown;
  healthAfter?: unknown;
  streamedText: string;
  errors: string[];
}

const diagnostics: Diagnostics = {
  streamedText: "",
  errors: []
};

async function main(): Promise<void> {
  const config = loadConfig(
    {
      ...process.env,
      AGENTSCOPE_GROK_ARGS: process.env.AGENTSCOPE_GROK_ARGS || "agent stdio",
      AGENTSCOPE_DEBUG_RAW: "0",
      AGENTSCOPE_SESSION_ID: ""
    },
    process.cwd()
  );

  diagnostics.grokVersion = await grokVersion(config.grokBin);

  const { server, runtime } = createApp(config);
  let ws: WebSocket | null = null;
  try {
    await new Promise<void>((resolve) => server.listen(0, config.host, resolve));
    await runtime.start();
    const address = server.address() as AddressInfo;
    const httpUrl = `http://${config.host}:${address.port}`;
    const wsUrl = `ws://${config.host}:${address.port}/ws`;

    diagnostics.healthBefore = await fetchJson(`${httpUrl}/health`);
    assertHealthy(diagnostics.healthBefore, "before prompt");

    ws = await connect(wsUrl);
    await waitForState(ws);
    ws.send(JSON.stringify({
      type: "prompt",
      text: `Reply with exactly ${sentinel} and no other words.`
    }));
    await waitForSentinel(ws);

    diagnostics.healthAfter = await fetchJson(`${httpUrl}/health`);
    assertHealthy(diagnostics.healthAfter, "after prompt");
    console.log(JSON.stringify({
      ok: true,
      grokVersion: diagnostics.grokVersion,
      streamedText: diagnostics.streamedText
    }, null, 2));
  } finally {
    ws?.close();
    runtime.dispose();
    server.closeAllConnections();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
}

async function grokVersion(grokBin: string): Promise<string> {
  try {
    const { stdout, stderr } = await execFileAsync(grokBin, ["--version"], {
      timeout: 10_000
    });
    return `${stdout}${stderr}`.trim();
  } catch (error) {
    throw new Error(
      `Could not run "${grokBin} --version". Install Grok Build, ensure it is on PATH, or set AGENTSCOPE_GROK_BIN. ${(error as Error).message}`
    );
  }
}

async function connect(url: string): Promise<WebSocket> {
  const ws = new WebSocket(url, { headers: { Origin: "http://127.0.0.1:5173" } });
  const buffer: AgentScopeServerMessage[] = [];
  messageBuffers.set(ws, buffer);
  ws.on("message", (data) => {
    buffer.push(JSON.parse(data.toString()) as AgentScopeServerMessage);
  });
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
    ws.once("unexpected-response", (_request, response) => {
      reject(new Error(`Unexpected WebSocket response: ${response.statusCode}`));
    });
  });
  return ws;
}

function waitForState(ws: WebSocket): Promise<void> {
  return waitForMessage(ws, (message) => (
    message.type === "state" &&
    message.state.connection === "connected" &&
    Boolean(message.state.session.sessionId)
  )).then(() => undefined);
}

function waitForSentinel(ws: WebSocket): Promise<void> {
  return waitForMessage(ws, (message) => {
    if (message.type !== "event") {
      return false;
    }
    if (message.event.type === "error") {
      diagnostics.errors.push(message.event.message);
      return false;
    }
    if (message.event.type === "agent_message_chunk") {
      diagnostics.streamedText += message.event.text;
      return diagnostics.streamedText.includes(sentinel);
    }
    return false;
  }).then(() => undefined);
}

function waitForMessage(
  ws: WebSocket,
  predicate: (message: AgentScopeServerMessage) => boolean
): Promise<AgentScopeServerMessage> {
  const buffer = messageBuffers.get(ws) ?? [];
  const existingIndex = buffer.findIndex(predicate);
  if (existingIndex >= 0) {
    const [message] = buffer.splice(existingIndex, 1);
    return Promise.resolve(message);
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for real Grok output: ${JSON.stringify(diagnostics)}`));
    }, timeoutMs);
    const onMessage = (data: WebSocket.RawData) => {
      const message = JSON.parse(data.toString()) as AgentScopeServerMessage;
      if (!predicate(message)) {
        return;
      }
      cleanup();
      resolve(message);
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      clearTimeout(timeout);
      ws.off("message", onMessage);
      ws.off("error", onError);
    };
    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  return response.json();
}

function assertHealthy(value: unknown, phase: string): void {
  if (!value || typeof value !== "object") {
    throw new Error(`Health ${phase} was not an object: ${JSON.stringify(value)}`);
  }
  const health = value as Record<string, unknown>;
  if (health.ok !== true || health.connection !== "connected") {
    throw new Error(`Health ${phase} was not connected: ${JSON.stringify(health)}`);
  }
}

main().catch((error) => {
  console.error((error as Error).message);
  console.error(JSON.stringify(diagnostics, null, 2));
  process.exit(1);
});
