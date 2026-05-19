import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface EvidenceFile {
  path: string;
  snippets: string[];
}

const lifecycleEvidence: Array<{ capability: string; files: EvidenceFile[] }> = [
  {
    capability: "create sessions",
    files: [
      { path: "server/runtime.ts", snippets: ["async resetSession", "acp.newSession"] },
      { path: "server/routes/websocket.ts", snippets: ["resetSession", "runtime.resetSession"] },
      { path: "tests/integration/backend.test.ts", snippets: ["resetSession", "mock-session-001"] }
    ]
  },
  {
    capability: "load sessions",
    files: [
      { path: "server/runtime.ts", snippets: ["async loadSession", "acp.loadSession"] },
      { path: "server/routes/health.ts", snippets: ["/api/session/load", "validateLoadSessionRequest"] },
      { path: "tests/frontend/app.test.tsx", snippets: ["load existing session id", "session-from-slash"] },
      { path: "scripts/test-real-grok.ts", snippets: ["verifySessionLoad", "/api/session/load"] }
    ]
  },
  {
    capability: "inspect sessions",
    files: [
      { path: "server/grokSessions.ts", snippets: ["inspectGrokSessions", "summary.json", "signals.json"] },
      { path: "src/components/GrokSessionBrowser.tsx", snippets: ["Grok session summaries", "Filter Grok sessions"] },
      { path: "tests/server/grokSessions.test.ts", snippets: ["reads bounded summary metadata", "without transcript secrets"] }
    ]
  },
  {
    capability: "replay sessions",
    files: [
      { path: "server/grokSessions.ts", snippets: ["inspectGrokSessionReplay", "updates.jsonl", "chat_history.jsonl"] },
      { path: "src/lib/grokSessions.ts", snippets: ["fetchGrokSessionReplaySnapshot", "/api/grok-sessions/replay"] },
      { path: "tests/server/grokSessions.test.ts", snippets: ["replays updates, chat history, plan state, and rewind metadata"] },
      { path: "tests/frontend/app.test.tsx", snippets: ["Replay from Grok session"] }
    ]
  },
  {
    capability: "export sessions",
    files: [
      { path: "src/components/ExportDialog.tsx", snippets: ["copyReplayBundle", "copyStaticReplay", "createMarkdownTranscriptExport"] },
      { path: "src/lib/observability.ts", snippets: ["createReplayBundle", "createStaticReplayHtml", "validateReplayBundle"] },
      { path: "tests/frontend/components.test.tsx", snippets: ["copy replay json", "copy static replay"] },
      { path: "tests/frontend/observability.test.ts", snippets: ["validates replay bundles, static replay html"] }
    ]
  },
  {
    capability: "recover after reconnect",
    files: [
      { path: "server/runtime.ts", snippets: ["clientConnected", "reconnectAttempts", "emitRuntimeLifecycle(\"reconnect\""] },
      { path: "src/App.tsx", snippets: ["lastSessionId", "loadSession", "reconnect"] },
      { path: "tests/integration/backend.test.ts", snippets: ["restores in-flight prompt state across reconnect"] },
      { path: "tests/frontend/app.test.tsx", snippets: ["restores the last browser session when reconnecting without an active server session"] },
      { path: "scripts/real-grok-smoke-contract.ts", snippets: ["sessionLoad", "reconnect"] }
    ]
  }
];

describe("session lifecycle completion contract", () => {
  it("maps the Definition of Done session row to implementation and test evidence", () => {
    for (const capability of lifecycleEvidence) {
      for (const file of capability.files) {
        const contents = readFileSync(file.path, "utf8");
        const searchableContents = contents.toLowerCase();
        const missing = file.snippets.filter((snippet) => !searchableContents.includes(snippet.toLowerCase()));
        expect(missing, `${capability.capability}: ${file.path}`).toEqual([]);
      }
    }
  });

  it("keeps session lifecycle coverage documented in completion matrices and docs", () => {
    const todoMatrix = readFileSync("docs/todo-contract-matrix.json", "utf8");
    const e2eMatrix = readFileSync("docs/e2e-coverage-matrix.json", "utf8");
    const readme = readFileSync("README.md", "utf8");
    const safety = readFileSync("docs/safety.md", "utf8");

    expect(todoMatrix).toContain("Create, load, refresh, filter, replay, export, corrupt, recover");
    expect(e2eMatrix).toContain("session create/load/replay/export/recovery flows");
    expect(readme).toContain("Local state and sessions:");
    expect(readme).toContain("transcripts, and replay bundles");
    expect(safety).toContain("The Grok sessions view is metadata-only.");
    expect(safety).toContain("Session replay is explicit and separate from summary discovery.");
  });
});
