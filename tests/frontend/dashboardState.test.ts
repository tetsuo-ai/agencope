import { describe, expect, it } from "vitest";
import { initialDashboardState, reduceEvent } from "../../src/lib/dashboardState";
import { PERFORMANCE_LIMITS } from "../../src/lib/performance";

describe("dashboard state", () => {
  it("tracks session, thoughts, tools, audits, unsupported events, and unknown events", () => {
    const withSession = reduceEvent(initialDashboardState, {
      id: "s1",
      type: "session_ready",
      timestamp: new Date().toISOString(),
      session: { sessionId: "session-1", workspace: "/repo", model: "grok-build" }
    });
    const withThought = reduceEvent(withSession, {
      id: "t1",
      type: "agent_thought_chunk",
      timestamp: new Date().toISOString(),
      text: "thinking"
    });
    const withTool = reduceEvent(withThought, {
      id: "tool1",
      type: "tool_call",
      timestamp: new Date().toISOString(),
      name: "x.ai/fs/read_file",
      status: "done",
      risk: "read",
      category: "filesystem"
    });
    const withHookFailure = reduceEvent(withTool, {
      id: "hook1",
      type: "hook_failure",
      timestamp: new Date().toISOString(),
      hookName: "Safe Shell",
      status: "fail-open",
      summary: "Safe Shell failed open",
      failOpen: true
    });
    const withUnsupported = reduceEvent(withHookFailure, {
      id: "u1",
      type: "unsupported_request",
      timestamp: new Date().toISOString(),
      requestId: "r1",
      method: "x.ai/unknown",
      summary: "blocked",
      workspace: "/repo",
      risk: "unknown"
    });
    const withAudit = reduceEvent(withUnsupported, {
      id: "a1",
      type: "permission_audit",
      timestamp: new Date().toISOString(),
      requestId: "r1",
      method: "permission/request",
      status: "denied",
      summary: "denied"
    });
    const withSafetyAudit = reduceEvent(withAudit, {
      id: "sa1",
      type: "safety_audit",
      timestamp: new Date().toISOString(),
      action: "export",
      target: "JSON replay bundle",
      status: "copied",
      summary: "copied export",
      risk: "read"
    });
    const withProcess = reduceEvent(withSafetyAudit, {
      id: "proc1",
      type: "process_lifecycle",
      timestamp: new Date().toISOString(),
      phase: "ready",
      summary: "ready"
    });
    const withUnknown = reduceEvent(withProcess, {
      id: "raw1",
      type: "raw_acp_event",
      timestamp: new Date().toISOString(),
      label: "raw"
    });

    expect(withUnknown.server).toMatchObject({
      connection: "connected",
      session: { sessionId: "session-1", model: "grok-build" }
    });
    expect(withUnknown.thoughts).toHaveLength(1);
    expect(withUnknown.tools).toHaveLength(1);
    expect(withUnknown.permissions).toHaveLength(0);
    expect(withUnknown.audit).toHaveLength(2);
    expect(withUnknown.process).toHaveLength(1);
    expect(withUnknown.events.map((event) => event.id)).toEqual([
      "s1",
      "t1",
      "tool1",
      "hook1",
      "u1",
      "a1",
      "sa1",
      "proc1",
      "raw1"
    ]);
  });

  it("appends message chunks and stores latest plan", () => {
    const withMessage = reduceEvent(initialDashboardState, {
      id: "m1",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "hello"
    });

    const withPlan = reduceEvent(withMessage, {
      id: "p1",
      type: "plan_updated",
      timestamp: new Date().toISOString(),
      entries: [{ id: "1", text: "Inspect repo" }]
    });

    expect(withPlan.messages).toHaveLength(1);
    expect(withPlan.plan).toEqual([{ id: "1", text: "Inspect repo" }]);
  });

  it("tracks errors and permission requests", () => {
    const withPermission = reduceEvent(initialDashboardState, {
      id: "r1",
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: "req",
      method: "x.ai/terminal/create",
      status: "unsupported",
      summary: "blocked",
      workspace: "/repo",
      risk: "execute"
    });

    const withError = reduceEvent(withPermission, {
      id: "e1",
      type: "error",
      timestamp: new Date().toISOString(),
      message: "missing grok",
      recoverable: true
    });

    expect(withError.permissions).toHaveLength(1);
    expect(withError.errors[0].message).toBe("missing grok");
    expect(withError.server.errors).toEqual([]);
  });

  it("bounds event, permission, audit, process, and error history", () => {
    let state = initialDashboardState;
    for (let index = 0; index < 205; index += 1) {
      state = reduceEvent(state, {
        id: `m${index}`,
        type: "agent_message_chunk",
        timestamp: new Date().toISOString(),
        text: String(index)
      });
    }
    for (let index = 0; index < 30; index += 1) {
      state = reduceEvent(state, {
        id: `p${index}`,
        type: "permission_requested",
        timestamp: new Date().toISOString(),
        requestId: index,
        method: "permission/request",
        status: "pending",
        summary: "review",
        workspace: "/repo",
        risk: "read"
      });
    }
    for (let index = 0; index < 55; index += 1) {
      state = reduceEvent(state, {
        id: `a${index}`,
        type: "permission_audit",
        timestamp: new Date().toISOString(),
        requestId: index,
        method: "permission/request",
        status: "approved",
        summary: "approved"
      });
    }
    for (let index = 0; index < 55; index += 1) {
      state = reduceEvent(state, {
        id: `proc${index}`,
        type: "process_lifecycle",
        timestamp: new Date().toISOString(),
        phase: "stderr",
        summary: `stderr ${index}`
      });
    }
    for (let index = 0; index < 25; index += 1) {
      state = reduceEvent(state, {
        id: `e${index}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: `error ${index}`,
        recoverable: true
      });
    }

    expect(state.events).toHaveLength(200);
    expect(state.permissions).toHaveLength(25);
    expect(state.audit).toHaveLength(50);
    expect(state.process).toHaveLength(50);
    expect(state.errors).toHaveLength(20);
    expect(state.events[0].id).toBe("m170");
  });

  it("bounds retained message, thought, and tool presentation history", () => {
    let state = initialDashboardState;
    for (let index = 0; index < PERFORMANCE_LIMITS.messageEvents + 5; index += 1) {
      state = reduceEvent(state, {
        id: `message-${index}`,
        type: "agent_message_chunk",
        timestamp: new Date().toISOString(),
        text: String(index)
      });
    }
    for (let index = 0; index < PERFORMANCE_LIMITS.thoughtEvents + 5; index += 1) {
      state = reduceEvent(state, {
        id: `thought-${index}`,
        type: "agent_thought_chunk",
        timestamp: new Date().toISOString(),
        text: String(index)
      });
    }
    for (let index = 0; index < PERFORMANCE_LIMITS.toolEvents + 5; index += 1) {
      state = reduceEvent(state, {
        id: `tool-${index}`,
        type: "tool_call",
        timestamp: new Date().toISOString(),
        name: "x.ai/fs/read_file",
        status: "done",
        risk: "read",
        category: "filesystem"
      });
    }

    expect(state.messages).toHaveLength(PERFORMANCE_LIMITS.messageEvents);
    expect(state.messages[0].id).toBe("message-5");
    expect(state.thoughts).toHaveLength(PERFORMANCE_LIMITS.thoughtEvents);
    expect(state.thoughts[0].id).toBe("thought-5");
    expect(state.tools).toHaveLength(PERFORMANCE_LIMITS.toolEvents);
    expect(state.tools[0].id).toBe("tool-5");
  });
});
