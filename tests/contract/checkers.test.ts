import { describe, expect, it } from "vitest";
import { checkDocsContract } from "../../scripts/check-docs-contract";
import { checkE2ECoverage } from "../../scripts/check-e2e-coverage";
import { checkGrokDocCoverage } from "../../scripts/check-grok-doc-coverage";
import { checkSchemaContract } from "../../scripts/check-schema-contract";
import { checkTodoContract } from "../../scripts/check-todo-contract";
import { parseTodoRows } from "../../scripts/contract-utils";
import { runDoctor } from "../../scripts/doctor";

describe("completion contract checkers", () => {
  it("parses TODO rows with stable ids and sections", () => {
    const rows = parseTodoRows();

    expect(rows.length).toBeGreaterThan(200);
    expect(rows[0]).toMatchObject({
      section: "Non-Negotiables",
      text: expect.stringContaining("Work only on local")
    });
    expect(rows.every((row) => row.id.startsWith("todo-"))).toBe(true);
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
      expect.arrayContaining(["local-main-only", "e2e-coverage"])
    );
    expect(checkGrokDocCoverage()).toContain("~/.grok/docs/user-guide/14-agent-mode.md");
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
