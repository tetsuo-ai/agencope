import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REAL_GROK_SMOKE_CHECKS } from "../../scripts/real-grok-smoke-contract";

describe("real Grok smoke contract", () => {
  it("keeps the real Grok smoke script mapped to every required live check", () => {
    const source = readFileSync("scripts/test-real-grok.ts", "utf8");

    expect(REAL_GROK_SMOKE_CHECKS).toEqual([
      "setup",
      "prompt",
      "permissionRequestHandling",
      "sessionLoad",
      "reconnect",
      "mcpStatus",
      "memoryDisabledEnabledState",
      "unsupportedRequestFailClosed"
    ]);
    for (const check of REAL_GROK_SMOKE_CHECKS) {
      expect(source).toContain(`mark("${check}")`);
    }
  });
});
