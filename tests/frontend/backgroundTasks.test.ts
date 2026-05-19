import { describe, expect, it } from "vitest";
import {
  isTaskToolEvent,
  summarizeBackgroundTasks
} from "../../src/lib/backgroundTasks";
import type { ToolCallEvent } from "../../src/lib/events";

describe("background task summaries", () => {
  it("ignores non-task tool calls and groups task activity by task id", () => {
    const filesystem = tool("fs", "filesystem", "completed");
    const started = tool("start", "background", "running", {
      taskId: "task-1",
      timestamp: "2026-05-18T00:00:01.000Z",
      output: "started"
    });
    const updated = tool("update", "background", "completed", {
      taskId: "task-1",
      timestamp: "2026-05-18T00:00:02.000Z",
      output: { lines: 7 }
    });

    expect(isTaskToolEvent(filesystem)).toBe(false);
    expect(isTaskToolEvent(started)).toBe(true);
    expect(summarizeBackgroundTasks([filesystem, started, updated])).toEqual([
      {
        id: "task-1",
        taskId: "task-1",
        name: "update",
        category: "background",
        status: "completed",
        risk: "execute",
        eventCount: 2,
        active: false,
        latestTimestamp: "2026-05-18T00:00:02.000Z",
        outputPollState: "complete",
        outputHistory: [
          "started",
          "{\n  \"lines\": 7\n}"
        ],
        outputPreview: "{\n  \"lines\": 7\n}"
      }
    ]);
  });

  it("summarizes active scheduler and terminal entries with fallbacks", () => {
    const scheduler = tool("scheduler", "scheduler", "scheduled", {
      taskId: "sched-1",
      timestamp: "2026-05-18T00:00:03.000Z",
      arguments: { nextFireAt: "2026-05-18T01:00:00.000Z" },
      output: { ignored: true }
    });
    const terminal = tool("terminal", "filesystem", "started", {
      taskId: "term-1",
      timestamp: "2026-05-18T00:00:04.000Z",
      output: { truncated: true, preview: "npm test..." }
    });
    const symbolOutput = tool("symbol", "terminal", "queued", {
      timestamp: "2026-05-18T00:00:05.000Z",
      output: Symbol("not-json")
    });
    const nextFromOutput = tool("loop", "background", "monitoring", {
      timestamp: "2026-05-18T00:00:06.000Z",
      arguments: ["not-record"],
      output: { nextFireAt: "2026-05-18T02:00:00.000Z" }
    });

    expect(summarizeBackgroundTasks([
      scheduler,
      terminal,
      symbolOutput,
      nextFromOutput
    ])).toMatchObject([
      {
        id: "loop",
        taskId: null,
        active: true,
        outputPollState: "polling",
        nextFireAt: "2026-05-18T02:00:00.000Z",
        outputPreview: "{\n  \"nextFireAt\": \"2026-05-18T02:00:00.000Z\"\n}"
      },
      {
        id: "symbol",
        active: true,
        outputPreview: ""
      },
      {
        id: "term-1",
        category: "filesystem",
        active: true,
        outputPreview: "npm test..."
      },
      {
        id: "sched-1",
        category: "scheduler",
        active: true,
        nextFireAt: "2026-05-18T01:00:00.000Z"
      }
    ]);
  });
});

function tool(
  id: string,
  category: ToolCallEvent["category"],
  status: string,
  overrides: Partial<ToolCallEvent> = {}
): ToolCallEvent {
  return {
    id,
    type: "tool_call",
    timestamp: "2026-05-18T00:00:00.000Z",
    name: id,
    status,
    risk: "execute",
    category,
    ...overrides
  };
}
