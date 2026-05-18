import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeUpdate } from "../../server/acp/normalizeUpdate";
import { loadConfig, parseMcpServers, sanitizeForDisplay } from "../../server/config";
import { inspectConfigOverview } from "../../server/configOverview";
import { inspectMemory } from "../../server/memory";
import { AgentScopeRuntime } from "../../server/runtime";
import {
  createMarkdownTranscript,
  createReplayBundle,
  createStaticReplayHtml,
  deterministicReplayFixture
} from "../../src/lib/observability";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION, type AgentScopeEvent, type AgentScopeState } from "../../src/lib/events";
import {
  parseHeadlessJsonOutput,
  parseStreamingHeadlessOutput,
  summarizeHeadlessExit
} from "../../src/lib/headlessLab";

const SECRET_MARKERS = [
  "sk-contract-secret",
  "xai-contract-secret",
  "Bearer contract-secret",
  "token=contract-secret",
  "password=contract-secret",
  "authorization=contract-secret"
];

describe("redaction surface contract", () => {
  it("redacts normalized events, raw payloads, tool args/results, and command output", () => {
    const [message] = normalizeUpdate({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId: "s1",
        update: {
          type: "agent_message_chunk",
          content: { text: "Bearer contract-secret" },
          api_key: "sk-contract-secret"
        }
      }
    }, { debugRaw: true, workspace: "/repo" });
    const [thought] = normalizeUpdate({
      jsonrpc: "2.0",
      method: "session/update",
      params: { update: { type: "agent_thought_chunk", text: "token=contract-secret" } }
    }, { debugRaw: false, workspace: "/repo" });
    const [plan] = normalizeUpdate({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        update: {
          type: "plan",
          entries: [
            "password=contract-secret",
            { id: "p2", text: "safe", status: "authorization=contract-secret" }
          ]
        }
      }
    }, { debugRaw: false, workspace: "/repo" });
    const [tool] = normalizeUpdate({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        update: {
          type: "tool_call",
          name: "x.ai/terminal/run",
          status: "done",
          arguments: { api_key: "sk-contract-secret" },
          output: {
            stdout: "\u001b[31mBearer contract-secret\u001b[0m",
            stderr: "token=contract-secret"
          },
          raw: { token: "xai-contract-secret" }
        }
      }
    }, { debugRaw: true, workspace: "/repo" });

    expectNoSecrets([message, thought, plan, tool]);
    expect(JSON.stringify([message, thought, plan, tool])).toContain("[redacted]");
  });

  it("redacts MCP config, auth state, memory previews, logs, and runtime errors", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-redaction-"));
    const home = join(root, "home");
    const workspace = join(root, "repo");
    mkdirSync(join(home, ".grok", "memory", "workspace-contract"), { recursive: true });
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok"), { recursive: true });
    writeFileSync(join(home, ".grok", "auth.json"), "xai-contract-secret");
    writeFileSync(join(home, ".grok", "config.toml"), "api_key = \"sk-contract-secret\"\n[memory]\nenabled = true\n");
    writeFileSync(join(home, ".grok", "memory", "MEMORY.md"), "Bearer contract-secret");
    writeFileSync(join(home, ".grok", "memory", "workspace-contract", "MEMORY.md"), "token=contract-secret");

    try {
      const mcp = parseMcpServers(JSON.stringify([
        {
          name: "remote",
          url: "https://user:contract-secret@example.test/mcp",
          env: { API_KEY: "sk-contract-secret" },
          headers: { Authorization: "Bearer contract-secret" }
        }
      ]));
      const config = loadConfig({
        HOME: home,
        AGENTSCOPE_WORKSPACE: workspace,
        AGENTSCOPE_GROK_ARGS: "agent stdio --api-key sk-contract-secret",
        XAI_API_KEY: "xai-contract-secret"
      }, workspace);
      const configOverview = inspectConfigOverview(config, {
        HOME: home,
        XAI_API_KEY: "xai-contract-secret"
      });
      const memory = inspectMemory(config, { HOME: home });
      const runtime = new AgentScopeRuntime(config);
      const runtimeEvents: AgentScopeEvent[] = [];
      runtime.onEvent((event) => runtimeEvents.push(event));
      runtime.reportClientError("Runtime failed with token=contract-secret");
      const logDisplay = sanitizeForDisplay("Grok stderr password=contract-secret");

      expectNoSecrets({ mcp, configOverview, memory, runtimeEvents, runtimeState: runtime.state(), logDisplay });
      expect(JSON.stringify({ mcp, configOverview, memory, runtimeEvents, logDisplay })).toContain("[redacted]");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("redacts exports, headless command output, fixtures, and screenshots", () => {
    const events: AgentScopeEvent[] = [
      ...deterministicReplayFixture(),
      {
        id: "message-secret",
        type: "agent_message_chunk",
        timestamp: "2026-01-01T00:00:00.000Z",
        text: "Bearer contract-secret",
        raw: { api_key: "sk-contract-secret" }
      },
      {
        id: "error-secret",
        type: "error",
        timestamp: "2026-01-01T00:00:00.000Z",
        message: "token=contract-secret",
        recoverable: true
      }
    ];
    const bundle = createReplayBundle(events, state(), true, "2026-01-01T00:00:00.000Z");
    const markdown = createMarkdownTranscript(events, state());
    const staticReplay = createStaticReplayHtml(bundle);
    const jsonOutput = parseHeadlessJsonOutput(JSON.stringify({
      text: "Bearer contract-secret",
      sessionId: "token=contract-secret",
      requestId: "safe"
    }));
    const streaming = parseStreamingHeadlessOutput([
      JSON.stringify({ type: "text", data: "sk-contract-secret" }),
      "{ bad token=contract-secret"
    ].join("\n"));
    const exit = summarizeHeadlessExit(2, "password=contract-secret", "authorization=contract-secret", "plain");
    const fixtureSource = readFileSync("tests/fixtures/mock-grok-agent.mjs", "utf8");
    const screenshotAssets = [
      "tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-desktop-visual-desktop-linux.png",
      "tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-tablet-visual-tablet-linux.png",
      "tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-mobile-visual-mobile-linux.png",
      "tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-desktop-visual-desktop-linux.png",
      "tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-tablet-visual-tablet-linux.png",
      "tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-mobile-visual-mobile-linux.png"
    ].map((path) => readFileSync(path).toString("latin1"));

    expectNoSecrets({
      bundle,
      markdown,
      staticReplay,
      jsonOutput,
      streaming,
      exit,
      fixture: deterministicReplayFixture(),
      fixtureSource,
      screenshotAssets
    });
    expect(JSON.stringify({ bundle, markdown, staticReplay, jsonOutput, streaming, exit })).toContain("[redacted]");
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  for (const marker of SECRET_MARKERS) {
    expect(serialized).not.toContain(marker);
  }
}

function state(): AgentScopeState {
  return {
    connection: "connected",
    promptStatus: "idle",
    session: { sessionId: "fixture", workspace: "/repo" },
    release: {
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: "0.0.0",
      buildMode: "test",
      debugRaw: false,
      acpProtocolVersion: null,
      grokVersion: null
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: []
  };
}
