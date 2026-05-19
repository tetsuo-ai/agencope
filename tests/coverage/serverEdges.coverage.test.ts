import http from "node:http";
import { PassThrough } from "node:stream";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync
} from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AcpClient } from "../../server/acp/AcpClient";
import type { RpcChild } from "../../server/acp/JsonRpcStream";
import { loadConfig } from "../../server/config";
import { inspectConfigOverview } from "../../server/configOverview";
import {
  createGrokSessionKey,
  inspectGrokSessionReplay
} from "../../server/grokSessions";
import {
  createApp,
  gracefulShutdownServer,
  shutdownServer,
  startServer
} from "../../server/index";
import { LocalStateStore, normalizeLocalState } from "../../server/localState";
import { inspectMemory, previewMemoryContent } from "../../server/memory";
import { runDoctor } from "../../server/setupDoctor";

const tempRoots: string[] = [];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.doUnmock("../../server/acp/AcpClient");
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("server coverage edge cases", () => {
  it("covers terminal brand fallbacks and sandbox detail edge states", () => {
    const root = tempDir("agentscope-config-edges-");
    const home = join(root, "home");
    const repo = join(root, "repo");
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(repo, ".grok"), { recursive: true });
    const sandboxPath = join(repo, ".grok", "sandbox.toml");
    const longSandboxValue = "x".repeat(180);
    writeFileSync(sandboxPath, `
      [profile.empty]

      [profile.strict]
      network = "none"
      private_paths = ["~/.ssh"]
      label = "strict"
      description = "${longSandboxValue}"
    `);
    writeFileSync(join(home, ".grok", "sandbox-events.jsonl"), [
      JSON.stringify("plain denied event"),
      "{bad",
      JSON.stringify({ time: "2026-05-18T00:00:00.000Z", type: "blocked" }),
      JSON.stringify({ type: "violation" })
    ].join("\n"));

    const config = loadConfig({
      HOME: home,
      AGENTSCOPE_WORKSPACE: repo,
      AGENTSCOPE_GROK_ARGS: "agent stdio --sandbox strict"
    }, repo);
    const sshSnapshot = inspectConfigOverview(config, {
      HOME: home,
      SSH_TTY: "/dev/pts/1",
      TERM: "xterm-256color"
    });
    expect(terminalDetail(sshSnapshot, "osc52")).toContain("SSH OSC 52 support depends on the outer terminal");
    const sandboxDetails = featureDetails(sshSnapshot, "sandbox").join(" ");
    expect(sandboxDetails).toContain("4 entries");
    expect(sandboxDetails).toContain(`${"x".repeat(157)}...`);

    writeFileSync(join(home, ".grok", "sandbox-events.jsonl"), [
      JSON.stringify({ type: "allowed" }),
      "plain denied event"
    ].join("\n"));
    expect(featureDetails(inspectConfigOverview(config, { HOME: home }), "sandbox").join(" "))
      .toContain("2 entries, 1 violations");

    const brandInputs: Array<[NodeJS.ProcessEnv, string, string]> = [
      [{ HOME: home, TERM_PROGRAM: "iTerm.app" }, "iTerm2", "TERM_PROGRAM"],
      [{ HOME: home, GHOSTTY_BIN_DIR: "/app" }, "Ghostty", "GHOSTTY_*"],
      [{ HOME: home, WEZTERM_PANE: "1" }, "WezTerm", "WEZTERM_PANE"],
      [{ HOME: home, KITTY_WINDOW_ID: "1" }, "Kitty", "KITTY_WINDOW_ID"],
      [{ HOME: home, ALACRITTY_SOCKET: "/tmp/a" }, "Alacritty", "ALACRITTY_SOCKET"],
      [{ HOME: home, WARP_SESSION_ID: "1" }, "Warp", "WARP_*"],
      [{ HOME: home, VSCODE_INJECTION: "1" }, "VS Code", "VSCODE_INJECTION/TERM_PROGRAM"],
      [{ HOME: home, VTE_VERSION: "7000" }, "VTE/GNOME Terminal", "VTE_VERSION/GNOME_TERMINAL_SCREEN"],
      [{ HOME: home, WT_SESSION: "1" }, "Windows Terminal", "WT_SESSION"]
    ];

    for (const [env, label, source] of brandInputs) {
      const brand = terminalDetail(inspectConfigOverview(config, env), "terminal-brand");
      expect(brand).toEqual([label]);
      expect(terminalSource(inspectConfigOverview(config, env), "terminal-brand")).toBe(source);
    }

    expect(terminalDetail(inspectConfigOverview(config, {
      HOME: home,
      BYOBU_BACKEND: "tmux",
      BYOBU_WINDOW_NAME: "1"
    }), "byobu")).toEqual(["backend tmux"]);
    expect(terminalDetail(inspectConfigOverview(config, {
      HOME: home,
      BYOBU_WINDOW_NAME: "1"
    }), "byobu")).toEqual(["backend unknown"]);

    chmodSync(sandboxPath, 0);
    chmodSync(join(home, ".grok", "sandbox-events.jsonl"), 0);
    try {
      const unreadable = inspectConfigOverview(config, { HOME: home });
      const details = featureDetails(unreadable, "sandbox").join(" ");
      expect(details).toContain("sandbox config unreadable");
      expect(details).toContain("event log ~/.grok/sandbox-events.jsonl: unreadable");
    } finally {
      chmodSync(sandboxPath, 0o644);
      chmodSync(join(home, ".grok", "sandbox-events.jsonl"), 0o644);
    }
  });

  it("derives local-state indexes with latest timestamps and deterministic workspace ordering", () => {
    const normalized = normalizeLocalState({
      schemaVersion: 2,
      updatedAt: "2026-05-19T00:00:00.000Z",
      retention: { maxRecentSessions: 10, maxReplayEvents: 10 },
      recentSessions: [
        { sessionId: "old", workspace: "/repo-b", updatedAt: "2026-05-18T00:00:00.000Z" },
        { sessionId: "new", workspace: "/repo-b", updatedAt: "2026-05-19T01:00:00.000Z" },
        { sessionId: "tie-a", workspace: "/repo-a", updatedAt: "2026-05-19T01:00:00.000Z" }
      ],
      replayEvents: []
    }, "2026-05-19T02:00:00.000Z");

    expect(normalized.state.sessionIndex).toMatchObject({
      totalSessions: 3,
      workspaces: [
        {
          workspace: "/repo-a",
          sessionCount: 1,
          latestUpdatedAt: "2026-05-19T01:00:00.000Z",
          sessionIds: ["tie-a"]
        },
        {
          workspace: "/repo-b",
          sessionCount: 2,
          latestUpdatedAt: "2026-05-19T01:00:00.000Z",
          sessionIds: ["old", "new"]
        }
      ]
    });
  });

  it("covers memory metadata, stale index states, missing homes, and preview read failures", () => {
    const root = tempDir("agentscope-memory-edges-");
    const home = join(root, "home");
    const workspace = join(root, "repo");
    const memoryRoot = join(home, ".grok", "memory");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(memoryRoot, { recursive: true });
    const globalMemory = join(memoryRoot, "MEMORY.md");
    writeFileSync(globalMemory, "secret=memory-edge");
    writeFileSync(join(memoryRoot, "memory.sqlite"), "index");
    utimesSync(join(memoryRoot, "memory.sqlite"), new Date("2026-01-01T00:00:00.000Z"), new Date("2026-01-01T00:00:00.000Z"));
    const config = loadConfig({
      HOME: home,
      AGENTSCOPE_WORKSPACE: workspace,
      AGENTSCOPE_GROK_ARGS: "agent stdio --experimental-memory"
    }, workspace);

    expect(previewMemoryContent(config, "global-memory", {})).toBeNull();
    const stale = inspectMemory(config, { HOME: home, GROK_MEMORY: "1" });
    expect(stale.states.staleIndex).toBe("stale");

    rmSync(join(memoryRoot, "memory.sqlite"), { force: true });
    symlinkSync(join(memoryRoot, "missing-index.sqlite"), join(memoryRoot, "memory.sqlite"));
    const unknown = inspectMemory(config, { HOME: home, GROK_MEMORY: "1" });
    expect(unknown.states.staleIndex).toBe("unknown");

    rmSync(memoryRoot, { recursive: true, force: true });
    mkdirSync(memoryRoot, { recursive: true });
    writeFileSync(globalMemory, "secret=memory-edge");
    expect(inspectMemory(config, { HOME: home, GROK_MEMORY: "1" }).states.staleIndex).toBe("missing");

    mkdirSync(join(memoryRoot, "workspace-one", "sessions"), { recursive: true });
    expect(previewMemoryContent(config, "sessions-workspace-one", { HOME: home })).toBeNull();

    chmodSync(globalMemory, 0);
    try {
      expect(previewMemoryContent(config, "global-memory", { HOME: home })).toBeNull();
    } finally {
      chmodSync(globalMemory, 0o644);
    }
  });

  it("covers Grok session replay quarantines and plan fallbacks", () => {
    const home = tempDir("agentscope-session-edges-");
    const workspace = join(home, "repo");
    const encodedWorkspace = encodeURIComponent(workspace);
    const sessionDir = join(home, ".grok", "sessions", encodedWorkspace, "edge-session");
    mkdirSync(sessionDir, { recursive: true });
    writeFileSync(join(sessionDir, "summary.json"), "{}");
    writeFileSync(join(sessionDir, "updates.jsonl"), "\"throw-non-error\"\n");
    writeFileSync(join(sessionDir, "chat_history.jsonl"), "");
    writeFileSync(join(sessionDir, "rewind_points.jsonl"), "");
    writeFileSync(join(sessionDir, "plan.json"), JSON.stringify({
      plan: [
        {},
        { content: "Content fallback" },
        { title: "Title fallback" }
      ]
    }));
    const parse = JSON.parse;
    vi.spyOn(JSON, "parse").mockImplementation((value: string) => {
      if (value === "\"throw-non-error\"") {
        throw "string failure";
      }
      return parse(value) as unknown;
    });

    const replay = inspectGrokSessionReplay(
      { home },
      createGrokSessionKey(encodedWorkspace, "edge-session")
    );

    expect(replay).toMatchObject({
      status: "warning",
      quarantine: [expect.objectContaining({
        file: "updates.jsonl",
        line: 1,
        reason: "Replay update could not be parsed."
      })],
      plan: {
        source: "plan.json",
        entries: [
          { id: "0", text: "" },
          { id: "1", text: "Content fallback" },
          { id: "2", text: "Title fallback" }
        ]
      }
    });
  });

  it("covers setup doctor ACP root extensions and reported method shapes", async () => {
    const root = scaffoldProject();
    const home = tempDir("agentscope-doctor-edge-home-");
    const binDir = tempDir("agentscope-doctor-edge-bin-");
    writeDoctorGrok(join(binDir, "grok"));

    const report = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 1_000
      }
    );

    expect(check(report, "grok-stdio-startup")).toMatchObject({ ok: true });
    expect(check(report, "grok-extension-methods")).toMatchObject({
      ok: false,
      message: expect.stringContaining("x.ai/fs/future-array")
    });

    const capabilityOnlyReport = await runDoctor(
      {},
      {
        checkProcess: false,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        acpMetadata: {
          protocolVersion: "1",
          serverInfo: {},
          capabilities: {
            filesystem: { supported: true, methods: ["x.ai/fs/read_file", "x.ai/fs/future-capability"] }
          },
          warnings: []
        }
      }
    );
    expect(check(capabilityOnlyReport, "grok-extension-methods")).toMatchObject({
      ok: false,
      message: expect.stringContaining("x.ai/fs/future-capability")
    });
  });

  it("covers ACP stream shutdown guards and idempotent dispose", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: { childFactory: () => child }
    });
    const events: Array<{ type: string; phase?: string; code?: string }> = [];
    client.onUpdate((event) => events.push(event));

    client.dispose();
    client.dispose();
    child.emit("error", new Error("late crash"));

    expect(events).toEqual([
      expect.objectContaining({ type: "process_lifecycle", phase: "shutdown" })
    ]);
    expect(child.kill).toHaveBeenCalledTimes(1);
  });

  it("covers runtime disposed checkpoints, poller cleanup, and prompt summaries", async () => {
    for (const mode of ["after-initialize", "after-authenticate", "after-session", "catch-disposed"] as const) {
      vi.resetModules();
      let runtime: {
        dispose: () => void;
        start: () => Promise<void>;
        state: () => { connection: string };
      };
      vi.doMock("../../server/acp/AcpClient", () => ({
        AcpClient: class {
          onUpdate(): () => void {
            return () => undefined;
          }

          async initialize(): Promise<void> {
            if (mode === "after-initialize" || mode === "catch-disposed") {
              runtime.dispose();
            }
            if (mode === "catch-disposed") {
              throw new Error("disposed failure");
            }
          }

          async authenticate(): Promise<void> {
            if (mode === "after-authenticate") {
              runtime.dispose();
            }
          }

          async createOrLoadSession(): Promise<void> {
            if (mode === "after-session") {
              runtime.dispose();
            }
          }

          dispose(): void {
            return undefined;
          }
        }
      }));
      const { AgentScopeRuntime } = await import("../../server/runtime");
      runtime = new AgentScopeRuntime(loadConfig({}, process.cwd()));

      await runtime.start();

      expect(runtime.state().connection).toMatch(/connecting|disconnected/);
    }

    vi.resetModules();
    vi.doUnmock("../../server/acp/AcpClient");
    const { AgentScopeRuntime } = await import("../../server/runtime");
    const promptRuntime = new AgentScopeRuntime(loadConfig({}, process.cwd()));
    const events: Array<{ type: string; summary?: string; attachmentCount?: number }> = [];
    promptRuntime.onEvent((event) => {
      if (event.type === "user_prompt") {
        events.push(event);
      }
    });
    (promptRuntime as unknown as {
      acp: {
        prompt: () => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: async () => ({ requestId: 1, summary: "Done.", result: { ok: true } }),
      negotiation: () => null,
      dispose: () => undefined
    };
    (promptRuntime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };
    (promptRuntime as unknown as {
      emitUserPrompt: (
        sessionId: string,
        input: { text: string; parts: Array<{ type: "text"; text: string }>; attachments: Array<{ path: string }> },
        context: Record<string, never>
      ) => void;
    }).emitUserPrompt(
      "s1",
      {
        text: "x".repeat(400),
        parts: [{ type: "text", text: "x".repeat(400) }],
        attachments: [{ path: "README.md" }]
      },
      {}
    );
    expect(events[0]).toMatchObject({
      attachmentCount: 1,
      summary: expect.stringContaining("1 attachment reference")
    });
    expect(events[0].summary).toContain("...");
    (promptRuntime as unknown as {
      emitUserPrompt: (
        sessionId: string,
        input: { text: string; parts: Array<{ type: "text"; text: string }>; attachments: Array<{ path: string }> },
        context: Record<string, never>
      ) => void;
    }).emitUserPrompt(
      "s1",
      {
        text: "two part prompt",
        parts: [{ type: "text", text: "one" }, { type: "text", text: "two" }],
        attachments: []
      },
      {}
    );
    expect(events[1]).toMatchObject({
      summary: expect.stringContaining("2 prompt parts")
    });
    promptRuntime.dispose();

    const disposedRuntime = new AgentScopeRuntime(loadConfig({}, process.cwd()));
    disposedRuntime.dispose();
    const poller = setInterval(() => undefined, 1_000);
    const unregister = disposedRuntime.registerBackgroundPoller(poller);
    expect(unregister()).toBeUndefined();

    const activeRuntime = new AgentScopeRuntime(loadConfig({}, process.cwd()));
    const activePoller = setInterval(() => undefined, 1_000);
    const unregisterActive = activeRuntime.registerBackgroundPoller(activePoller);
    expect(unregisterActive()).toBeUndefined();
    activeRuntime.dispose();
  });

  it("covers shutdown timeout, websocket rejects, HTTP rejects, and duplicate signals", async () => {
    vi.useFakeTimers();
    let closeHttp: ((error?: Error) => void) | undefined;
    const server = {
      listening: true,
      close: vi.fn((callback: (error?: Error) => void) => {
        closeHttp = callback;
        return server;
      }),
      closeAllConnections: vi.fn()
    };
    const terminatingClient = {
      readyState: 2,
      CLOSED: 3,
      OPEN: 1,
      close: vi.fn(),
      terminate: vi.fn()
    };
    const openClient = {
      readyState: 1,
      CLOSED: 3,
      OPEN: 1,
      close: vi.fn(),
      terminate: vi.fn()
    };
    const webSocketServer = {
      clients: new Set([terminatingClient, openClient]),
      close: vi.fn((callback: (error?: Error) => void) => {
        callback();
      })
    };

    const shutdown = gracefulShutdownServer(
      server as never,
      { dispose: vi.fn() },
      { webSocketServer: webSocketServer as never, timeoutMs: 10 }
    );
    expect(openClient.close).toHaveBeenCalledWith(1001, "AgentScope is shutting down.");
    expect(terminatingClient.terminate).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(10);
    expect(server.closeAllConnections).toHaveBeenCalledOnce();
    closeHttp?.();
    await expect(shutdown).resolves.toBeUndefined();

    await expect(gracefulShutdownServer(
      { listening: false, close: vi.fn(), closeAllConnections: vi.fn() } as never,
      { dispose: vi.fn() },
      {
        webSocketServer: {
          clients: new Set(),
          close: (callback: (error?: Error) => void) => callback(new Error("ws close failed"))
        } as never,
        timeoutMs: 100
      }
    )).rejects.toThrow("ws close failed");

    await expect(gracefulShutdownServer(
      {
        listening: true,
        close: (callback: (error?: Error) => void) => callback(new Error("http close failed")),
        closeAllConnections: vi.fn()
      } as never,
      { dispose: vi.fn() },
      { timeoutMs: 100 }
    )).rejects.toThrow("http close failed");

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const exitCodes: number[] = [];
    shutdownServer(
      {
        listening: true,
        close: (callback: (error?: Error) => void) => callback(new Error("shutdown failed")),
        closeAllConnections: vi.fn()
      } as never,
      { dispose: vi.fn() } as never,
      ((code?: number) => {
        exitCodes.push(code ?? 0);
        return undefined as never;
      }) as never,
      { timeoutMs: 100 }
    );
    await vi.waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith("AgentScope shutdown failed: shutdown failed");
    });
    expect(exitCodes).toEqual([1]);

    const signalHandlers = new Map<string, () => void>();
    const listenServer = http.createServer();
    const runtimeLike = {
      start: vi.fn(),
      dispose: vi.fn(),
      state: vi.fn(),
      diagnostics: vi.fn()
    };
    let exited = 0;
    const freePort = await reserveFreePort();
    const started = startServer({
      app: {} as never,
      server: listenServer,
      webSocketServer: undefined as never,
      runtime: runtimeLike as never,
      config: loadConfig({ AGENTSCOPE_PORT: String(freePort) }, process.cwd())
    }, {
      on: ((signal: string, handler: (...args: unknown[]) => void) => {
        signalHandlers.set(signal, () => handler(signal));
        return undefined as never;
      }) as NodeJS.Process["on"]
    }, ((code?: number) => {
      exited += code ?? 0;
      return undefined as never;
    }) as never);
    await waitForListening(started.server);
    signalHandlers.get("SIGTERM")?.();
    signalHandlers.get("SIGTERM")?.();
    await new Promise<void>((resolve) => started.server.once("close", () => resolve()));
    expect(runtimeLike.dispose).toHaveBeenCalledOnce();
    expect(exited).toBe(0);
  });

  it("covers memory preview route validation and unavailable previews", async () => {
    const root = tempDir("agentscope-route-memory-preview-");
    const home = join(root, "home");
    mkdirSync(join(home, ".grok", "memory"), { recursive: true });
    const created = createApp(loadConfig({ HOME: home }, process.cwd()));
    await new Promise<void>((resolve) => created.server.listen(0, "127.0.0.1", resolve));
    const address = created.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const invalid = await fetch(`${baseUrl}/api/memory/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: "" })
      });
      expect(invalid.status).toBe(400);
      await expect(invalid.json()).resolves.toMatchObject({
        error: { message: "Memory preview requires an itemId." }
      });

      const missing = await fetch(`${baseUrl}/api/memory/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: "missing" })
      });
      expect(missing.status).toBe(404);
      await expect(missing.json()).resolves.toMatchObject({
        error: { message: "Memory preview is unavailable." }
      });
    } finally {
      created.runtime.dispose();
      created.server.closeAllConnections();
      await new Promise<void>((resolve) => created.server.close(() => resolve()));
    }
  });

  it("persists local state through the store with derived workspace indexes", () => {
    const workspace = tempDir("agentscope-local-state-store-");
    const store = new LocalStateStore({
      workspace,
      enabled: true,
      now: () => "2026-05-19T00:00:00.000Z"
    });

    store.recordSession({
      sessionId: "one",
      workspace: "/repo-b",
      createdAt: "2026-05-18T00:00:00.000Z"
    });
    store.recordSession({
      sessionId: "two",
      workspace: "/repo-b",
      createdAt: "2026-05-19T00:00:00.000Z"
    });
    store.recordSession({
      sessionId: "three",
      workspace: "/repo-a",
      createdAt: "2026-05-19T00:00:00.000Z"
    });

    expect(store.load().state.sessionIndex.workspaces.map((entry) => entry.workspace)).toEqual([
      "/repo-a",
      "/repo-b"
    ]);
  });

  it("migrates legacy local state timestamps when version one data omits updatedAt", () => {
    const normalized = normalizeLocalState({
      schemaVersion: 1,
      retention: { maxRecentSessions: 5, maxReplayEvents: 5 },
      recentSessions: [],
      replayEvents: []
    }, "2026-05-19T05:00:00.000Z");

    expect(normalized.state.updatedAt).toBe("2026-05-19T05:00:00.000Z");
  });
});

function terminalDetail(snapshot: ReturnType<typeof inspectConfigOverview>, id: string): string[] {
  return snapshot.terminal.find((entry) => entry.id === id)?.details ?? [];
}

function terminalSource(snapshot: ReturnType<typeof inspectConfigOverview>, id: string): string | undefined {
  return snapshot.terminal.find((entry) => entry.id === id)?.source;
}

function featureDetails(snapshot: ReturnType<typeof inspectConfigOverview>, id: string): string[] {
  return snapshot.projectFeatures.find((entry) => entry.id === id)?.details ?? [];
}

function check(report: Awaited<ReturnType<typeof runDoctor>>, id: string) {
  const found = report.checks.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(`Missing doctor check: ${id}`);
  }
  return found;
}

function tempDir(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  tempRoots.push(root);
  return root;
}

function scaffoldProject(): string {
  const root = tempDir("agentscope-doctor-project-");
  mkdirSync(join(root, "node_modules"), { recursive: true });
  writeFileSync(join(root, "TODO.md"), "# AgentScope TODO: Complete Product Build\n");
  writeFileSync(join(root, "playwright.config.ts"), "export default { projects: [{ name: 'chromium' }, { name: 'mobile-chromium' }] };\n");
  writeFileSync(join(root, "package.json"), JSON.stringify({
    name: "agentscope-fixture",
    version: "0.0.0",
    engines: { node: ">=20" },
    scripts: { doctor: "tsx scripts/doctor.ts", "test:all": "npm test" },
    devDependencies: { "@playwright/test": "1.0.0" }
  }));
  writeFileSync(join(root, "package-lock.json"), JSON.stringify({
    name: "agentscope-fixture",
    version: "0.0.0",
    lockfileVersion: 3,
    packages: { "": { name: "agentscope-fixture", version: "0.0.0" } }
  }));
  return root;
}

function writeDoctorGrok(path: string): void {
  writeFileSync(path, `#!/usr/bin/env node
const readline = require("node:readline");
if (process.argv.includes("--version")) {
  console.log("grok 0.2.0");
  process.exit(0);
}
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.method === "initialize") {
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: "1",
        serverInfo: { name: "fake-grok", version: "0.2.0" },
        capabilities: {
          session: true,
          streaming: true,
          permissions: true,
          filesystem: ["x.ai/fs/read_file", "x.ai/fs/future-array"],
          terminal: { supported: true }
        },
        extensions: {
          filesystem: {
            supported: true,
            methods: ["x.ai/fs/read_file", "x.ai/fs/future-root"]
          },
          terminal: {
            supported: true,
            supportedMethods: ["x.ai/terminal/create"]
          },
          search: true
        }
      }
    }) + "\\n");
  }
});
`);
  chmodSync(path, 0o755);
}

function fakeChild(): RpcChild & {
  writes: string[];
  stdout: PassThrough;
  stderr: PassThrough;
  emit: (event: "exit" | "error", ...args: unknown[]) => void;
  kill: ReturnType<typeof vi.fn>;
} {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const writes: string[] = [];
  const listeners = new Map<string, Function[]>();
  const child: RpcChild & {
    writes: string[];
    stdout: PassThrough;
    stderr: PassThrough;
    emit: (event: "exit" | "error", ...args: unknown[]) => void;
    kill: ReturnType<typeof vi.fn>;
  } = {
    stdin: {
      write(chunk: string | Uint8Array): boolean {
        writes.push(String(chunk).trim());
        return true;
      }
    } as NodeJS.WritableStream,
    stdout,
    stderr,
    writes,
    kill: vi.fn(),
    on(event: "exit" | "error", listener: Function) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return this;
    },
    emit(event: "exit" | "error", ...args: unknown[]): void {
      for (const listener of listeners.get(event) ?? []) {
        listener(...args);
      }
    }
  };
  return child;
}

function waitForListening(server: http.Server): Promise<void> {
  if (server.listening) {
    return Promise.resolve();
  }
  return new Promise((resolve) => server.once("listening", () => resolve()));
}

async function reserveFreePort(): Promise<number> {
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
  return address.port;
}
