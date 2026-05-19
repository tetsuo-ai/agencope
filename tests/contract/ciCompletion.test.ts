import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ciWorkflowCommands = [
  "npm ci",
  "npx playwright install --with-deps chromium",
  "npm run lint",
  "npm run check:validation",
  "npm run check:grok-docs",
  "npm run check:grok-docs:snapshot",
  "npm run check:todo",
  "npm run check:e2e-coverage",
  "npm run check:surface-states",
  "npm run check:schemas",
  "npm run check:docs",
  "npm run doctor",
  "npm run test:coverage",
  "npm run test:integration",
  "npm run test:a11y",
  "npm run test:visual",
  "npm run test:performance",
  "npm run test:security",
  "npm run test:e2e",
  "npm run test:e2e:raw",
  "npm run build",
  "npm audit --omit=dev"
];

const localFullGateCommands = [
  "npm run format:check",
  "npm run check:validation",
  "npm run check:grok-docs",
  "npm run check:grok-docs:snapshot",
  "npm run check:todo",
  "npm run check:e2e-coverage",
  "npm run check:surface-states",
  "npm run check:schemas",
  "npm run check:docs",
  "npm run doctor",
  "npm run test:coverage",
  "npm run test:integration",
  "npm run test:a11y",
  "npm run test:visual",
  "npm run test:performance",
  "npm run test:security",
  "npm run test:e2e",
  "npm run test:e2e:raw",
  "npm run build"
];

describe("CI completion contract", () => {
  it("keeps hosted CI aligned with the local completion gates", () => {
    const ci = normalizedFile(".github/workflows/ci.yml");

    for (const command of ciWorkflowCommands) {
      expect(ci, `CI should run ${command}`).toContain(normalize(command));
    }

    expect(ci).toContain("node-version: 20");
    expect(ci).toContain("branches: [main]");
    expect(ci).toContain("pull_request");
    expect(ci).toContain("actions/upload-artifact@v4");
  });

  it("keeps npm test:all as the deterministic local CI gate", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
      scripts: Record<string, string>;
    };
    const testAll = normalize(packageJson.scripts["test:all"] ?? "");

    for (const command of localFullGateCommands) {
      expect(testAll, `test:all should run ${command}`).toContain(normalize(command));
    }
  });

  it("keeps TODO, docs, and completion matrices explicit about CI evidence", () => {
    const todo = normalizedFile("TODO.md");
    const readme = normalizedFile("README.md");
    const release = normalizedFile("docs/release.md");
    const todoMatrix = normalizedFile("docs/todo-contract-matrix.json");
    const e2eMatrix = normalizedFile("docs/e2e-coverage-matrix.json");

    for (const command of ["npm run test:all", "npm audit --omit=dev"]) {
      expect(todo, `TODO should list ${command}`).toContain(normalize(command));
      expect(readme, `README should document ${command}`).toContain(normalize(command));
      expect(release, `release docs should document ${command}`).toContain(normalize(command));
      expect(todoMatrix, `TODO matrix should mention ${command}`).toContain(normalize(command));
    }

    expect(todoMatrix).toContain("ci evidence");
    expect(todoMatrix).toContain("tests/contract/cicompletion.test.ts");
    expect(e2eMatrix).toContain("ci evidence");
  });
});

function normalizedFile(path: string): string {
  return normalize(readFileSync(path, "utf8"));
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ");
}
