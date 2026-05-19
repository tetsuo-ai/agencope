import http from "node:http";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { createApp, handleServerError, shutdownServer, startServer, app, runtime } from "../../server/index";
import { loadConfig } from "../../server/config";
import { canSendWebSocket, parseWebSocketClientId, webSocketRequestUrl } from "../../server/routes/websocket";
import { AGENTSCOPE_CONTENT_SECURITY_POLICY } from "../../src/lib/security";
import { PERFORMANCE_LIMITS } from "../../src/lib/performance";
import packageJson from "../../package.json";
import { defaultHeadlessOptions } from "../../src/lib/headlessLab";
import { DOCTOR_BASE_CHECK_IDS, DOCTOR_PORT_CHECK_IDS } from "../../src/lib/setupDoctor";

describe("routes", () => {
  it("parses stable WebSocket client IDs fail-closed", () => {
    expect(parseWebSocketClientId("/ws?clientId=client-valid_123")).toBe("client-valid_123");
    expect(parseWebSocketClientId("/ws?clientId=bad")).toBeNull();
    expect(parseWebSocketClientId(undefined)).toBeNull();
    expect(webSocketRequestUrl("/ws")).toBe("/ws");
    expect(webSocketRequestUrl(undefined)).toBe("/");
  });

  it("applies WebSocket buffered-send backpressure before fanout", () => {
    expect(canSendWebSocket({
      readyState: WebSocket.OPEN,
      OPEN: WebSocket.OPEN,
      bufferedAmount: PERFORMANCE_LIMITS.websocketBackpressureBytes
    } as WebSocket)).toBe(true);
    expect(canSendWebSocket({
      readyState: WebSocket.OPEN,
      OPEN: WebSocket.OPEN,
      bufferedAmount: PERFORMANCE_LIMITS.websocketBackpressureBytes + 1
    } as WebSocket)).toBe(false);
    expect(canSendWebSocket({
      readyState: WebSocket.CLOSED,
      OPEN: WebSocket.OPEN,
      bufferedAmount: 0
    } as WebSocket)).toBe(false);
  });

  it("returns health without starting Grok in tests", async () => {
    const response = await fetchFromApp("/health");
    const body = await response.json();

    expect(body.name).toBe("AgentScope");
    expect(body.schemaVersion).toBe(1);
    expect(body.release).toMatchObject({
      name: "AgentScope",
      version: packageJson.version,
      buildMode: "test",
      debugRaw: false
    });
    expect(response.headers.get("content-security-policy")).toBe(AGENTSCOPE_CONTENT_SECURITY_POLICY);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(body.localOnly).toBe(true);
    expect(body.diagnostics).toMatchObject({
      schemaVersion: 1,
      process: { connection: expect.any(String) },
      websocket: { activeClients: expect.any(Number) },
      http: { localOnly: true }
    });
    expect(runtime.state().session.workspace).toBe(process.cwd());
  });

  it("allows localhost HTTP origins and rejects remote browser origins", async () => {
    const allowed = await fetchFromApp("/api/doctor", {
      headers: { origin: "http://127.0.0.1:6173" }
    });

    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:6173");

    const preflight = await fetchFromApp("/api/doctor", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:6173" }
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-methods")).toBe("GET,POST,DELETE,OPTIONS");

    const rejected = await fetchFromApp("/api/doctor", {
      headers: { origin: "https://example.com" }
    });
    expect(rejected.status).toBe(403);
    expect(rejected.headers.get("content-security-policy")).toBe(AGENTSCOPE_CONTENT_SECURITY_POLICY);
    await expect(rejected.json()).resolves.toMatchObject({
      schemaVersion: 1,
      error: {
        code: "HTTP_ORIGIN_FORBIDDEN",
        message: "Only localhost browser origins may call the AgentScope bridge."
      }
    });
  });

  it("returns MCP metadata and loads sessions through HTTP routes", async () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-routes-memory-"));
    const home = join(root, "home");
    mkdirSync(join(home, ".grok", "memory"), { recursive: true });
    writeFileSync(join(home, ".grok", "memory", "MEMORY.md"), "token=route-secret");
    const config = loadConfig(
      {
        HOME: home,
        GROK_MEMORY: "1",
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: "tests/fixtures/mock-grok-agent.mjs",
        AGENTSCOPE_MCP_SERVERS_JSON: JSON.stringify([{ name: "local", command: "node" }])
      },
      process.cwd()
    );
    const created = createApp(config);
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    await created.runtime.start();
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      await expect(fetchJson(`${baseUrl}/api/mcp`)).resolves.toMatchObject({
        schemaVersion: 1,
        servers: [{ name: "local", command: "node" }]
      });
      await expect(fetchJson(`${baseUrl}/api/memory`)).resolves.toMatchObject({
        schemaVersion: 1,
        actions: {
          open: "redacted-preview",
          preview: "redacted-preview",
          edit: "fail-closed",
          delete: "fail-closed",
          search: "metadata-only"
        }
      });
      const previewResponse = await fetch(`${baseUrl}/api/memory/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: "global-memory" })
      });
      expect(previewResponse.ok).toBe(true);
      const preview = await previewResponse.json();
      expect(preview).toMatchObject({
        schemaVersion: 1,
        itemId: "global-memory",
        content: "[redacted]",
        redacted: true
      });
      expect(JSON.stringify(preview)).not.toContain("route-secret");
      await expect(fetchJson(`${baseUrl}/api/hooks-plugins`)).resolves.toMatchObject({
        schemaVersion: 1,
        actions: {
          reloadHooks: "fail-closed",
          uninstallPlugin: "fail-closed"
        }
      });
      await expect(fetchJson(`${baseUrl}/api/config-overview`)).resolves.toMatchObject({
        schemaVersion: 1,
        actions: {
          switchModel: "fail-closed",
          switchTheme: "fail-closed"
        }
      });
      const blockedHeadlessRun = await fetch(`${baseUrl}/api/headless/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: "unsafe" })
      });
      expect(blockedHeadlessRun.status).toBe(400);
      await expect(fetchJson(`${baseUrl}/api/skills-agents`)).resolves.toMatchObject({
        schemaVersion: 1,
        actions: {
          previewSkill: "redacted-preview",
          spawnSubagent: "fail-closed"
        }
      });
      const doctor = await fetchJson(`${baseUrl}/api/doctor`);
      expect(doctor).toMatchObject({
        schemaVersion: 1,
        ok: false,
        checks: expect.arrayContaining([
          expect.objectContaining({ id: "grok-command", ok: false })
        ])
      });
      const doctorIds = (doctor.checks as Array<{ id: string }>).map((check) => check.id);
      expect(doctorIds).toEqual(DOCTOR_BASE_CHECK_IDS);
      expect(doctorIds).not.toEqual(expect.arrayContaining([...DOCTOR_PORT_CHECK_IDS]));
      await expect(fetchJson(`${baseUrl}/api/diagnostics`)).resolves.toMatchObject({
        schemaVersion: 1,
        process: {
          connection: "connected",
          sessionId: "mock-session-001",
          eventSequence: expect.any(Number)
        },
        websocket: {
          activeClients: 0,
          rejectedMessages: 0,
          droppedMessages: 0
        },
        localState: { enabled: false }
      });
      const loaded = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: "from-http" })
      });

      await expect(loaded.json()).resolves.toMatchObject({
        schemaVersion: 1,
        session: {
          sessionId: "from-http",
          workspace: process.cwd()
        }
      });
      const rejected = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({})
      });
      expect(rejected.status).toBe(400);
      await expect(rejected.json()).resolves.toMatchObject({
        schemaVersion: 1,
        error: {
          code: "HTTP_REQUEST_INVALID",
          message: "Session ID is required."
        }
      });
      const extra = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: "from-http", extra: true })
      });
      expect(extra.status).toBe(400);
      await expect(extra.json()).resolves.toMatchObject({
        error: { message: "Load session request contains unsupported fields." }
      });
      const unsupportedVersion = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ schemaVersion: 2, sessionId: "from-http" })
      });
      expect(unsupportedVersion.status).toBe(400);
      await expect(unsupportedVersion.json()).resolves.toMatchObject({
        error: { message: "Unsupported HTTP request schema version." }
      });
      const malformed = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{"
      });
      expect(malformed.status).toBe(400);
      await expect(malformed.json()).resolves.toMatchObject({
        error: {
          code: "HTTP_JSON_INVALID",
          message: "Invalid HTTP JSON body."
        }
      });
      const huge = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: "x".repeat(140_000) })
      });
      expect(huge.status).toBe(413);
      await expect(huge.json()).resolves.toMatchObject({
        error: {
          code: "HTTP_BODY_TOO_LARGE",
          message: "HTTP request body is too large."
        }
      });
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("runs only safe structured headless requests through the HTTP route", async () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-routes-headless-"));
    const fakeGrok = join(root, "fake-grok.mjs");
    writeFileSync(fakeGrok, [
      "#!/usr/bin/env node",
      "console.log(JSON.stringify({ text: 'route safe', sessionId: 'route-session' }));"
    ].join("\n"));
    chmodSync(fakeGrok, 0o755);
    const created = createApp(loadConfig({
      AGENTSCOPE_WORKSPACE: root,
      AGENTSCOPE_GROK_BIN: fakeGrok
    }, root));
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const safe = await fetch(`${baseUrl}/api/headless/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...defaultHeadlessOptions(), executionMode: "run-safe" })
      });
      expect(safe.ok).toBe(true);
      await expect(safe.json()).resolves.toMatchObject({
        schemaVersion: 1,
        ok: true,
        summary: {
          ok: true,
          output: {
            text: "route safe",
            sessionId: "route-session"
          }
        }
      });

      const blocked = await fetch(`${baseUrl}/api/headless/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...defaultHeadlessOptions(),
          executionMode: "run-safe",
          allowRules: "Bash(npm*)"
        })
      });
      expect(blocked.status).toBe(403);
      await expect(blocked.json()).resolves.toMatchObject({
        schemaVersion: 1,
        error: {
          code: "HTTP_REQUEST_INVALID",
          message: "Only read-risk headless commands can run from the browser."
        }
      });
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("exposes and deletes enabled local state through HTTP routes", async () => {
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-route-local-state-"));
    const config = loadConfig(
      {
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: join(process.cwd(), "tests/fixtures/mock-grok-agent.mjs")
      },
      process.cwd()
    );
    const created = createApp(config);
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    await created.runtime.start();
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      await expect(fetchJson(`${baseUrl}/api/local-state`)).resolves.toMatchObject({
        schemaVersion: 1,
        enabled: true,
        state: {
          schemaVersion: 2,
          recentSessions: [{ sessionId: "mock-session-001", workspace }],
          sessionIndex: {
            totalSessions: 1,
            workspaces: [
              {
                workspace,
                sessionIds: ["mock-session-001"]
              }
            ]
          },
          privacy: {
            scope: "workspace",
            stateDirectory: ".agentscope",
            rawPayloads: "disabled"
          },
          replayEvents: expect.any(Array)
        },
        warnings: []
      });
      const cleared = await fetch(`${baseUrl}/api/local-state/history`, { method: "DELETE" });
      await expect(cleared.json()).resolves.toMatchObject({
        schemaVersion: 1,
        ok: true,
        state: {
          schemaVersion: 2,
          recentSessions: [],
          replayEvents: [],
          sessionIndex: {
            totalSessions: 0,
            workspaces: []
          }
        },
        warnings: []
      });
      expect(existsSync(join(workspace, ".agentscope"))).toBe(true);

      const deleted = await fetch(`${baseUrl}/api/local-state`, { method: "DELETE" });
      await expect(deleted.json()).resolves.toEqual({
        schemaVersion: 1,
        ok: true
      });
      expect(existsSync(join(workspace, ".agentscope"))).toBe(false);
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("exposes read-only Grok session summaries through the HTTP route", async () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-route-grok-sessions-"));
    const home = join(root, "home");
    const workspace = join(home, "repo-token=route-secret");
    const sessionDir = join(home, ".grok", "sessions", encodeURIComponent(workspace), "route-session");
    mkdirSync(sessionDir, { recursive: true });
    writeFileSync(join(sessionDir, "summary.json"), JSON.stringify({
      title: "Route token=title-secret",
      model: "grok-build",
      updated_at: "2026-05-04T10:00:00.000Z",
      message_count: 3
    }));
    writeFileSync(join(sessionDir, "signals.json"), JSON.stringify({
      turn_count: 2,
      token_usage: { input: 4, output: 5, total: 9 }
    }));
    writeFileSync(join(sessionDir, "updates.jsonl"), JSON.stringify({
      type: "agent_message_chunk",
      text: "Route replay token=raw-secret"
    }));
    writeFileSync(join(sessionDir, "chat_history.jsonl"), JSON.stringify({
      type: "user",
      content: "Route prompt password=chat-secret"
    }));
    writeFileSync(join(sessionDir, "rewind_points.jsonl"), JSON.stringify({
      prompt_index: 1,
      created_at: "2026-05-04T10:01:00.000Z",
      file_snapshots: { "src/App.tsx": {} }
    }));
    const created = createApp(loadConfig({
      HOME: home,
      AGENTSCOPE_GROK_BIN: process.execPath,
      AGENTSCOPE_GROK_ARGS: join(process.cwd(), "tests/fixtures/mock-grok-agent.mjs")
    }, process.cwd()));
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const snapshot = await fetchJson(`${baseUrl}/api/grok-sessions`) as {
        sessions: Array<{ sessionKey: string }>;
      };
      expect(snapshot).toMatchObject({
        schemaVersion: 1,
        root: "~/.grok/sessions",
        sessions: [{
          sessionId: "route-session",
          workspace: "~/repo-[redacted]",
          title: "Route [redacted]",
          model: "grok-build",
          messageCount: 3,
          turnCount: 2,
          tokenUsage: { input: 4, output: 5, total: 9 }
        }]
      });
      expect(JSON.stringify(snapshot)).not.toContain("route-secret");
      expect(JSON.stringify(snapshot)).not.toContain("title-secret");
      expect(JSON.stringify(snapshot)).not.toContain("raw-secret");
      const replayResponse = await fetch(`${baseUrl}/api/grok-sessions/replay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey: snapshot.sessions[0].sessionKey })
      });
      expect(replayResponse.ok).toBe(true);
      const replay = await replayResponse.json();
      expect(replay).toMatchObject({
        schemaVersion: 1,
        sessionId: "route-session",
        events: [expect.objectContaining({
          type: "agent_message_chunk",
          text: "Route replay [redacted]"
        })],
        chatHistory: [expect.objectContaining({ text: "Route prompt [redacted]" })],
        rewindPoints: [expect.objectContaining({ promptIndex: 1 })]
      });
      expect(JSON.stringify(replay)).not.toContain("raw-secret");
      expect(JSON.stringify(replay)).not.toContain("chat-secret");
      const malformedReplay = await fetch(`${baseUrl}/api/grok-sessions/replay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey: "bad" })
      });
      expect(malformedReplay.status).toBe(400);
      const missingReplay = await fetch(`${baseUrl}/api/grok-sessions/replay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey: "0".repeat(32) })
      });
      expect(missingReplay.status).toBe(404);
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("serves redacted skill previews and rejects malformed preview requests", async () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-route-skills-"));
    const home = join(root, "home");
    const workspace = join(root, "repo");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "review"), { recursive: true });
    mkdirSync(home, { recursive: true });
    writeFileSync(join(workspace, ".grok", "skills", "review", "SKILL.md"), `---
name: review
description: Review ${workspace}
---
Token sk-secret in ${workspace}
`);
    const config = loadConfig(
      {
        HOME: home,
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: join(process.cwd(), "tests/fixtures/mock-grok-agent.mjs")
      },
      process.cwd()
    );
    const created = createApp(config);
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const snapshot = await fetchJson(`${baseUrl}/api/skills-agents`);
      const skill = (snapshot.skills as Array<{ id: string; name: string }>).find((entry) => entry.name === "review");
      expect(skill).toBeTruthy();
      const preview = await fetch(`${baseUrl}/api/skills-agents/skill-preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skillId: skill?.id })
      });
      await expect(preview.json()).resolves.toMatchObject({
        schemaVersion: 1,
        skillId: skill?.id,
        content: expect.not.stringContaining("sk-secret"),
        redacted: true
      });
      const rejected = await fetch(`${baseUrl}/api/skills-agents/skill-preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skillId: "" })
      });
      expect(rejected.status).toBe(400);
      await expect(rejected.json()).resolves.toMatchObject({
        error: { message: "Skill preview requires a skillId." }
      });
      const extra = await fetch(`${baseUrl}/api/skills-agents/skill-preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skillId: "missing", extra: true })
      });
      expect(extra.status).toBe(400);
      const missing = await fetch(`${baseUrl}/api/skills-agents/skill-preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skillId: "missing" })
      });
      expect(missing.status).toBe(404);
      await expect(missing.json()).resolves.toMatchObject({
        error: { message: "Skill preview is unavailable." }
      });
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("handles entrypoint lifecycle errors and shutdown", async () => {
    const config = loadConfig({}, process.cwd());
    const exit = vi.fn((code?: number) => {
      throw new Error(`exit ${code}`);
    }) as unknown as (code?: number) => never;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => handleServerError(Object.assign(new Error("busy"), { code: "EADDRINUSE" }), config, exit))
      .toThrow("exit 1");
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("Another process is already using that port"));
    expect(() => handleServerError(new Error("boom"), config, exit)).toThrow("boom");
    errorSpy.mockRestore();

    const server = http.createServer();
    const runtimeLike = { dispose: vi.fn() };
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const closed = new Promise<number | undefined>((resolve) => {
      shutdownServer(server, runtimeLike as never, ((code?: number) => {
        resolve(code);
        return undefined as never;
      }) as never);
    });

    await expect(closed).resolves.toBe(0);
    expect(runtimeLike.dispose).toHaveBeenCalledOnce();
  });

  it("gracefully closes WebSocket clients, HTTP, and runtime on shutdown", async () => {
    const created = createApp(loadConfig({}, process.cwd()));
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    const address = created.server.address() as AddressInfo;
    const ws = new WebSocket(`ws://127.0.0.1:${address.port}/ws?clientId=client-shutdown-test`, {
      headers: { Origin: "http://127.0.0.1:5173" }
    });
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });
    const socketClosed = new Promise<{ code: number; reason: string }>((resolve) => {
      ws.once("close", (code, reason) => {
        resolve({ code, reason: reason.toString() });
      });
    });
    const exitCode = new Promise<number | undefined>((resolve) => {
      shutdownServer(created.server, created.runtime, ((code?: number) => {
        resolve(code);
        return undefined as never;
      }) as never, {
        webSocketServer: created.webSocketServer,
        timeoutMs: 250
      });
    });

    await expect(socketClosed).resolves.toEqual({
      code: 1001,
      reason: "AgentScope is shutting down."
    });
    await expect(exitCode).resolves.toBe(0);
    expect(created.server.listening).toBe(false);
    expect(created.runtime.state().connection).toBe("disconnected");
  });

  it("starts the server entrypoint lifecycle with a fake Grok process", async () => {
    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", resolve));
    const port = (blocker.address() as AddressInfo).port;
    await new Promise<void>((resolve) => blocker.close(() => resolve()));

    const signalHandlers = new Map<string, () => void>();
    const signalTarget = {
      on: vi.fn((signal: string, handler: () => void) => {
        signalHandlers.set(signal, handler);
        return signalTarget;
      })
    } as never;
    let exitCode: number | undefined;
    let resolveExit: ((code: number | undefined) => void) | undefined;
    const exited = new Promise<number | undefined>((resolve) => {
      resolveExit = resolve;
    });
    const created = startServer(createApp(loadConfig(
      {
        AGENTSCOPE_PORT: String(port),
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: "tests/fixtures/mock-grok-agent.mjs"
      },
      process.cwd()
    )), signalTarget, ((code?: number) => {
      exitCode = code;
      resolveExit?.(code);
      return undefined as never;
    }) as never);

    try {
      await waitForListening(created.server);
      await waitFor(() => created.runtime.state().connection === "connected");
      expect(created.runtime.state()).toMatchObject({
        connection: "connected",
        session: { sessionId: "mock-session-001" },
        release: {
          version: packageJson.version,
          acpProtocolVersion: "1",
          grokVersion: "0.0.0"
        }
      });
      expect(() => created.server.emit("error", new Error("generic failure"))).toThrow("generic failure");
      expect(signalHandlers.has("SIGINT")).toBe(true);
      expect(signalHandlers.has("SIGTERM")).toBe(true);
      const closed = new Promise<void>((resolve) => created.server.once("close", () => resolve()));
      signalHandlers.get("SIGTERM")?.();
      await closed;
      await exited;
      expect(exitCode).toBe(0);
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      if (created.server.listening) {
        await new Promise<void>((resolve) => created.server.close(() => resolve()));
      }
    }
  });

});

async function fetchFromApp(path: string, init?: RequestInit): Promise<Response> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", async () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("missing server address");
      }
      const response = await fetch(`http://127.0.0.1:${address.port}${path}`, init);
      server.close();
      resolve(response);
    });
  });
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url);
  expect(response.ok).toBe(true);
  return response.json() as Promise<Record<string, unknown>>;
}

function waitForListening(server: http.Server): Promise<void> {
  if (server.listening) {
    return Promise.resolve();
  }
  return new Promise((resolve) => server.once("listening", () => resolve()));
}

function waitFor(predicate: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - started > 5_000) {
        reject(new Error("Timed out waiting for condition"));
        return;
      }
      setTimeout(tick, 10);
    };
    tick();
  });
}
