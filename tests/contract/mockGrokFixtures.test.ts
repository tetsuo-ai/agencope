import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrateAgentScopeEvent, type AgentScopeEvent } from "../../src/lib/events";
import { deterministicReplayFixture } from "../../src/lib/observability";

const REQUIRED_NORMALIZED_EVENT_TYPES = [
  "session_ready",
  "user_prompt",
  "agent_message_chunk",
  "agent_thought_chunk",
  "tool_call",
  "hook_failure",
  "memory_runtime",
  "plan_updated",
  "permission_requested",
  "unsupported_request",
  "extension_audit",
  "permission_audit",
  "runtime_activity",
  "session_notification",
  "prompt_result",
  "safety_audit",
  "process_lifecycle",
  "raw_acp_event",
  "error"
] as const satisfies readonly AgentScopeEvent["type"][];

type MissingEventTypes = Exclude<AgentScopeEvent["type"], typeof REQUIRED_NORMALIZED_EVENT_TYPES[number]>;
type UnexpectedEventTypes = Exclude<typeof REQUIRED_NORMALIZED_EVENT_TYPES[number], AgentScopeEvent["type"]>;
const exhaustiveEventTypeCheck: Record<MissingEventTypes | UnexpectedEventTypes, never> = {};

const MOCK_GROK_ERROR_MODES = [
  "exit",
  "hang-initialize",
  "initialize-error",
  "initialize-auth-error",
  "invalid-json",
  "session-new-error",
  "session-load-error",
  "prompt-error",
  "hang-prompt"
] as const;

const MOCK_GROK_BEHAVIOR_MODES = [
  "all-events",
  "known-permission-request",
  "permission-request",
  "session-update-variants",
  "unknown-response"
] as const;

const EXPLICIT_MOCK_GROK_MODES = [
  ...MOCK_GROK_ERROR_MODES,
  ...MOCK_GROK_BEHAVIOR_MODES
] as const;

describe("mock Grok deterministic fixtures", () => {
  it("keeps deterministic replay fixtures exhaustive for normalized event types", () => {
    expect(exhaustiveEventTypeCheck).toEqual({});
    const fixture = deterministicReplayFixture();
    const fixtureTypes = fixture.map((event) => event.type);

    expect(fixtureTypes).toEqual(REQUIRED_NORMALIZED_EVENT_TYPES);
    expect(fixture.map((event) => migrateAgentScopeEvent(event)?.type)).toEqual(REQUIRED_NORMALIZED_EVENT_TYPES);
  });

  it("keeps every mock Grok mode explicit and covered by tests", () => {
    const source = readFileSync("tests/fixtures/mock-grok-agent.mjs", "utf8");
    const testSources = [
      "tests/server/runtime.test.ts",
      "tests/integration/backend.test.ts"
    ].map((path) => readFileSync(path, "utf8")).join("\n");
    const actualModes = [...source.matchAll(/mode === "([^"]+)"/g)].map((match) => match[1]).sort();

    expect(actualModes).toEqual([...EXPLICIT_MOCK_GROK_MODES].sort());
    for (const mode of EXPLICIT_MOCK_GROK_MODES) {
      expect(testSources).toContain(`"${mode}"`);
    }
  });

  it("keeps mock Grok error path fixtures mapped to expected visible failures", () => {
    const runtimeTestSource = readFileSync("tests/server/runtime.test.ts", "utf8");
    const integrationTestSource = readFileSync("tests/integration/backend.test.ts", "utf8");
    const coveredFailureText = `${runtimeTestSource}\n${integrationTestSource}`;

    expect(coveredFailureText).toContain("Grok ACP process exited");
    expect(coveredFailureText).toContain("JSON-RPC request timed out: initialize");
    expect(coveredFailureText).toContain("initialize failed");
    expect(coveredFailureText).toContain("Grok authentication failed");
    expect(coveredFailureText).toContain("Malformed JSON-RPC line");
    expect(coveredFailureText).toContain("session new failed");
    expect(coveredFailureText).toContain("session load failed");
    expect(coveredFailureText).toContain("prompt failed");
    expect(coveredFailureText).toContain("PROMPT_CANCELLED");
  });
});
