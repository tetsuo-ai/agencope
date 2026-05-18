import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { createApp, handleServerError, shutdownServer, startServer, app, runtime } from "../../server/index";
import { loadConfig } from "../../server/config";

describe("routes", () => {
  it("returns health without starting Grok in tests", async () => {
    const response = await fetchFromApp("/health");
    const body = await response.json();

    expect(body.name).toBe("AgentScope");
    expect(body.localOnly).toBe(true);
    expect(runtime.state().session.workspace).toBe(process.cwd());
  });

  it("returns MCP metadata and loads sessions through HTTP routes", async () => {
    const config = loadConfig(
      {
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
        servers: [{ name: "local", command: "node" }]
      });
      const loaded = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: "from-http" })
      });

      await expect(loaded.json()).resolves.toMatchObject({
        sessionId: "from-http",
        workspace: process.cwd()
      });
      const rejected = await fetch(`${baseUrl}/api/session/load`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({})
      });
      await expect(rejected.json()).resolves.toMatchObject({
        sessionId: "from-http"
      });
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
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
    const created = startServer(createApp(loadConfig(
      {
        AGENTSCOPE_PORT: String(port),
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: "tests/fixtures/mock-grok-agent.mjs"
      },
      process.cwd()
    )), signalTarget, ((code?: number) => {
      exitCode = code;
      return undefined as never;
    }) as never);

    try {
      await waitForListening(created.server);
      await waitFor(() => created.runtime.state().connection === "connected");
      expect(created.runtime.state()).toMatchObject({
        connection: "connected",
        session: { sessionId: "mock-session-001" }
      });
      expect(() => created.server.emit("error", new Error("generic failure"))).toThrow("generic failure");
      expect(signalHandlers.has("SIGINT")).toBe(true);
      expect(signalHandlers.has("SIGTERM")).toBe(true);
      const closed = new Promise<void>((resolve) => created.server.once("close", () => resolve()));
      signalHandlers.get("SIGTERM")?.();
      await closed;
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

async function fetchFromApp(path: string): Promise<Response> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", async () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("missing server address");
      }
      const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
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
