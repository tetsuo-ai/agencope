import { describe, expect, it } from "vitest";
import {
  GROK_EXTENSION_CATEGORIES,
  isDocumentedGrokExtensionCategory,
  routeGrokExtensionMethod
} from "../../server/acp/ExtensionRouter";

describe("Grok extension router", () => {
  it("routes documented x.ai extension categories with conservative risk", () => {
    expect(GROK_EXTENSION_CATEGORIES).toEqual([
      "filesystem",
      "git",
      "git_worktree",
      "search",
      "terminal",
      "code_navigation",
      "session",
      "conversation_history",
      "rewind",
      "compaction",
      "auth",
      "feedback",
      "telemetry",
      "share_session",
      "unknown"
    ]);

    const cases = [
      ["x.ai/fs/read_file", "filesystem", "read"],
      ["x.ai/fs/write_file", "filesystem", "write"],
      ["x.ai/git/status", "git", "read"],
      ["x.ai/git/commit", "git", "write"],
      ["x.ai/git/worktree/create", "git_worktree", "write"],
      ["x.ai/search/rg", "search", "read"],
      ["x.ai/terminal/create", "terminal", "execute"],
      ["x.ai/code/symbols", "code_navigation", "read"],
      ["x.ai/session/load", "session", "read"],
      ["x.ai/history/list", "conversation_history", "read"],
      ["x.ai/session/rewind", "rewind", "write"],
      ["x.ai/session/compact", "compaction", "write"],
      ["x.ai/auth/oauth_url", "auth", "network"],
      ["x.ai/feedback/send", "feedback", "network"],
      ["x.ai/telemetry/status", "telemetry", "network"],
      ["x.ai/session/share", "share_session", "network"]
    ] as const;

    for (const [method, category, risk] of cases) {
      expect(routeGrokExtensionMethod(method)).toMatchObject({
        method,
        namespace: "x.ai",
        category,
        risk,
        supported: false
      });
    }
  });

  it("keeps unknown methods typed but unsupported", () => {
    expect(routeGrokExtensionMethod("x.ai/future/do")).toMatchObject({
      namespace: "x.ai",
      category: "unknown",
      risk: "unknown",
      supported: false
    });
    expect(routeGrokExtensionMethod("host/unknown")).toMatchObject({
      namespace: "unknown",
      category: "unknown",
      risk: "unknown",
      supported: false
    });
    expect(isDocumentedGrokExtensionCategory("terminal")).toBe(true);
    expect(isDocumentedGrokExtensionCategory("danger")).toBe(false);
  });
});
