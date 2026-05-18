import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDocsContract } from "../../scripts/check-docs-contract";
import { checkE2ECoverage } from "../../scripts/check-e2e-coverage";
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
