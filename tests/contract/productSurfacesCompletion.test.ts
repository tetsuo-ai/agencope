import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface SurfaceEvidence {
  surface: string;
  implementation: EvidenceFile[];
  tests: EvidenceFile[];
  docs: EvidenceFile[];
}

interface EvidenceFile {
  path: string;
  snippets: string[];
}

const productSurfaces: SurfaceEvidence[] = [
  {
    surface: "permissions",
    implementation: [
      { path: "src/components/PermissionPanel.tsx", snippets: ["Permissions", "Approve", "Deny"] },
      { path: "src/lib/permissionModel.ts", snippets: ["classifyPermissionOperation", "oneTimePermissionScopeSupport"] }
    ],
    tests: [
      { path: "tests/frontend/permissionModel.test.ts", snippets: ["classifies permission operations"] },
      { path: "tests/frontend/components.test.tsx", snippets: ["handles pending permission decisions"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Permissions", "Never auto-approve permission requests."] }]
  },
  {
    surface: "sandbox",
    implementation: [
      { path: "src/components/SandboxPanel.tsx", snippets: ["Sandbox", "sandbox-events.jsonl"] },
      { path: "server/setupDoctor.ts", snippets: ["sandbox-availability", "sandbox"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["Sandbox metadata has not loaded yet"] },
      { path: "tests/server/setupDoctor.test.ts", snippets: ["sandbox"] }
    ],
    docs: [{ path: "README.md", snippets: ["SandboxPanel.tsx", "configured sandbox profile"] }]
  },
  {
    surface: "yolo",
    implementation: [
      { path: "src/components/HeadlessLab.tsx", snippets: ["yolo", "Yolo"] },
      { path: "server/headlessRun.ts", snippets: ["options.yolo", "Only read-risk headless commands can run from the browser."] }
    ],
    tests: [
      { path: "tests/server/headlessRun.test.ts", snippets: ["yolo"] },
      { path: "tests/smoke/app.spec.ts", snippets: ["/yolo is not supported by AgentScope."] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["--yolo", "high risk"] }]
  },
  {
    surface: "raw debug",
    implementation: [
      { path: "src/components/EventInspector.tsx", snippets: ["Raw ACP fields are hidden", "AGENTSCOPE_DEBUG_RAW=1"] },
      { path: "src/components/EventLog.tsx", snippets: ["debugRaw", "ExportDialog", "raw allowed"] },
      { path: "server/config.ts", snippets: ["AGENTSCOPE_DEBUG_RAW", "debugRaw"] }
    ],
    tests: [
      { path: "tests/smoke-raw/raw-debug.spec.ts", snippets: ["raw ACP payload"] },
      { path: "tests/frontend/components.test.tsx", snippets: ["copy redacted raw payload"] }
    ],
    docs: [{ path: "docs/acp-event-map.md", snippets: ["raw-debug details only when debug raw mode is enabled"] }]
  },
  {
    surface: "MCP",
    implementation: [
      { path: "src/components/McpExplorer.tsx", snippets: ["MCP", "Live MCP actions are fail-closed"] },
      { path: "src/lib/mcp.ts", snippets: ["validateMcpApiResponse", "AGENTSCOPE_MCP_API_SCHEMA_VERSION"] },
      { path: "server/config.ts", snippets: ["discoverMcpServers", "AGENTSCOPE_MCP_SERVERS_JSON"] }
    ],
    tests: [
      { path: "tests/frontend/mcp.test.ts", snippets: ["MCP browser API"] },
      { path: "tests/server/config.test.ts", snippets: ["MCP"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## MCP", "Live MCP enable"] }]
  },
  {
    surface: "hooks",
    implementation: [
      { path: "src/components/HookPluginInspector.tsx", snippets: ["Hooks", "fail-closed"] },
      { path: "server/hooksPlugins.ts", snippets: ["inspectHooksPlugins", "hooks"] },
      { path: "src/lib/hooksPlugins.ts", snippets: ["validateHookPluginApiResponse"] }
    ],
    tests: [
      { path: "tests/server/hooksPlugins.test.ts", snippets: ["hook and plugin metadata"] },
      { path: "tests/frontend/hooksPlugins.test.ts", snippets: ["hooks/plugins"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Hooks And Plugins", "Hooks and plugins can execute"] }]
  },
  {
    surface: "plugins",
    implementation: [
      { path: "src/components/HookPluginInspector.tsx", snippets: ["Plugins", "marketplace", "fail-closed"] },
      { path: "server/hooksPlugins.ts", snippets: ["inspectHooksPlugins", "plugins"] },
      { path: "src/lib/hooksPlugins.ts", snippets: ["validateHookPluginApiResponse"] }
    ],
    tests: [
      { path: "tests/server/hooksPlugins.test.ts", snippets: ["installed plugins"] },
      { path: "tests/frontend/hooksPlugins.test.ts", snippets: ["plugins"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Hooks And Plugins", "does not run plugin code"] }]
  },
  {
    surface: "memory",
    implementation: [
      { path: "src/components/MemoryBrowser.tsx", snippets: ["Memory", "Open redacted"] },
      { path: "server/memory.ts", snippets: ["inspectMemory", "previewMemoryContent"] },
      { path: "src/lib/memory.ts", snippets: ["validateMemoryApiResponse"] }
    ],
    tests: [
      { path: "tests/server/memory.test.ts", snippets: ["inspectMemory"] },
      { path: "tests/frontend/memory.test.ts", snippets: ["memory"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Memory", "metadata only by default"] }]
  },
  {
    surface: "subagents",
    implementation: [
      { path: "src/components/SubagentsPanel.tsx", snippets: ["Subagents", "spawn-subagent", "create-worktree"] },
      { path: "server/skillsAgents.ts", snippets: ["inspectSkillsAgents", "subagents"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["load child session", "spawn", "create-worktree"] },
      { path: "tests/server/skillsAgents.test.ts", snippets: ["subagent"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Skills And Subagents", "does not invoke skills or spawn subagents"] }]
  },
  {
    surface: "background tasks",
    implementation: [
      { path: "src/components/BackgroundTasksPanel.tsx", snippets: ["Terminal, background, and scheduler task activity", "scheduler", "kill-task"] },
      { path: "src/lib/backgroundTasks.ts", snippets: ["summarizeBackgroundTasks", "BackgroundTaskSummary"] }
    ],
    tests: [
      { path: "tests/frontend/backgroundTasks.test.ts", snippets: ["background"] },
      { path: "tests/frontend/components.test.tsx", snippets: ["Background task"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["Background Tasks", "Kill task"] }]
  },
  {
    surface: "terminal diagnostics",
    implementation: [
      { path: "src/components/TerminalDiagnosticsPanel.tsx", snippets: ["Terminal diagnostics", "Terminal support summary"] },
      { path: "server/configOverview.ts", snippets: ["TerminalSupportMetadata", "terminalSupport"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["Terminal diagnostics"] },
      { path: "tests/server/configOverview.test.ts", snippets: ["terminal"] }
    ],
    docs: [{ path: "README.md", snippets: ["Terminal diagnostics are visible as a dedicated panel"] }]
  },
  {
    surface: "config",
    implementation: [
      { path: "src/components/ConfigPanel.tsx", snippets: ["Config", "Search config metadata"] },
      { path: "server/configOverview.ts", snippets: ["inspectConfigOverview", "effectiveSettings"] },
      { path: "src/lib/configOverview.ts", snippets: ["validateConfigOverviewApiResponse"] }
    ],
    tests: [
      { path: "tests/frontend/configOverview.test.ts", snippets: ["Config overview"] },
      { path: "tests/server/configOverview.test.ts", snippets: ["configuration, auth, models, rules, and themes inspection"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["## Config, Auth, Rules, And Themes", "read-only overview"] }]
  },
  {
    surface: "auth",
    implementation: [
      { path: "src/components/ConfigPanel.tsx", snippets: ["Auth freshness", "Auth methods"] },
      { path: "server/configOverview.ts", snippets: ["auth", "tokenContentsRead"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["auth metadata present"] },
      { path: "tests/server/configOverview.test.ts", snippets: ["auth"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["auth method/freshness metadata", "Credential files"] }]
  },
  {
    surface: "rules",
    implementation: [
      { path: "src/components/RulesInspector.tsx", snippets: ["Rules inspector", "Project rule metadata"] },
      { path: "server/configOverview.ts", snippets: ["ProjectRuleMetadata", "projectRules"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["Rules inspector"] },
      { path: "tests/server/configOverview.test.ts", snippets: ["rules"] }
    ],
    docs: [{ path: "README.md", snippets: ["Project rule metadata is split into `RulesInspector.tsx`"] }]
  },
  {
    surface: "themes",
    implementation: [
      { path: "src/components/ThemeSettings.tsx", snippets: ["Theme settings", "Switch theme"] },
      { path: "src/components/ConfigPanel.tsx", snippets: ["Theme settings", "switch-theme"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["Theme settings"] },
      { path: "tests/frontend/app.test.tsx", snippets: ["theme"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["theme metadata", "switch controls"] }]
  },
  {
    surface: "DAD",
    implementation: [
      { path: "src/components/DadPanel.tsx", snippets: ["DAD", "Safety Boundaries", "Validation"] },
      { path: "src/lib/featureFixtures.ts", snippets: ["dadUnavailable", "DAD plugin not detected"] }
    ],
    tests: [
      { path: "tests/frontend/components.test.tsx", snippets: ["DAD"] },
      { path: "tests/server/hooksPlugins.test.ts", snippets: ["DAD"] }
    ],
    docs: [{ path: "README.md", snippets: ["optional DAD panel", "fail-closed"] }]
  }
];

describe("product surface completion contract", () => {
  it("maps every named Definition of Done product surface to code, tests, and docs", () => {
    expect(productSurfaces.map((surface) => surface.surface)).toEqual([
      "permissions",
      "sandbox",
      "yolo",
      "raw debug",
      "MCP",
      "hooks",
      "plugins",
      "memory",
      "subagents",
      "background tasks",
      "terminal diagnostics",
      "config",
      "auth",
      "rules",
      "themes",
      "DAD"
    ]);

    for (const surface of productSurfaces) {
      assertEvidence(surface.surface, "implementation", surface.implementation);
      assertEvidence(surface.surface, "tests", surface.tests);
      assertEvidence(surface.surface, "docs", surface.docs);
    }
  });

  it("keeps product-surface coverage represented in completion matrices", () => {
    const todoMatrix = readFileSync("docs/todo-contract-matrix.json", "utf8").toLowerCase();
    const e2eMatrix = readFileSync("docs/e2e-coverage-matrix.json", "utf8").toLowerCase();
    for (const surface of productSurfaces) {
      expect(todoMatrix, `TODO matrix should mention ${surface.surface}`).toContain(surface.surface.toLowerCase());
      expect(e2eMatrix, `E2E matrix should mention ${surface.surface}`).toContain(surface.surface.toLowerCase());
    }
  });
});

function assertEvidence(surface: string, kind: string, files: EvidenceFile[]): void {
  for (const file of files) {
    const contents = readFileSync(file.path, "utf8").toLowerCase().replace(/\s+/g, " ");
    const missing = file.snippets.filter((snippet) =>
      !contents.includes(snippet.toLowerCase().replace(/\s+/g, " "))
    );
    expect(missing, `${surface} ${kind}: ${file.path}`).toEqual([]);
  }
}
