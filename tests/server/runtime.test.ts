import { afterEach, describe, expect, it } from "vitest";
import { AgentScopeRuntime, setupErrorMessage } from "../../server/runtime";
import { loadConfig } from "../../server/config";
import type { AgentScopeEvent } from "../../src/lib/events";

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

  it("reports generic initialize failures from the mock Grok fixture", async () => {
    const runtime = runtimeWithFakeMode("initialize-error");
    runtimes.push(runtime);

    await runtime.start();

    expect(runtime.state()).toMatchObject({
      connection: "error",
      errors: [expect.stringContaining("initialize failed")]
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
      promptStatus: "error",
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
        prompt: () => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: () => new Promise((resolve) => {
        finishPrompt = () => resolve({ requestId: 1, summary: "Done.", result: { ok: true } });
      }),
      negotiation: () => null,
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
    expect(runtime.state().promptStatus).toBe("complete");
  });

  it("normalizes prompt text parts and rejects empty prompt input", async () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    const events: Array<{ type: string; code?: string }> = [];
    const userPrompts: Array<{
      type: string;
      text?: string;
      summary?: string;
      partCount?: number;
      attachmentCount?: number;
    }> = [];
    let capturedParts: unknown;
    runtime.onEvent((event) => {
      if (event.type === "error") {
        events.push(event);
      }
      if (event.type === "user_prompt") {
        userPrompts.push(event);
      }
    });
    (runtime as unknown as {
      acp: {
        prompt: (_sessionId: string, parts: unknown) => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: async (_sessionId, parts) => {
        capturedParts = parts;
        return { requestId: 1, summary: "Done.", result: { ok: true } };
      },
      negotiation: () => null,
      dispose: () => undefined
    };
    (runtime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };

    await runtime.prompt({ text: "", parts: [{ type: "text", text: "from parts" }] });
    expect(capturedParts).toEqual([{ type: "text", text: "from parts" }]);
    await runtime.prompt({ text: "text only" });
    expect(capturedParts).toEqual([{ type: "text", text: "text only" }]);
    await runtime.prompt("api_key=secret-value");
    expect(capturedParts).toEqual([{ type: "text", text: "api_key=secret-value" }]);

    await runtime.prompt("");
    await runtime.prompt({ text: "" });
    await runtime.prompt({ text: "", parts: [{ type: "text", text: "" }] });

    expect(events).toEqual([
      expect.objectContaining({ code: "PROMPT_EMPTY" }),
      expect.objectContaining({ code: "PROMPT_EMPTY" }),
      expect.objectContaining({ code: "PROMPT_EMPTY" })
    ]);
    expect(userPrompts).toEqual([
      expect.objectContaining({
        type: "user_prompt",
        text: "from parts",
        partCount: 1,
        attachmentCount: 0
      }),
      expect.objectContaining({
        type: "user_prompt",
        text: "text only",
        partCount: 1,
        attachmentCount: 0
      }),
      expect.objectContaining({
        type: "user_prompt",
        text: "[redacted]",
        summary: "Submitted 1 prompt part: [redacted]"
      })
    ]);
    expect(runtime.state().promptStatus).toBe("error");
  });

  it("prevents duplicate prompts and cancels the active prompt", async () => {
    let rejectPrompt: ((error: Error) => void) | undefined;
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    const events: Array<{ type: string; code?: string; targetClientId?: string }> = [];
    runtime.onEvent((event) => {
      if (event.type === "error") {
        events.push(event);
      }
    });
    (runtime as unknown as {
      acp: {
        prompt: () => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        cancelPrompt: () => boolean;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: () => new Promise<{ requestId: number; summary: string; result: { ok: boolean } }>((_resolve, reject) => {
        rejectPrompt = reject;
      }),
      cancelPrompt: () => {
        rejectPrompt?.(new Error("Prompt cancelled by user."));
        return true;
      },
      negotiation: () => null,
      dispose: () => undefined
    };
    (runtime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };

    const prompt = runtime.prompt("hello", { clientId: "client-1" });
    expect(runtime.state().promptStatus).toBe("running");
    await runtime.prompt("duplicate", { clientId: "client-1" });
    runtime.cancelPrompt({ clientId: "client-1" });
    await prompt;
    expect(runtime.state().promptStatus).toBe("error");
    runtime.cancelPrompt({ clientId: "client-1" });

    expect(events).toEqual([
      expect.objectContaining({ code: "PROMPT_ALREADY_RUNNING", targetClientId: "client-1" }),
      expect.objectContaining({ code: "PROMPT_CANCELLED", targetClientId: "client-1" }),
      expect.objectContaining({ code: "PROMPT_NOT_RUNNING", targetClientId: "client-1" })
    ]);
  });

  it("disposes by cancelling active prompts and clearing background pollers", async () => {
    let rejectPrompt: ((error: Error) => void) | undefined;
    let cancelReason: string | undefined;
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    const poller = setInterval(() => undefined, 1_000);
    runtime.registerBackgroundPoller(poller);
    (runtime as unknown as {
      acp: {
        prompt: () => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        cancelPrompt: (reason?: string) => boolean;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: () => new Promise<{ requestId: number; summary: string; result: { ok: boolean } }>((_resolve, reject) => {
        rejectPrompt = reject;
      }),
      cancelPrompt: (reason) => {
        cancelReason = reason;
        rejectPrompt?.(new Error(reason ?? "cancelled"));
        return true;
      },
      negotiation: () => null,
      dispose: () => undefined
    };
    (runtime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };

    const prompt = runtime.prompt("hello");
    expect(runtime.state().promptStatus).toBe("running");
    runtime.dispose();
    await prompt;
    runtime.dispose();

    expect(cancelReason).toBe("Runtime shutting down.");
    expect(runtime.state()).toMatchObject({
      connection: "disconnected",
      promptStatus: "error",
      errors: ["Runtime shutting down."]
    });
  });

  it("reports non-local runtime state when configured that way", () => {
    const runtime = new AgentScopeRuntime({
      ...testConfig(),
      host: "0.0.0.0"
    });
    runtimes.push(runtime);

    expect(runtime.state().localOnly).toBe(false);
  });

  it("reports bounded runtime diagnostics for process, websocket, HTTP, and local state", () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    const events: Array<{ type: string; phase?: string; source?: string; details?: unknown }> = [];
    const unsubscribe = runtime.onEvent((event) => events.push(event));

    runtime.clientConnected();
    runtime.clientConnected();
    runtime.clientDisconnected();
    runtime.clientDisconnected();
    runtime.clientDisconnected();
    runtime.clientConnected("client-stable-1");
    runtime.clientDisconnected("client-stable-1");
    runtime.clientConnected("client-stable-1");
    runtime.clientDisconnected("client-stable-1");
    runtime.recordRejectedClientMessage();
    runtime.recordDroppedMessage();
    unsubscribe();

    expect(runtime.diagnostics()).toMatchObject({
      schemaVersion: 1,
      process: {
        connection: "idle",
        promptStatus: "idle",
        sessionId: null,
        eventSequence: 1,
        errorCount: 0,
        reconnectAttempts: 1
      },
      websocket: {
        activeClients: 0,
        listenerCount: 0,
        rejectedMessages: 1,
        droppedMessages: 1
      },
      http: {
        localOnly: true,
        debugRaw: false
      },
      localState: {
        enabled: false
      }
    });
    expect(events).toEqual([
      expect.objectContaining({
        type: "process_lifecycle",
        phase: "reconnect",
        source: "runtime",
        details: { clientId: "client-stable-1", reconnectAttempts: 1 }
      })
    ]);
  });

  it("emits restart lifecycle before replacing an active ACP process", async () => {
    const runtime = runtimeWithFakeMode("normal");
    runtimes.push(runtime);
    const events: Array<{ type: string; phase?: string; source?: string }> = [];
    runtime.onEvent((event) => events.push(event));

    await runtime.start();
    await runtime.start();

    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "process_lifecycle", phase: "spawn", source: "acp" }),
      expect.objectContaining({ type: "process_lifecycle", phase: "ready", source: "acp" }),
      expect.objectContaining({ type: "process_lifecycle", phase: "restart", source: "runtime" }),
      expect.objectContaining({ type: "process_lifecycle", phase: "shutdown", source: "acp" })
    ]));
    expect(runtime.state()).toMatchObject({
      connection: "connected",
      errors: []
    });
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
      session: { sessionId: "loaded-session", model: "grok-build" }
    });
    expect(events).toEqual(expect.arrayContaining([
      "session_ready",
      "permission_requested",
      "permission_audit"
    ]));
    expect(runtime.mcpServers()).toEqual(testConfig().mcpServers);
  });

  it("enriches runtime events with sequence, source, target, and correlation metadata", async () => {
    const runtime = runtimeWithFakeMode("known-permission-request");
    runtimes.push(runtime);
    const events: Array<{
      type: string;
      sequence?: number;
      source?: string;
      targetClientId?: string;
      correlationId?: string;
    }> = [];
    runtime.onEvent((event) => events.push(event));

    await runtime.start();
    await runtime.prompt("Trigger known permission", {
      clientId: "client-1",
      correlationId: "turn-1",
      parentId: "parent-1"
    });
    runtime.reportClientError("Bad client payload.", "BAD_CLIENT", {
      clientId: "client-2",
      correlationId: "turn-2"
    });

    expect(events.map((event) => event.sequence)).toEqual(
      events.map((_event, index) => index + 1)
    );
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: "process_lifecycle",
        source: "acp"
      })
    ]));
    expect(events.find((event) => event.type === "session_ready")).toMatchObject({
      type: "session_ready",
      source: "acp"
    });
    const promptEvents = events.filter((event) => event.correlationId === "turn-1");
    expect(promptEvents.length).toBeGreaterThan(0);
    expect(promptEvents.every((event) => event.targetClientId === "client-1")).toBe(true);
    expect(promptEvents.every((event) =>
      event.source === "acp" || event.source === "runtime" || event.source === "client"
    )).toBe(true);
    expect(promptEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: "user_prompt",
        source: "client",
        targetClientId: "client-1",
        correlationId: "turn-1",
        text: "Trigger known permission"
      }),
      expect.objectContaining({
        type: "permission_requested",
        source: "acp",
        targetClientId: "client-1",
        correlationId: "turn-1"
      }),
      expect.objectContaining({
        type: "prompt_result",
        source: "runtime",
        targetClientId: "client-1",
        correlationId: "turn-1",
        status: "complete"
      })
    ]));
    expect(events[events.length - 1]).toMatchObject({
      type: "error",
      source: "runtime",
      targetClientId: "client-2",
      correlationId: "turn-2"
    });
  });

  it("preserves ACP-provided target and correlation metadata over action context", async () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    const events: Array<{
      type: string;
      sequence?: number;
      source?: string;
      targetClientId?: string;
      correlationId?: string;
    }> = [];
    runtime.onEvent((event) => events.push(event));
    (runtime as unknown as {
      acp: {
        prompt: () => Promise<{ requestId: number; summary: string; result: { ok: boolean } }>;
        negotiation: () => null;
        dispose: () => void;
      };
      session: { sessionId: string; workspace: string };
    }).acp = {
      prompt: async () => {
        (runtime as unknown as {
          handleAcpEvent: (event: {
            id: string;
            type: "permission_requested";
            timestamp: string;
            requestId: string;
            method: string;
            status: "pending";
            summary: string;
            workspace: string;
            risk: "read";
            targetClientId: string;
            correlationId: string;
          }) => void;
        }).handleAcpEvent({
          id: "permission-1",
          type: "permission_requested",
          timestamp: new Date().toISOString(),
          requestId: "req-1",
          method: "x.ai/fs/read_file",
          status: "pending",
          summary: "Read",
          workspace: process.cwd(),
          risk: "read",
          targetClientId: "source-client",
          correlationId: "source-turn"
        });
        return { requestId: 1, summary: "Done.", result: { ok: true } };
      },
      negotiation: () => null,
      dispose: () => undefined
    };
    (runtime as unknown as { session: { sessionId: string; workspace: string } }).session = {
      sessionId: "s1",
      workspace: process.cwd()
    };

    await runtime.prompt("hello", {
      clientId: "context-client",
      correlationId: "context-turn"
    });

    expect(events.find((event) => event.type === "permission_requested")).toMatchObject({
      type: "permission_requested",
      source: "acp",
      targetClientId: "source-client",
      correlationId: "source-turn",
      sequence: 2
    });
  });

  it("records reset and load failures from an active ACP client", async () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    (runtime as unknown as {
      acp: {
        newSession: () => Promise<never>;
        loadSession: () => Promise<never>;
        negotiation: () => null;
        dispose: () => void;
      };
    }).acp = {
      newSession: async () => {
        throw new Error("reset failed");
      },
      loadSession: async () => {
        throw new Error("load failed");
      },
      negotiation: () => null,
      dispose: () => undefined
    };

    await runtime.resetSession();
    await runtime.loadSession("existing");

    expect(runtime.state().errors).toEqual([
      "reset failed",
      "load failed"
    ]);
  });

  it("records local state write failures without crashing runtime events", () => {
    const runtime = new AgentScopeRuntime(testConfig());
    runtimes.push(runtime);
    (runtime as unknown as {
      localState: {
        recordSession: () => never;
        recordEvent: () => never;
      };
    }).localState = {
      recordSession: () => {
        throw new Error("session disk full");
      },
      recordEvent: () => {
        throw new Error("event disk full");
      }
    };

    (runtime as unknown as {
      persistLocalSession: (session: { sessionId: string; workspace: string }) => void;
      persistLocalEvent: (event: {
        id: string;
        type: "agent_message_chunk";
        timestamp: string;
        text: string;
      }) => void;
    }).persistLocalSession({ sessionId: "s1", workspace: "/repo" });
    (runtime as unknown as {
      persistLocalEvent: (event: {
        id: string;
        type: "agent_message_chunk";
        timestamp: string;
        text: string;
      }) => void;
    }).persistLocalEvent({
      id: "m1",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "hello"
    });

    expect(runtime.state().errors).toEqual([
      "Local state session write failed: session disk full",
      "Local state event write failed: event disk full"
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

  it("streams the deterministic all-event mock Grok fixture through runtime normalization", async () => {
    const runtime = runtimeWithFakeMode("all-events");
    runtimes.push(runtime);
    const events: AgentScopeEvent[] = [];
    runtime.onEvent((event) => events.push(event));

    await runtime.start();
    await runtime.prompt("Stream every deterministic event fixture.");
    await runtime.permissionDecision("known-all-events-1", "denied");
    await waitForRuntimeEvent(events, (event) => event.type === "permission_audit");

    const eventTypes = new Set(events.map((event) => event.type));
    expect(eventTypes).toEqual(new Set([
      "process_lifecycle",
      "session_ready",
      "user_prompt",
      "permission_requested",
      "extension_audit",
      "unsupported_request",
      "raw_acp_event",
      "agent_thought_chunk",
      "tool_call",
      "hook_failure",
      "memory_runtime",
      "runtime_activity",
      "plan_updated",
      "error",
      "session_notification",
      "agent_message_chunk",
      "prompt_result",
      "permission_audit"
    ]));
    expect(JSON.stringify(events)).not.toContain("token=secret");
  });
});

async function waitForRuntimeEvent(
  events: AgentScopeEvent[],
  predicate: (event: AgentScopeEvent) => boolean,
  timeoutMs = 1_000
): Promise<void> {
  const started = Date.now();
  while (!predicate(events[events.length - 1]) && !events.some(predicate)) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("Timed out waiting for runtime fixture event");
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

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
