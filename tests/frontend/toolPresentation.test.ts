import { describe, expect, it } from "vitest";
import type { RuntimeActivityEvent, ToolCallEvent } from "../../src/lib/events";
import {
  extractPayloadFileChanges,
  extractToolFileChanges,
  formatToolDisplayValue,
  inspectToolOutput,
  toolDisplayMode,
  toolLifecycleTags
} from "../../src/lib/toolPresentation";

describe("tool presentation helpers", () => {
  it("derives distinct display modes and lifecycle tags", () => {
    expect(toolDisplayMode(tool("x.ai/terminal/run", "terminal", "execute"))).toBe("terminal");
    expect(toolDisplayMode(tool("x.ai/web/fetch", "web", "network"))).toBe("web");
    expect(toolDisplayMode(tool("x.ai/todo/update", "todo", "write"))).toBe("todo");
    expect(toolDisplayMode(tool("x.ai/memory/recall", "memory", "read"))).toBe("memory");
    expect(toolDisplayMode(tool("x.ai/background/run", "background", "execute"))).toBe("task");
    expect(toolDisplayMode(tool("x.ai/scheduler/create", "scheduler", "execute"))).toBe("task");
    expect(toolDisplayMode(tool("x.ai/task/start", "task", "execute"))).toBe("task");
    expect(toolDisplayMode(tool("x.ai/search/rg", "search", "read"))).toBe("grep");
    expect(toolDisplayMode(tool("custom grep", "unknown", "unknown"))).toBe("grep");
    expect(toolDisplayMode(tool("x.ai/fs/edit_file", "filesystem", "write"))).toBe("edit");
    expect(toolDisplayMode(tool("x.ai/fs/write_file", "filesystem", "write"))).toBe("write");
    expect(toolDisplayMode(tool("x.ai/git/status", "git", "read"))).toBe("read");
    expect(toolDisplayMode(tool("unknown", "unknown", "unknown"))).toBe("unknown");

    expect(toolLifecycleTags({ category: "terminal", status: "running" })).toEqual([
      "running",
      "foreground command"
    ]);
    expect(toolLifecycleTags({ category: "terminal", status: "running", taskId: "term-1" })).toEqual([
      "running",
      "background terminal",
      "task term-1"
    ]);
    expect(toolLifecycleTags({ category: "scheduler", status: "scheduled", taskId: "sched-1" })).toEqual([
      "scheduled",
      "scheduler task",
      "task sched-1"
    ]);
    expect(toolLifecycleTags({ category: "background", status: "monitoring" })).toEqual([
      "monitoring",
      "background task"
    ]);
  });

  it("formats and inspects output preview, expansion, truncation, and empty values", () => {
    const long = "x".repeat(601);
    expect(inspectToolOutput(long)).toMatchObject({
      preview: `${"x".repeat(600)} ... [output truncated]`,
      expanded: long,
      truncated: false,
      empty: false
    });
    expect(inspectToolOutput({ truncated: true, preview: "short" })).toMatchObject({
      preview: "short",
      expanded: "short",
      truncated: true,
      empty: false
    });
    expect(inspectToolOutput(Symbol("empty"))).toMatchObject({
      preview: "",
      expanded: "",
      truncated: false,
      empty: true
    });
    expect(inspectToolOutput({ lines: ["one", "two"] }).inspector).toContain("\"lines\": 6");
    expect(formatToolDisplayValue("plain")).toBe("plain");
    expect(formatToolDisplayValue({ ok: true })).toContain("\"ok\": true");
  });

  it("extracts file, diff, git-status, and runtime change metadata", () => {
    const patchTool = tool("x.ai/fs/apply_patch", "filesystem", "write", {
      arguments: {
        path: "src/App.tsx",
        patch: "@@ patch",
        additions: 3,
        deletions: 1
      },
      output: {
        files: [
          { file: "src/App.tsx", status: "modified", diff: "@@ patch" },
          { file: "src/deleted.ts", status: "deleted" }
        ],
        gitStatus: {
          created: ["src/new.ts"],
          renamed: [{ path: "src/renamed.ts" }]
        }
      }
    });

    expect(extractToolFileChanges(patchTool)).toEqual([
      {
        path: "src/App.tsx",
        status: "modified",
        additions: 3,
        deletions: 1,
        diff: "@@ patch"
      },
      {
        path: "src/deleted.ts",
        status: "deleted",
        additions: null,
        deletions: null,
        diff: null
      },
      {
        path: "src/new.ts",
        status: "added",
        additions: null,
        deletions: null,
        diff: null
      },
      {
        path: "src/renamed.ts",
        status: "renamed",
        additions: null,
        deletions: null,
        diff: null
      }
    ]);

    expect(extractToolFileChanges(tool("x.ai/fs/read_file", "filesystem", "read"))).toEqual([]);
    expect(extractPayloadFileChanges(null)).toEqual([]);
    expect(extractPayloadFileChanges({
      type: "tool_call",
      name: "x.ai/git/diff",
      category: "git",
      arguments: { target: "HEAD", diff: "@@ inline" }
    })).toEqual([
      {
        path: "HEAD",
        status: "modified",
        additions: null,
        deletions: null,
        diff: "@@ inline"
      }
    ]);

    const runtime: RuntimeActivityEvent = {
      id: "runtime-1",
      type: "runtime_activity",
      timestamp: "2026-05-18T00:00:00.000Z",
      kind: "diff",
      status: "completed",
      label: "Diff",
      summary: "Diff completed",
      target: "src/App.tsx",
      risk: "write",
      details: "@@ runtime"
    };
    expect(extractPayloadFileChanges(runtime)).toEqual([
      {
        path: "src/App.tsx",
        status: "modified",
        additions: null,
        deletions: null,
        diff: "@@ runtime"
      }
    ]);
    expect(extractPayloadFileChanges({
      ...runtime,
      kind: "monitor",
      label: "Monitor"
    })).toEqual([]);
    expect(extractPayloadFileChanges({
      ...runtime,
      kind: "file_change",
      label: "renamed file",
      target: "src/renamed.ts",
      details: { path: "src/renamed.ts", operation: "rename" }
    })).toEqual([
      {
        path: "src/renamed.ts",
        status: "renamed",
        additions: null,
        deletions: null,
        diff: null
      }
    ]);
    expect(extractPayloadFileChanges({
      ...runtime,
      kind: "file_change",
      label: "created file",
      target: undefined,
      details: undefined
    })).toEqual([
      {
        path: "created file",
        status: "added",
        additions: null,
        deletions: null,
        diff: null
      }
    ]);
    expect(extractPayloadFileChanges({ diff: "@@ no path" })).toEqual([
      {
        path: "inline diff",
        status: "modified",
        additions: null,
        deletions: null,
        diff: "@@ no path"
      }
    ]);
    expect(extractPayloadFileChanges({ files: [{ name: "README.md", status: "added" }] })).toEqual([
      {
        path: "README.md",
        status: "added",
        additions: null,
        deletions: null,
        diff: null
      }
    ]);
  });
});

function tool(
  name: string,
  category: ToolCallEvent["category"],
  risk: ToolCallEvent["risk"],
  overrides: Partial<ToolCallEvent> = {}
): ToolCallEvent {
  return {
    id: name,
    type: "tool_call",
    timestamp: "2026-05-18T00:00:00.000Z",
    name,
    status: "completed",
    category,
    risk,
    ...overrides
  };
}
