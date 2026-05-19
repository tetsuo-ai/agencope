import { describe, expect, it } from "vitest";
import {
  classifyPermissionOperation,
  normalizePermissionOperation,
  normalizePermissionScopeSupport,
  oneTimePermissionScopeSupport,
  unsupportedPermissionScopeSupport
} from "../../src/lib/permissionModel";

describe("permission model", () => {
  it("classifies permission operations across core Grok surfaces", () => {
    const cases = [
      ["read file", "filesystem"],
      ["x.ai/fs/write_file", "filesystem"],
      ["Bash npm test", "terminal"],
      ["x.ai/mcp/tool_call", "mcp"],
      ["git commit", "git"],
      ["git worktree create", "worktree"],
      ["memory forget", "memory"],
      ["hook PreToolUse", "hook"],
      ["plugin marketplace install", "plugin"],
      ["fetch https://example.com", "network"],
      ["read metadata", "read"],
      ["apply patch", "write"],
      ["unknown action", "unknown"]
    ] as const;

    for (const [input, operation] of cases) {
      expect(classifyPermissionOperation(input)).toBe(operation);
    }
  });

  it("normalizes explicit operations and falls back to classification", () => {
    expect(normalizePermissionOperation("terminal", "fallback")).toBe("terminal");
    expect(normalizePermissionOperation("danger", "x.ai/fs/read_file")).toBe("filesystem");
  });

  it("models scoped approval support conservatively", () => {
    expect(oneTimePermissionScopeSupport()).toEqual([
      { scope: "one-time", supported: true, reason: undefined },
      {
        scope: "session",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      },
      {
        scope: "workspace",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      },
      {
        scope: "time-bounded",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      }
    ]);
    expect(unsupportedPermissionScopeSupport().every((scope) => !scope.supported)).toBe(true);
    expect(normalizePermissionScopeSupport(["one-time", "workspace"])).toEqual([
      { scope: "one-time", supported: true },
      {
        scope: "session",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      },
      { scope: "workspace", supported: true },
      {
        scope: "time-bounded",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      }
    ]);
  });
});
