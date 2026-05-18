import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface TestPolicyViolation {
  file: string;
  kind: "skip" | "only";
}

export const forbiddenTestPatterns: Array<{
  kind: TestPolicyViolation["kind"];
  pattern: RegExp;
}> = [
  { kind: "skip", pattern: /\b(?:describe|it|test)\.skip\b/ },
  { kind: "only", pattern: /\b(?:describe|it|test)\.only\b/ }
];

export function listTestFiles(directory = "tests"): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? listTestFiles(path) : [path];
  }).filter((file) => /\.(test|spec)\.(ts|tsx|js|mjs)$/.test(file));
}

export function findSkippedOrFocusedTests(files = listTestFiles()): TestPolicyViolation[] {
  const violations: TestPolicyViolation[] = [];
  for (const file of files) {
    const content = readFileSync(file, "utf8");
    for (const { kind, pattern } of forbiddenTestPatterns) {
      if (pattern.test(content)) {
        violations.push({ file, kind });
      }
    }
  }
  return violations;
}

export function formatTestPolicyViolations(violations: TestPolicyViolation[]): string {
  return violations.map((violation) => `${violation.file}: ${violation.kind}`).join("\n");
}
