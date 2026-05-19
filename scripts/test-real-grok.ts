import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { WebSocket } from "ws";
import { createApp } from "../server/app";
import { loadConfig } from "../server/config";
import { inspectMemory } from "../server/memory";
import { REAL_GROK_SMOKE_CHECKS, type RealGrokSmokeCheck } from "./real-grok-smoke-contract";
import type { AgentScopeConfig } from "../server/config";
import type { AgentScopeRuntime } from "../server/runtime";
import type { AgentScopeEvent, AgentScopeServerMessage } from "../src/lib/events";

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
  events: string[];
  checks: Record<RealGrokSmokeCheck, boolean>;
}

const diagnostics: Diagnostics = {
  streamedText: "",
  errors: [],
  events: [],
  checks: Object.fromEntries(REAL_GROK_SMOKE_CHECKS.map((check) => [check, false])) as Record<RealGrokSmokeCheck, boolean>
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

  progress("checking grok version");
  diagnostics.grokVersion = await grokVersion(config.grokBin);
  progress(`grok version: ${diagnostics.grokVersion || "unknown"}`);

  const { server, runtime } = createApp(config);
  runtime.onEvent((event) => {
    diagnostics.events.push(event.type);
    if (event.type === "error") {
      diagnostics.errors.push(event.message);
    }
  });
  let ws: WebSocket | null = null;
  try {
    progress("starting local smoke server");
    await new Promise<void>((resolve) => server.listen(0, config.host, resolve));
    progress("starting real Grok runtime");
    await runtime.start();
    const address = server.address() as AddressInfo;
    const httpUrl = `http://${config.host}:${address.port}`;
    const wsUrl = `ws://${config.host}:${address.port}/ws`;

    progress("checking health");
    diagnostics.healthBefore = await fetchJson(`${httpUrl}/health`);
    assertHealthy(diagnostics.healthBefore, "before prompt");
    progress("checking setup doctor");
    await verifySetupDoctor(httpUrl);
    mark("setup");
    progress("checking MCP status");
    await verifyMcpStatus(httpUrl);
    mark("mcpStatus");
    progress("checking memory disabled/enabled probes");
    verifyMemoryStates(config);
    mark("memoryDisabledEnabledState");

    progress("checking reconnect");
    ws = await verifyReconnect(wsUrl, runtime);
    mark("reconnect");
    progress("checking session load");
    await verifySessionLoad(httpUrl);
    mark("sessionLoad");
    progress("checking prompt streaming");
    ws.send(JSON.stringify({
      type: "prompt",
      text: `Reply with exactly ${sentinel} and no other words.`
    }));
    await waitForSentinel(ws);
    mark("prompt");
    progress("checking permission decision handling");
    await verifyPermissionDecision(ws);
    mark("permissionRequestHandling");
    progress("checking unsupported request fail-closed handling");
    await verifyUnsupportedRequestFailClosed(ws);
    mark("unsupportedRequestFailClosed");

    progress("checking final health");
    diagnostics.healthAfter = await fetchJson(`${httpUrl}/health`);
    assertHealthy(diagnostics.healthAfter, "after prompt");
    assertAllChecksComplete();
    console.log(JSON.stringify({
      ok: true,
      grokVersion: diagnostics.grokVersion,
      streamedText: diagnostics.streamedText,
      checks: diagnostics.checks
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

function progress(message: string): void {
  console.error(`[real-grok] ${message}`);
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

function mark(check: RealGrokSmokeCheck): void {
  diagnostics.checks[check] = true;
}

function assertAllChecksComplete(): void {
  const missing = REAL_GROK_SMOKE_CHECKS.filter((check) => !diagnostics.checks[check]);
  if (missing.length > 0) {
    throw new Error(`Real Grok smoke did not complete checks: ${missing.join(", ")}`);
  }
}

async function verifySetupDoctor(httpUrl: string): Promise<void> {
  const report = await fetchJson(`${httpUrl}/api/doctor`);
  if (!isRecord(report) || report.schemaVersion !== 1 || !Array.isArray(report.checks)) {
    throw new Error(`Setup doctor response was malformed: ${JSON.stringify(report)}`);
  }
  if (report.checks.length === 0) {
    throw new Error("Setup doctor did not return any checks.");
  }
}

async function verifyMcpStatus(httpUrl: string): Promise<void> {
  const mcp = await fetchJson(`${httpUrl}/api/mcp`);
  if (!isRecord(mcp) || mcp.schemaVersion !== 1 || !Array.isArray(mcp.servers)) {
    throw new Error(`MCP status response was malformed: ${JSON.stringify(mcp)}`);
  }
}

function verifyMemoryStates(config: AgentScopeConfig): void {
  const tempHome = mkdtempSync(join(tmpdir(), "agentscope-real-grok-memory-home-"));
  const tempWorkspace = mkdtempSync(join(tmpdir(), "agentscope-real-grok-memory-workspace-"));
  try {
    const disabled = inspectMemory({
      ...config,
      workspace: tempWorkspace,
      grokArgs: [...config.grokArgs.filter((arg) => arg !== "--experimental-memory"), "--no-memory"]
    }, { HOME: tempHome, GROK_MEMORY: "0" });
    const enabled = inspectMemory({
      ...config,
      workspace: tempWorkspace,
      grokArgs: [...config.grokArgs.filter((arg) => arg !== "--no-memory"), "--experimental-memory"]
    }, { HOME: tempHome, GROK_MEMORY: "1" });

    if (disabled.status !== "disabled" || !disabled.disabledReasons.length) {
      throw new Error(`Disabled memory probe failed: ${JSON.stringify(disabled)}`);
    }
    if (enabled.status !== "enabled" || !enabled.enabledReasons.length) {
      throw new Error(`Enabled memory probe failed: ${JSON.stringify(enabled)}`);
    }
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
    rmSync(tempWorkspace, { recursive: true, force: true });
  }
}

async function verifyReconnect(url: string, runtime: AgentScopeRuntime): Promise<WebSocket> {
  progress("opening first stable WebSocket");
  const first = await connect(url, "client-real-grok-smoke");
  progress("waiting for first stable WebSocket state");
  await waitForState(first);
  progress("terminating first stable WebSocket");
  first.terminate();
  await new Promise((resolve) => setTimeout(resolve, 50));
  progress("opening replacement stable WebSocket");
  const second = await connect(url, "client-real-grok-smoke");
  progress("waiting for replacement stable WebSocket state");
  await waitForState(second);
  progress("checking reconnect diagnostics");
  const diagnosticsSnapshot = runtime.diagnostics();
  if (diagnosticsSnapshot.process.reconnectAttempts < 1) {
    throw new Error(`Reconnect diagnostics were not recorded: ${JSON.stringify(diagnosticsSnapshot)}`);
  }
  return second;
}

async function verifySessionLoad(httpUrl: string): Promise<void> {
  const before = await fetchJson(`${httpUrl}/api/session`);
  const sessionId = isRecord(before) && isRecord(before.session) && typeof before.session.sessionId === "string"
    ? before.session.sessionId
    : "";
  if (!sessionId) {
    throw new Error(`Session endpoint did not expose a session ID: ${JSON.stringify(before)}`);
  }
  const loaded = await postJson(`${httpUrl}/api/session/load`, { schemaVersion: 1, sessionId });
  if (!isRecord(loaded) || !isRecord(loaded.session) || loaded.session.sessionId !== sessionId) {
    throw new Error(`Session load did not preserve the real Grok session: ${JSON.stringify(loaded)}`);
  }
}

async function verifyPermissionDecision(ws: WebSocket): Promise<void> {
  const requestId = "real-grok-smoke-permission";
  const audit = waitForEvent(ws, (event) =>
    event.type === "permission_audit" &&
    event.requestId === requestId &&
    event.status === "denied"
  );
  ws.send(JSON.stringify({
    type: "permission",
    requestId,
    decision: "denied"
  }));
  await audit;
}

async function verifyUnsupportedRequestFailClosed(ws: WebSocket): Promise<void> {
  const error = waitForEvent(ws, (event) =>
    event.type === "error" &&
    event.code === "CLIENT_MESSAGE_INVALID" &&
    event.message.includes("Unknown WebSocket message type")
  );
  ws.send(JSON.stringify({
    schemaVersion: 1,
    type: "unsupported-real-grok-smoke"
  }));
  await error;
}

async function connect(url: string, clientId?: string): Promise<WebSocket> {
  const targetUrl = clientId ? `${url}?clientId=${encodeURIComponent(clientId)}` : url;
  const ws = new WebSocket(targetUrl, { headers: { Origin: "http://127.0.0.1:5173" } });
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

function waitForEvent(
  ws: WebSocket,
  predicate: (event: AgentScopeEvent) => boolean
): Promise<AgentScopeEvent> {
  return waitForMessage(
    ws,
    (message) => message.type === "event" && predicate(message.event)
  ).then((message) => {
    if (message.type !== "event") {
      throw new Error("Expected an event message.");
    }
    return message.event;
  });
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

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}: ${JSON.stringify(await response.json())}`);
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

main().catch((error) => {
  console.error((error as Error).message);
  console.error(JSON.stringify(diagnostics, null, 2));
  process.exit(1);
});
