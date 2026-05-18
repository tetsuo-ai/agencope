import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDocsContract } from "../../scripts/check-docs-contract";
import { checkE2ECoverage } from "../../scripts/check-e2e-coverage";
import { checkGrokDocCoverage } from "../../scripts/check-grok-doc-coverage";
import { checkSchemaContract } from "../../scripts/check-schema-contract";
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
        "repository-governance"
      ])
    );
    expect(checkGrokDocCoverage()).toContain("~/.grok/docs/user-guide/14-agent-mode.md");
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
