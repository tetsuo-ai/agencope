import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { isMainModule, readJsonFile } from "./contract-utils";
import { requiredGrokSources } from "./check-grok-doc-coverage";

interface HeadingSnapshot {
  id: string;
  level: number;
  text: string;
  line: number;
}

interface SourceSnapshot {
  source: string;
  localPath: string;
  available: boolean;
  lineCount: number;
  sha256: string | null;
  headings: HeadingSnapshot[];
}

export interface GrokDocsInventory {
  version: number;
  generatedFrom: string;
  generatedAt: string;
  sources: SourceSnapshot[];
}

export interface CoverageArtifactCheckResult {
  staleArtifacts: string[];
  skippedSources: string[];
}

interface SurfaceMapping {
  name: string;
  uiSurface: string;
  serverSurface: string;
  tests: string[];
  docs: string[];
}

const SURFACES: Record<string, SurfaceMapping> = {
  setup: {
    name: "setup and release",
    uiSurface: "SetupDoctor, SessionHeader, release checklist docs, and README validation flow show local setup, install, version, and compatibility state.",
    serverSurface: "scripts/doctor.ts, server/setupDoctor.ts, server/release.ts, and /health expose local prerequisite, version, and compatibility diagnostics.",
    tests: ["tests/server/setupDoctor.test.ts", "tests/server/release.test.ts", "tests/foundation.test.ts"],
    docs: ["README.md", "docs/release.md", "docs/grok-doc-coverage.md"]
  },
  acpRuntime: {
    name: "ACP runtime",
    uiSurface: "RunTimeline, MessageStream, ThoughtPanel, ToolCallTimeline, EventLog, StatusBar, and ConnectionRecoveryPanel render normalized ACP activity and runtime state.",
    serverSurface: "server/acp/AcpClient.ts, server/acp/JsonRpcStream.ts, server/runtime.ts, server/routes/websocket.ts, and server/acp/normalizeUpdate.ts own ACP lifecycle and event routing.",
    tests: ["tests/server/AcpClient.test.ts", "tests/server/JsonRpcStream.test.ts", "tests/server/runtime.test.ts", "tests/server/normalizeUpdate.test.ts", "tests/integration/backend.test.ts"],
    docs: ["docs/architecture.md", "docs/acp-event-map.md", "docs/grok-doc-coverage.md"]
  },
  promptCommands: {
    name: "prompt and command controls",
    uiSurface: "PromptDock, PromptComposer, CommandPalette, and RunTimeline expose prompt entry, keyboard shortcuts, slash commands, cancel, and copy paths.",
    serverSurface: "server/runtime.ts, server/acp/AcpClient.ts, and server/routes/websocket.ts validate prompt submission, local slash routing, cancellation, and unsupported command failures.",
    tests: ["tests/frontend/slashCommands.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx", "tests/smoke/app.spec.ts"],
    docs: ["README.md", "examples/prompts/repo-architecture.md", "docs/grok-doc-coverage.md"]
  },
  config: {
    name: "configuration and auth",
    uiSurface: "ConfigPanel, RulesInspector, ThemeSettings, SessionHeader, and SetupDoctor show config sources, auth freshness, model catalog, rules, and theme state.",
    serverSurface: "server/config.ts, server/configOverview.ts, server/setupDoctor.ts, and /api/config-overview expose redacted config, auth, model, rule, and theme metadata.",
    tests: ["tests/server/config.test.ts", "tests/server/configOverview.test.ts", "tests/frontend/configOverview.test.ts", "tests/frontend/components.test.tsx"],
    docs: ["README.md", ".env.example", "docs/architecture.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  mcp: {
    name: "MCP explorer",
    uiSurface: "McpExplorer renders redacted MCP sources, transports, OAuth labels, tools, resources, prompts, capabilities, and fail-closed action controls.",
    serverSurface: "server/config.ts, server/routes/health.ts, and server/acp/AcpTypes.ts expose read-only MCP metadata and reject unsafe live-action requests.",
    tests: ["tests/server/config.test.ts", "tests/server/routes.test.ts", "tests/frontend/mcp.test.ts", "tests/frontend/components.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  skillsAgents: {
    name: "skills and agents",
    uiSurface: "SubagentsPanel renders skill sources, priority, conflicts, personas, agents, child sessions, lineage, and fail-closed spawn/worktree controls.",
    serverSurface: "server/skillsAgents.ts and /api/skills-agents collect bounded redacted skill, agent, persona, and task-lineage metadata.",
    tests: ["tests/server/skillsAgents.test.ts", "tests/frontend/skillsAgents.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  hooksPlugins: {
    name: "hooks and plugins",
    uiSurface: "HookPluginInspector renders hook/plugin trust, source, transport, marketplace, failure, runtime annotation, and fail-closed mutation states.",
    serverSurface: "server/hooksPlugins.ts and /api/hooks-plugins collect bounded redacted hook, plugin, marketplace, and runtime metadata.",
    tests: ["tests/server/hooksPlugins.test.ts", "tests/frontend/hooksPlugins.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  dad: {
    name: "DAD integration",
    uiSurface: "DadPanel renders DAD availability, install status, doctor checks, commands, modes, runtime evidence, traces, and fail-closed controls.",
    serverSurface: "server/hooksPlugins.ts and /api/hooks-plugins expose DAD metadata through the same bounded hooks/plugins inspection path.",
    tests: ["tests/server/hooksPlugins.test.ts", "tests/frontend/hooksPlugins.test.ts", "tests/frontend/components.test.tsx"],
    docs: ["README.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  memory: {
    name: "memory browser",
    uiSurface: "MemoryBrowser renders enablement, source metadata, bounded previews, stale-index state, retention, search, export, and fail-closed edit/delete controls.",
    serverSurface: "server/memory.ts and /api/memory expose redacted metadata, bounded previews, search summaries, retention state, and safe action rejection.",
    tests: ["tests/server/memory.test.ts", "tests/frontend/memory.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  headless: {
    name: "Headless Lab",
    uiSurface: "HeadlessLab renders structured grok -p command options, safety preview, copy/dry-run/run-safe modes, parsed output, and fail-closed unsafe execution states.",
    serverSurface: "server/headlessRun.ts and /api/headless/run validate structured read-only run-safe requests, workspace boundaries, timeouts, and bounded output.",
    tests: ["tests/server/headlessRun.test.ts", "tests/server/routes.test.ts", "tests/frontend/headlessLab.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/extending.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  sessions: {
    name: "sessions and replay",
    uiSurface: "SessionsPanel, SessionBrowser, SessionControls, LocalStateManager, ExportDialog, and RunTimeline expose session load, replay, export, import, and deletion states.",
    serverSurface: "server/runtime.ts, server/localState.ts, and server/routes/health.ts own ACP session creation/load, versioned local state, replay metadata, and safe deletion.",
    tests: ["tests/server/runtime.test.ts", "tests/server/localState.test.ts", "tests/server/routes.test.ts", "tests/frontend/localState.test.ts", "tests/frontend/components.test.tsx"],
    docs: ["README.md", "docs/architecture.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  safety: {
    name: "permissions and safety",
    uiSurface: "PermissionCockpit, PermissionPanel, SafetyBanner, SandboxPanel, RiskLabel, and EventLog render permission, sandbox, risk, audit, raw-debug, and fail-closed states.",
    serverSurface: "server/config.ts, server/acp/AcpClient.ts, server/acp/normalizeUpdate.ts, server/routes/httpSchemas.ts, and server/routes/websocket.ts enforce local-only and fail-closed boundaries.",
    tests: ["tests/server/config.test.ts", "tests/server/AcpClient.test.ts", "tests/server/normalizeUpdate.test.ts", "tests/frontend/security.test.ts", "tests/frontend/components.test.tsx"],
    docs: ["README.md", "SECURITY.md", "docs/safety.md", "docs/threat-model.md", "docs/security-review.md", "docs/grok-doc-coverage.md"]
  },
  plan: {
    name: "plan rendering",
    uiSurface: "PlanPanel, RunTimeline, TimelineItem, InspectorRail, and EventLog render plan steps, status changes, ordering, selection, and unsupported plan updates.",
    serverSurface: "server/acp/normalizeUpdate.ts and server/runtime.ts normalize plan events with sequence, source, target-client, raw-debug, and error metadata.",
    tests: ["tests/server/normalizeUpdate.test.ts", "tests/server/runtime.test.ts", "tests/frontend/components.test.tsx", "tests/frontend/app.test.tsx"],
    docs: ["docs/acp-event-map.md", "docs/architecture.md", "docs/grok-doc-coverage.md"]
  },
  toolsTerminal: {
    name: "tools and terminal",
    uiSurface: "ToolCallTimeline, BackgroundTasksPanel, TerminalDiagnosticsPanel, DiffViewer, RunTimeline, and InspectorRail render tool, task, scheduler, terminal, output, and diff diagnostics.",
    serverSurface: "server/acp/normalizeUpdate.ts, server/runtime.ts, and server/routes/websocket.ts normalize bounded tool output, lifecycle, background task, terminal, and process events.",
    tests: ["tests/server/normalizeUpdate.test.ts", "tests/server/runtime.test.ts", "tests/frontend/toolPresentation.test.ts", "tests/frontend/backgroundTasks.test.ts", "tests/frontend/components.test.tsx", "tests/integration/backend.test.ts"],
    docs: ["docs/acp-event-map.md", "docs/architecture.md", "docs/safety.md", "docs/grok-doc-coverage.md"]
  },
  dashboard: {
    name: "dashboard cockpit",
    uiSurface: "AppShell, RunTimeline, TimelineItem, InspectorRail, EventInspector, EventLog, StatusBar, ErrorBoundary, and responsive CSS render the working cockpit.",
    serverSurface: "server/app.ts, server/routes/health.ts, server/routes/websocket.ts, server/runtime.ts, and server/acp/normalizeUpdate.ts provide local API and event data for the cockpit.",
    tests: ["tests/frontend/app.test.tsx", "tests/frontend/components.test.tsx", "tests/smoke/app.spec.ts", "tests/visual/app.visual.spec.ts"],
    docs: ["README.md", "docs/architecture.md", "docs/scope.md", "docs/grok-doc-coverage.md"]
  }
};

export function snapshotGrokDocCoverage(
  todoPath = "TODO.md"
): GrokDocsInventory {
  const sources = requiredGrokSources(todoPath);
  return {
    version: 1,
    generatedFrom: "local ~/.grok docs",
    generatedAt: new Date().toISOString(),
    sources: sources.map(snapshotSource)
  };
}

export function writeCoverageArtifacts(): void {
  const inventory = snapshotGrokDocCoverage();
  const artifacts = coverageArtifactsFromInventory(inventory);
  writeFileSync("docs/grok-docs-inventory.json", artifacts.inventory);
  writeFileSync("docs/grok-feature-matrix.json", artifacts.matrix);
  writeFileSync("docs/grok-doc-coverage.md", artifacts.coverageDoc);
}

export function checkCoverageArtifacts(): CoverageArtifactCheckResult {
  const committedInventory = readJsonFile<GrokDocsInventory>("docs/grok-docs-inventory.json");
  const inventory = snapshotGrokDocCoverage();
  const committedAvailability = new Map(
    committedInventory.sources.map((source) => [source.source, source.available])
  );
  const skippedSources = inventory.sources
    .filter((source) => !source.available && committedAvailability.get(source.source) === true)
    .map((source) => source.source);

  if (skippedSources.length > 0) {
    return { staleArtifacts: [], skippedSources };
  }

  inventory.generatedAt = committedInventory.generatedAt;
  const artifacts = coverageArtifactsFromInventory(inventory);
  const expected = new Map([
    ["docs/grok-docs-inventory.json", artifacts.inventory],
    ["docs/grok-feature-matrix.json", artifacts.matrix],
    ["docs/grok-doc-coverage.md", artifacts.coverageDoc]
  ]);
  const staleArtifacts = [...expected.entries()]
    .filter(([path, content]) => readFileSync(path, "utf8") !== content)
    .map(([path]) => path);

  return { staleArtifacts, skippedSources };
}

function snapshotSource(source: string): SourceSnapshot {
  const localPath = source.replace(/^~/, homedir());
  if (!existsSync(localPath)) {
    return {
      source,
      localPath,
      available: false,
      lineCount: 0,
      sha256: null,
      headings: [
        {
          id: headingId(source, "document unavailable", 0),
          level: 1,
          text: "document unavailable",
          line: 0
        }
      ]
    };
  }

  const content = readFileSync(localPath, "utf8");
  const lines = content.split(/\r?\n/);
  const headings = lines.flatMap((line, index) => {
    const match = /^(#{1,6})\s+(.+)$/.exec(line);
    if (!match) {
      return [];
    }
    const text = match[2].trim();
    return [{
      id: headingId(source, text, index + 1),
      level: match[1].length,
      text,
      line: index + 1
    }];
  });

  return {
    source,
    localPath,
    available: true,
    lineCount: lines.length,
    sha256: createHash("sha256").update(content).digest("hex"),
    headings: headings.length > 0
      ? headings
      : [{
          id: headingId(source, "document root", 1),
          level: 1,
          text: "document root",
          line: 1
        }]
  };
}

function featureMatrixFromInventory(inventory: GrokDocsInventory) {
  return {
    version: 1,
    inventory: "docs/grok-docs-inventory.json",
    rows: inventory.sources.flatMap((source) =>
      source.headings.map((heading) => {
        const surface = surfaceForHeading(source.source, heading.text);
        return {
          source: source.source,
          heading: heading.text,
          headingId: heading.id,
          requiredBehavior: `Represent Grok ${surface.name} guidance from "${heading.text}" with fail-closed behavior, validation, tests, and user documentation.`,
          uiSurface: surface.uiSurface,
          serverSurface: surface.serverSurface,
          tests: surface.tests,
          docs: surface.docs,
          status: "required",
          notes: source.available
            ? `Snapshot line ${heading.line}; source hash ${source.sha256}.`
            : "Local source unavailable at snapshot time; coverage row records fallback behavior."
        };
      })
    )
  };
}

function surfaceForHeading(source: string, heading: string): SurfaceMapping {
  const text = `${source} ${heading}`.toLowerCase();
  if (source.includes("installed-plugins/dad") || /\bdad\b/.test(text)) {
    return SURFACES.dad;
  }
  if (source.includes("bundled/agents") || /subagents?|personas?|skills?|agent files?|general-purpose|explore agent/.test(text)) {
    return SURFACES.skillsAgents;
  }
  if (/agent mode|acp|stdio|json-rpc|session\/update|initialize|protocol/.test(text)) {
    return SURFACES.acpRuntime;
  }
  if (/headless|automation|script|streaming-json|json output|print mode|max turns|ci|pre-commit/.test(text)) {
    return SURFACES.headless;
  }
  if (/mcp|model context protocol|oauth|transport|resources?|prompts?|tool schemas?/.test(text)) {
    return SURFACES.mcp;
  }
  if (/hooks?|plugins?|marketplace/.test(text)) {
    return SURFACES.hooksPlugins;
  }
  if (/memory|dream|flush|compaction|session log|stale index/.test(text)) {
    return SURFACES.memory;
  }
  if (/sessions?|resume|continue|conversation history|transcript|replay|export|import/.test(text)) {
    return SURFACES.sessions;
  }
  if (/sandbox|permission|yolo|allowlist|deny|approval|security|risk|safe mode|read-only/.test(text)) {
    return SURFACES.safety;
  }
  if (/plan mode|planning|plans?|todo list/.test(text)) {
    return SURFACES.plan;
  }
  if (/background|terminal|scheduler|task|shell|command output|diff|file edit/.test(text)) {
    return SURFACES.toolsTerminal;
  }
  if (/slash|keyboard|shortcut|command palette|prompt|composer|escape|copy/.test(text)) {
    return SURFACES.promptCommands;
  }
  if (/auth|login|api key|oidc|external auth|config|model|theme|grokday|groknight|tokyonight|rosepinemoon|rules?|notification|env|toml/.test(text)) {
    return SURFACES.config;
  }
  if (/install|getting started|quick start|upgrade|release|version|changelog|overview|troubleshooting|platform|node|npm/.test(text)) {
    return SURFACES.setup;
  }
  return SURFACES.dashboard;
}

function coverageArtifactsFromInventory(inventory: GrokDocsInventory) {
  const matrix = featureMatrixFromInventory(inventory);
  return {
    inventory: `${JSON.stringify(inventory, null, 2)}\n`,
    matrix: `${JSON.stringify(matrix, null, 2)}\n`,
    coverageDoc: coverageDocFromInventory(inventory, matrix)
  };
}

function coverageDocFromInventory(
  inventory: GrokDocsInventory,
  matrix: ReturnType<typeof featureMatrixFromInventory>
): string {
  const rowsByHeading = new Map(matrix.rows.map((row) => [row.headingId, row]));
  const lines = [
    "# Grok Doc Coverage",
    "",
    "This document tracks the local Grok sources that must map into AgentScope",
    "surfaces, tests, and docs. The source snapshot is",
    "`docs/grok-docs-inventory.json`. The executable matrix is",
    "`docs/grok-feature-matrix.json`; `npm run check:grok-docs` verifies that every",
    "source listed in `TODO.md` appears here and that every snapshot heading has a",
    "matrix row. `npm run check:grok-docs:snapshot` reruns the inventory in",
    "non-mutating mode in CI and fails when committed snapshot artifacts are stale.",
    "",
    "Local source availability may differ across machines. Missing local Grok docs",
    "must be reported as compatibility/setup state, not ignored.",
    "",
    "## Updating The Matrix",
    "",
    "When local Grok docs change, run:",
    "",
    "```bash",
    "npm run snapshot:grok-docs",
    "npm run check:grok-docs",
    "npm run check:grok-docs:snapshot",
    "```",
    "",
    "Review `docs/grok-docs-inventory.json` for source availability, line counts,",
    "and hashes. Review `docs/grok-feature-matrix.json` for each new heading's",
    "AgentScope behavior, UI surface, server surface, tests, docs, status, and",
    "notes before marking related TODO rows complete. The coverage checker rejects",
    "generic UI/server mappings, so new headings need concrete AgentScope surfaces",
    "rather than catch-all descriptions. Missing local docs must remain visible as",
    "source availability metadata instead of being removed from the matrix.",
    "",
    "## Source Availability",
    "",
    "| Source | Available | Lines | Hash | Coverage status |",
    "| --- | --- | ---: | --- | --- |"
  ];

  for (const source of inventory.sources) {
    lines.push([
      inlineCode(source.source),
      source.available ? "yes" : "no",
      String(source.lineCount),
      source.sha256 ? inlineCode(source.sha256) : "unavailable",
      "Required"
    ].join(" | ").replace(/^/, "| ").replace(/$/, " |"));
  }

  lines.push(
    "",
    "## Heading Coverage",
    "",
    "| Source | Heading ID | Line | Heading | Matrix status | Tests | Docs |",
    "| --- | --- | ---: | --- | --- | --- | --- |"
  );

  for (const source of inventory.sources) {
    for (const heading of source.headings) {
      const row = rowsByHeading.get(heading.id);
      lines.push([
        inlineCode(source.source),
        inlineCode(heading.id),
        String(heading.line),
        escapeTable(heading.text),
        row?.status ?? "missing",
        (row?.tests ?? []).map(inlineCode).join("<br>") || "missing",
        (row?.docs ?? []).map(inlineCode).join("<br>") || "missing"
      ].join(" | ").replace(/^/, "| ").replace(/$/, " |"));
    }
  }

  return `${lines.join("\n")}\n`;
}

function inlineCode(value: string): string {
  return `\`${escapeTable(value)}\``;
}

function escapeTable(value: string): string {
  return value.replaceAll("|", "\\|");
}

function headingId(source: string, heading: string, line: number): string {
  return createHash("sha1")
    .update(`${source}\n${heading}\n${line}`)
    .digest("hex")
    .slice(0, 12);
}

if (isMainModule(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const result = checkCoverageArtifacts();
    if (result.staleArtifacts.length > 0) {
      throw new Error(
        `Grok doc coverage artifacts are stale. Run npm run snapshot:grok-docs.\n${result.staleArtifacts.join("\n")}`
      );
    }
    if (result.skippedSources.length > 0) {
      console.log(`Grok doc snapshot check skipped unavailable local sources: ${result.skippedSources.join(", ")}`);
    } else {
      console.log("Grok doc coverage artifacts are current.");
    }
  } else {
    writeCoverageArtifacts();
    console.log("Grok doc coverage artifacts written.");
  }
}
