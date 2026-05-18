import { afterEach, describe, expect, it } from "vitest";
import { AgentScopeRuntime, setupErrorMessage } from "../../server/runtime";
import { loadConfig } from "../../server/config";

let previousMode: string | undefined;
let capturedMode = false;

describe("AgentScopeRuntime failure modes", () => {
  const runtimes: AgentScopeRuntime[] = [];

  afterEach(() => {
    for (const runtime of runtimes.splice(0)) {
      runtime.dispose();
    }
    if (previousMode === undefined) {
      delete process.env.AGENTSCOPE_FAKE_GROK_MODE;
    } else {
      process.env.AGENTSCOPE_FAKE_GROK_MODE = previousMode;
    }
    capturedMode = false;
  });

  it("reports a missing workspace without starting Grok", async () => {
    const runtime = new AgentScopeRuntime({
      ...testConfig(),
      workspace: "/definitely/missing/agentscope",
      workspaceExists: false
    });
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state()).toMatchObject({
      connection: "error",
      errors: [expect.stringContaining("Workspace does not exist")]
    });
  });

  it("records yolo warnings during construction", () => {
    const runtime = new AgentScopeRuntime({
      ...testConfig(),
      grokArgs: ["agent", "stdio", "--yolo"],
      yoloWarning: true
    });
    runtimes.push(runtime);

    expect(runtime.state()).toMatchObject({
      yoloWarning: true,
      errors: [expect.stringContaining("--yolo")]
    });
  });

  it("reports missing Grok binaries as setup errors", async () => {
    const runtime = new AgentScopeRuntime({
      ...testConfig(),
      grokBin: "/definitely/missing/grok",
      requestTimeoutMs: 25
    });
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state().connection).toBe("error");
    expect(runtime.state().errors).toEqual(
      expect.arrayContaining([expect.stringContaining("Could not start Grok Build")])
    );
  });

  it("reports immediate Grok process exits", async () => {
    const runtime = runtimeWithFakeMode("exit");
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state().connection).toBe("error");
    expect(runtime.state().errors).toEqual(
      expect.arrayContaining([expect.stringContaining("Grok ACP process exited")])
    );
  });

  it("maps auth setup failures to an actionable message", async () => {
    const runtime = runtimeWithFakeMode("initialize-auth-error");
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state()).toMatchObject({
      connection: "error",
      errors: [expect.stringContaining("Grok authentication failed")]
    });
  });

  it("reports initialize timeouts", async () => {
    const runtime = runtimeWithFakeMode("hang-initialize", { requestTimeoutMs: 25 });
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state()).toMatchObject({
      connection: "error",
      errors: [expect.stringContaining("JSON-RPC request timed out: initialize")]
    });
  });

  it("reports session create and load failures", async () => {
    const createRuntime = runtimeWithFakeMode("session-new-error");
    runtimes.push(createRuntime);
    await createRuntime.start();
    expect(createRuntime.state().errors[0]).toContain("session new failed");

    const loadRuntime = runtimeWithFakeMode("session-load-error", {
      sessionId: "existing-session"
    });
    runtimes.push(loadRuntime);
    await loadRuntime.start();
    expect(loadRuntime.state().errors[0]).toContain("session load failed");
  });

  it("records prompt failures without dropping the active session", async () => {
    const runtime = runtimeWithFakeMode("prompt-error");
    runtimes.push(runtime);
    await runtime.start();

    await runtime.prompt("Trigger prompt error.");

    expect(runtime.state()).toMatchObject({
      connection: "connected",
      session: { sessionId: "mock-session-001" },
      errors: [expect.stringContaining("prompt failed")]
    });
  });

  it("reports client actions before Grok is connected", async () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);

    await runtime.prompt("hello");
    await runtime.resetSession();
    await runtime.loadSession("existing");
    await runtime.loadSession("   ");
    await runtime.permissionDecision("req-1", "approved");

    expect(runtime.state().errors).toEqual(
      expect.arrayContaining([
        "Grok is not connected yet.",
        "Session ID is required."
      ])
    );
  });

  it("reports running prompt status while a prompt is in flight", async () => {
    let finishPrompt: (() => void) | undefined;
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    (runtime as unknown as {
      acp: {
        prompt: () => Promise<void>;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: () => new Promise<void>((resolve) => {
        finishPrompt = resolve;
      }),
      dispose: () => undefined
    };
    (runtime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };

    const prompt = runtime.prompt("hello");
    expect(runtime.state().promptStatus).toBe("running");
    finishPrompt?.();
    await prompt;
    expect(runtime.state().promptStatus).toBe("idle");
  });

  it("reports non-local runtime state when configured that way", () => {
    const runtime = new AgentScopeRuntime({
      ...testConfig(),
      host: "0.0.0.0"
    });
    runtimes.push(runtime);

    expect(runtime.state().localOnly).toBe(false);
  });

  it("creates, loads, and audits sessions after startup", async () => {
    const runtime = runtimeWithFakeMode("known-permission-request");
    runtimes.push(runtime);
    const events: string[] = [];
    runtime.onEvent((event) => events.push(event.type));

    await runtime.start();
    await runtime.resetSession();
    await runtime.loadSession(" loaded-session ");
    await runtime.prompt("Trigger known permission");
    await runtime.permissionDecision("known-request-1", "denied");

    expect(runtime.state()).toMatchObject({
      connection: "connected",
      session: { sessionId: "loaded-session" }
    });
    expect(events).toEqual(expect.arrayContaining([
      "session_ready",
      "permission_requested",
      "permission_audit"
    ]));
    expect(runtime.mcpServers()).toEqual(testConfig().mcpServers);
  });

  it("records reset and load failures from an active ACP client", async () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    (runtime as unknown as {
      acp: {
        newSession: () => Promise<never>;
        loadSession: () => Promise<never>;
        dispose: () => void;
      };
    }).acp = {
      newSession: async () => {
        throw new Error("reset failed");
      },
      loadSession: async () => {
        throw new Error("load failed");
      },
      dispose: () => undefined
    };

    await runtime.resetSession();
    await runtime.loadSession("existing");

    expect(runtime.state().errors).toEqual([
      "reset failed",
      "load failed"
    ]);
  });

  it("falls back when setup errors have no message", () => {
    expect(setupErrorMessage(new Error(""))).toBe("Could not start Grok Build.");
  });

  it("surfaces malformed Grok output as a runtime error", async () => {
    const runtime = runtimeWithFakeMode("invalid-json");
    runtimes.push(runtime);
    await runtime.start();

    expect(runtime.state().errors).toEqual(
      expect.arrayContaining([expect.stringContaining("Malformed JSON-RPC line")])
    );
  });
});

function runtimeWithFakeMode(
  mode: string,
  overrides: Partial<ReturnType<typeof testConfig>> = {}
): AgentScopeRuntime {
  if (!capturedMode) {
    previousMode = process.env.AGENTSCOPE_FAKE_GROK_MODE;
    capturedMode = true;
  }
  process.env.AGENTSCOPE_FAKE_GROK_MODE = mode;
  return new AgentScopeRuntime({ ...testConfig(), ...overrides });
}

function testConfig() {
  return loadConfig(
    {
      AGENTSCOPE_GROK_BIN: process.execPath,
      AGENTSCOPE_GROK_ARGS: "tests/fixtures/mock-grok-agent.mjs",
      AGENTSCOPE_REQUEST_TIMEOUT_MS: "100"
    },
    process.cwd()
  );
}
