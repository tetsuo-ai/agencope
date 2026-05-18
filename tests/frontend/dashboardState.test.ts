import { describe, expect, it } from "vitest";
import { initialDashboardState, reduceEvent } from "../../src/lib/dashboardState";

describe("dashboard state", () => {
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
});
