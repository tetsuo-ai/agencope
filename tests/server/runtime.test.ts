import { afterEach, describe, expect, it } from "vitest";
import { AgentScopeRuntime } from "../../server/runtime";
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
