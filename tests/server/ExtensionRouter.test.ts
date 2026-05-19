import { describe, expect, it } from "vitest";
import {
  GROK_EXTENSION_CATEGORIES,
  documentedGrokExtensionRoutes,
  discoverGrokExtensionCapabilities,
  isDocumentedGrokExtensionCategory,
  routeGrokExtensionMethod
} from "../../server/acp/ExtensionRouter";
import { readFileSync } from "node:fs";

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
        supported: false,
        knownMethod: true,
        requestSchema: expect.stringContaining("ExtensionRequest"),
        responseSchema: expect.stringContaining("ExtensionResponse"),
        errorSchema: "GrokExtensionError"
      });
    }
  });

  it("keeps unknown methods typed but unsupported", () => {
    expect(routeGrokExtensionMethod("x.ai/future/do")).toMatchObject({
      namespace: "x.ai",
      category: "unknown",
      risk: "unknown",
      supported: false,
      knownMethod: false,
      allowedMethods: []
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

  it("discovers extension capability support from initialize metadata", () => {
    const capabilities = discoverGrokExtensionCapabilities({
      extensions: {
        filesystem: true,
        terminal: { supported: true },
        telemetry: { enabled: true }
      },
      xai: {
        git: true
      }
    });

    expect(capabilities).toEqual(expect.arrayContaining([
      expect.objectContaining({
        category: "filesystem",
        capabilityKey: "filesystem",
        supported: true,
        methods: expect.arrayContaining(["x.ai/fs/read_file"]),
        requestSchema: "FilesystemExtensionRequest",
        responseSchema: "FilesystemExtensionResponse",
        errorSchema: "GrokExtensionError"
      }),
      expect.objectContaining({ category: "git", supported: true }),
      expect.objectContaining({ category: "terminal", supported: true }),
      expect.objectContaining({ category: "telemetry", supported: true }),
      expect.objectContaining({ category: "auth", supported: false })
    ]));
  });

  it("keeps every documented Grok extension method fail-closed and documented", () => {
    const routes = documentedGrokExtensionRoutes();
    const docs = readFileSync("docs/acp-event-map.md", "utf8");

    expect(new Set(routes.map((route) => route.category))).toEqual(
      new Set(GROK_EXTENSION_CATEGORIES.filter((category) => category !== "unknown"))
    );
    for (const route of routes) {
      expect(route).toMatchObject({
        namespace: "x.ai",
        supported: false,
        knownMethod: true,
        requestSchema: expect.stringContaining("ExtensionRequest"),
        responseSchema: expect.stringContaining("ExtensionResponse"),
        errorSchema: "GrokExtensionError"
      });
      expect(route.allowedMethods).toContain(route.method);
      expect(docs).toContain(route.method);
    }
    expect(docs.toLowerCase()).toContain("fail-closed");
  });
});
