import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDocsContract } from "../../scripts/check-docs-contract";
import {
  checkE2ECoverage,
  requiredE2EStateCoverage,
  requiredE2EWorkflowCoverage
} from "../../scripts/check-e2e-coverage";
import { checkGrokDocCoverage } from "../../scripts/check-grok-doc-coverage";
import { checkSchemaContract } from "../../scripts/check-schema-contract";
import { checkCoverageArtifacts } from "../../scripts/snapshot-grok-doc-coverage";
import { checkTodoContract } from "../../scripts/check-todo-contract";
import { parseTodoRows } from "../../scripts/contract-utils";
import { runDoctor } from "../../scripts/doctor";
import {
  findSkippedOrFocusedTests,
  formatTestPolicyViolations
} from "../../scripts/test-file-policy";
import {
  missingValidationScripts,
  requiredValidationCommands,
  unsupportedValidationCommands
} from "../../scripts/validation-commands";

function coverageEntry(name: string) {
  return {
    name,
    coverage: "playwright",
    tests: ["tests/smoke/app.spec.ts"],
    projects: ["chromium"],
    viewports: ["desktop"],
    assertions: [`${name} is covered by browser smoke assertions.`]
  };
}

describe("completion contract checkers", () => {
  it("parses TODO rows with stable ids and sections", () => {
    const rows = parseTodoRows();

    expect(rows.length).toBeGreaterThan(200);
    expect(rows[0]).toMatchObject({
      section: "Non-Negotiables",
      text: expect.stringContaining("Work only on local"),
      completed: true
    });
    expect(rows.every((row) => row.id.startsWith("todo-"))).toBe(true);

    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-todo-parser-"));
    try {
      const todo = join(tempDir, "TODO.md");
      writeFileSync(todo, "## Section\n\n- [ ] Open row\n- [x] Done row\n  with continuation\n");
      expect(parseTodoRows(todo)).toEqual([
        expect.objectContaining({ completed: false, section: "Section", text: "Open row" }),
        expect.objectContaining({ completed: true, section: "Section", text: "Done row with continuation" })
      ]);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("validates TODO, E2E, schema, docs, and Grok doc contracts", () => {
    expect(checkTodoContract().length).toBe(parseTodoRows().length);
    expect(checkE2ECoverage().length).toBe(parseTodoRows().length);
    expect(checkE2ECoverage(undefined, undefined, "accessibility").length).toBe(
      parseTodoRows().length
    );
    expect(checkSchemaContract()).toEqual(
      expect.arrayContaining(["agent-scope-events", "extension-api"])
    );
    expect(checkDocsContract()).toEqual(
      expect.arrayContaining([
        "local-main-only",
        "e2e-coverage",
        "repository-governance",
        "demo-assets"
      ])
    );
    expect(checkGrokDocCoverage()).toContain("~/.grok/docs/user-guide/14-agent-mode.md");
    expect(checkCoverageArtifacts().staleArtifacts).toEqual([]);
  });

  it("rejects incomplete TODO completion evidence", () => {
    const cwd = process.cwd();
    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-todo-contract-"));
    const writeMatrix = (overrides: Record<string, unknown> = {}) => {
      const section = {
        section: "Demo Surface",
        status: "required",
        sourceDocs: ["TODO.md"],
        targetFiles: ["src/surface.ts"],
        testFiles: ["tests/surface.test.ts"],
        docs: ["README.md"],
        edgeCases: {
          malformedInput: "Reject malformed request bodies with visible validation errors before rendering.",
          hugeInput: "Bound very large input streams and keep the UI responsive under load.",
          missingLocalFiles: "Show recovery guidance when required local workspace files are missing.",
          permissionDenial: "Render denied safety-sensitive actions without exposing an execution path.",
          disconnectedGrok: "Show a disconnected Grok state when the local subprocess is unavailable.",
          reconnect: "Recover with an explicit reconnect or refresh path after connection loss.",
          staleData: "Reject stale cached data before it can be rendered as current state.",
          redaction: "Redact secrets and raw payloads in displayed, exported, and logged evidence.",
          unsupportedExtensionMethods: "Fail unsupported extension methods closed with visible diagnostics."
        },
        manualVerification: ["Run the demo surface through browser and server validation."],
        manualVerificationCoverage: {
          uiFlows: "Exercise visible empty, loading, error, success, keyboard, and responsive paths.",
          localProcessBehavior: "Verify the local route and file behavior stays inside the workspace.",
          rawDebugBehavior: "Compare raw-debug disabled and enabled behavior for gated payloads.",
          realGrokBehavior: "Run the surface against real Grok when the flow touches ACP runtime data.",
          safetySensitiveActions: "Verify denied and unsupported actions stay disabled and audited."
        },
        notes: "Executable completion evidence for the demo surface.",
        ...overrides
      };
      writeFileSync(
        "docs/todo-contract-matrix.json",
        JSON.stringify({ version: 1, source: "TODO.md", sections: [section] })
      );
    };
    const expectTodoContractError = (expected: string) => {
      let message = "";
      try {
        checkTodoContract("docs/todo-contract-matrix.json", "TODO.md");
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(expected);
    };

    try {
      process.chdir(tempDir);
      mkdirSync("docs", { recursive: true });
      mkdirSync("src", { recursive: true });
      mkdirSync("tests", { recursive: true });
      writeFileSync("TODO.md", "## Demo Surface\n\n- [x] Build the demo surface\n");
      writeFileSync("README.md", "Demo docs\n");
      writeFileSync("src/surface.ts", "export const surface = 'ready';\n");
      writeFileSync("tests/surface.test.ts", "export {};\n");

      writeMatrix({ edgeCases: undefined });
      expectTodoContractError("Demo Surface.edgeCases must document required completion edge-case categories.");

      writeMatrix({
        manualVerificationCoverage: {
          uiFlows: "Exercise visible empty, loading, error, success, keyboard, and responsive paths."
        }
      });
      expectTodoContractError(
        "Demo Surface.manualVerificationCoverage.localProcessBehavior must contain concrete verification evidence."
      );

      writeMatrix({ notes: "Completion uses placeholder fixtures for the browser panel." });
      expectTodoContractError("completion evidence must not rely on fixture-only completion evidence");

      writeFileSync("src/surface.ts", "// TODO replace with real implementation\nexport {};\n");
      writeMatrix();
      expectTodoContractError("src/surface.ts:1 contains a TODO/FIXME comment");
    } finally {
      process.chdir(cwd);
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects incomplete E2E workflow and state evidence", () => {
    const cwd = process.cwd();
    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-e2e-contract-"));
    const workflowEntries = requiredE2EWorkflowCoverage.map((name) => coverageEntry(name));
    const stateEntries = requiredE2EStateCoverage.map((name) => coverageEntry(name));
    const writeMatrix = (overrides: Record<string, unknown> = {}) => {
      writeFileSync(
        "docs/e2e-coverage-matrix.json",
        JSON.stringify({
          version: 1,
          source: "TODO.md",
          sections: [{
            section: "Testing Contract",
            userFacing: false,
            nonBrowserContractTest: "tests/foundation.test.ts",
            workflowCoverage: workflowEntries,
            stateCoverage: stateEntries,
            manualVerification: ["Run E2E coverage gates."],
            ...overrides
          }]
        })
      );
    };
    const expectE2EContractError = (expected: string) => {
      let message = "";
      try {
        checkE2ECoverage("docs/e2e-coverage-matrix.json", "TODO.md");
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(expected);
    };

    try {
      process.chdir(tempDir);
      mkdirSync("docs", { recursive: true });
      mkdirSync("tests/smoke", { recursive: true });
      writeFileSync("TODO.md", "## Testing Contract\n\n- [x] Maintain 100% E2E coverage.\n");
      writeFileSync("tests/foundation.test.ts", "export {};\n");
      writeFileSync("tests/smoke/app.spec.ts", "export {};\n");

      writeMatrix({ workflowCoverage: workflowEntries.slice(1) });
      expectE2EContractError('Testing Contract.workflowCoverage: missing required coverage for "first run"');

      writeMatrix({ stateCoverage: stateEntries.slice(1) });
      expectE2EContractError('Testing Contract.stateCoverage: missing required coverage for "loading"');

      writeMatrix({
        workflowCoverage: [
          ...workflowEntries.slice(0, -1),
          { ...coverageEntry("safe demo mode"), projects: ["Desktop Chrome"] }
        ]
      });
      expectE2EContractError('Testing Contract.workflowCoverage.safe demo mode: unknown Playwright project "Desktop Chrome"');

      writeMatrix({
        workflowCoverage: [
          ...workflowEntries.slice(0, -1),
          { ...coverageEntry("safe demo mode"), tests: ["tests/foundation.test.ts"] }
        ]
      });
      expectE2EContractError("Testing Contract.workflowCoverage.safe demo mode: Playwright coverage must include a smoke test path.");
    } finally {
      process.chdir(cwd);
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects stale or placeholder Grok doc coverage", () => {
    const cwd = process.cwd();
    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-grok-doc-contract-"));
    const localDoc = join(tempDir, "local-grok-doc.md");
    const sourceName = "~/.grok/demo.md";
    const writeGrokCoverage = (options: {
      content?: string;
      snapshotSha?: string | null;
      uiSurface?: string;
    } = {}) => {
      const content = options.content ?? "# Demo\n## Child\n";
      writeFileSync(localDoc, content);
      const sha256 = options.snapshotSha === undefined
        ? createHash("sha256").update(content).digest("hex")
        : options.snapshotSha;
      const headings = [
        { id: "demo-root", level: 1, text: "Demo", line: 1 },
        { id: "demo-child", level: 2, text: "Child", line: 2 }
      ];
      writeFileSync(
        "docs/grok-docs-inventory.json",
        JSON.stringify({
          version: 1,
          generatedFrom: "test",
          generatedAt: "2026-01-01T00:00:00.000Z",
          sources: [{
            source: sourceName,
            localPath: localDoc,
            available: true,
            lineCount: content.split(/\r?\n/).length,
            sha256,
            headings
          }]
        })
      );
      writeFileSync(
        "docs/grok-feature-matrix.json",
        JSON.stringify({
          version: 1,
          inventory: "docs/grok-docs-inventory.json",
          rows: headings.map((heading) => ({
            source: sourceName,
            heading: heading.text,
            headingId: heading.id,
            requiredBehavior: `Render ${heading.text} guidance with fail-closed validation.`,
            uiSurface: options.uiSurface ?? "McpExplorer renders demo metadata and error states.",
            serverSurface: "server/routes/health.ts exposes bounded demo metadata.",
            tests: ["tests/demo.test.ts"],
            docs: ["docs/demo.md"],
            status: "required",
            notes: "Test fixture coverage row."
          }))
        })
      );
      writeFileSync("docs/grok-doc-coverage.md", `${sourceName}\ndemo-root\ndemo-child\n`);
    };
    const expectGrokCoverageError = (expected: string) => {
      let message = "";
      try {
        checkGrokDocCoverage("docs/grok-feature-matrix.json", "docs/grok-doc-coverage.md", "TODO.md");
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(expected);
    };

    try {
      process.chdir(tempDir);
      mkdirSync("docs", { recursive: true });
      mkdirSync("tests", { recursive: true });
      writeFileSync(
        "TODO.md",
        [
          "### Required Local Grok Sources",
          "",
          `- [x] Cover \`${sourceName}\`.`,
          "",
          "## Product Architecture",
          ""
        ].join("\n")
      );
      writeFileSync("tests/demo.test.ts", "export {};\n");
      writeFileSync("docs/demo.md", "Demo docs\n");

      writeGrokCoverage({ uiSurface: "Mapped in TODO contract before completion." });
      expectGrokCoverageError(`${sourceName}#Demo: uiSurface maps only to placeholder coverage`);

      writeGrokCoverage({ snapshotSha: "stale" });
      expectGrokCoverageError(`Local Grok doc changed since snapshot: ${sourceName}`);

      writeGrokCoverage({ content: "# Demo\n## Child\n## New Child\n", snapshotSha: null });
      expectGrokCoverageError(`Local Grok doc gained unmapped heading ${sourceName}#New Child`);

      writeGrokCoverage({ content: "# Demo\n", snapshotSha: null });
      expectGrokCoverageError(`Local Grok doc lost snapshot heading ${sourceName}#Child`);
    } finally {
      process.chdir(cwd);
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects stale docs commands, paths, package script paths, and event names", () => {
    const cwd = process.cwd();
    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-docs-contract-"));
    try {
      mkdirSync(join(tempDir, "docs"), { recursive: true });
      mkdirSync(join(tempDir, "scripts"), { recursive: true });
      mkdirSync(join(tempDir, "src/lib"), { recursive: true });
      writeFileSync(
        join(tempDir, "package.json"),
        JSON.stringify({
          scripts: {
            present: "tsx scripts/present.ts",
            broken: "tsx scripts/missing.ts"
          }
        })
      );
      writeFileSync(join(tempDir, "scripts/present.ts"), "export {};\n");
      writeFileSync(join(tempDir, ".env.example"), "");
      writeFileSync(
        join(tempDir, "README.md"),
        [
          "Claim text.",
          "`npm run missing`",
          "[Missing](missing.md)",
          "`src/missing.ts`"
        ].join("\n")
      );
      writeFileSync(join(tempDir, "src/lib/events.ts"), 'export interface Known { type: "known_event"; }\n');
      writeFileSync(
        join(tempDir, "docs/docs-contract.json"),
        JSON.stringify({
          version: 1,
          requiredFiles: ["README.md"],
          referenceSurfaces: ["README.md", "package.json"],
          packageScripts: ["present"],
          envVars: [],
          eventNames: ["removed_event"],
          claims: [{ id: "claim", docs: ["README.md"], requiredText: ["Claim text."] }]
        })
      );

      process.chdir(tempDir);
      let message = "";
      try {
        checkDocsContract("docs/docs-contract.json");
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toContain("references missing npm script 'missing'");
      expect(message).toContain("markdown link references missing path 'missing.md'");
      expect(message).toContain("inline path references missing path 'src/missing.ts'");
      expect(message).toContain("package script 'broken' references missing path 'scripts/missing.ts'");
      expect(message).toContain("missing AgentScope event 'removed_event'");
    } finally {
      process.chdir(cwd);
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects skipped or focused tests", () => {
    expect(findSkippedOrFocusedTests()).toEqual([]);

    const tempDir = mkdtempSync(join(tmpdir(), "agentscope-test-policy-"));
    try {
      const focused = join(tempDir, "focused.test.ts");
      const skipped = join(tempDir, "skipped.test.ts");
      writeFileSync(focused, "import { it } from 'vitest';\n" + "it" + ".only('focus', () => {});\n");
      writeFileSync(skipped, "import { test } from 'vitest';\n" + "test" + ".skip('skip', () => {});\n");

      const violations = findSkippedOrFocusedTests([focused, skipped]);

      expect(violations).toEqual([
        { file: focused, kind: "only" },
        { file: skipped, kind: "skip" }
      ]);
      expect(formatTestPolicyViolations(violations)).toContain("focused.test.ts: only");
      expect(formatTestPolicyViolations(violations)).toContain("skipped.test.ts: skip");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("keeps required validation commands sourced from TODO", () => {
    const commands = requiredValidationCommands();

    expect(commands).toEqual(
      expect.arrayContaining([
        "npm run check:todo",
        "npm run check:surface-states",
        "npm run test:coverage",
        "npm run test:all",
        "npm run test:real-grok",
        "npm audit --omit=dev"
      ])
    );
    expect(missingValidationScripts(["npm run present", "npm audit --omit=dev"], { present: "echo ok" })).toEqual([]);
    expect(missingValidationScripts(["npm run missing"], {})).toEqual(["missing"]);
    expect(unsupportedValidationCommands(["make test"])).toEqual(["make test"]);
  });

  it("runs the setup doctor without exposing unsafe defaults", async () => {
    const report = await runDoctor();

    expect(report.ok).toBe(true);
    expect(report.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "node-version", ok: true }),
        expect.objectContaining({ id: "local-bind", ok: true }),
        expect.objectContaining({ id: "raw-debug", ok: true }),
        expect.objectContaining({ id: "yolo", ok: true })
      ])
    );
  });
});
