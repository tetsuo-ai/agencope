import { readFileSync } from "node:fs";
import {
  findSkippedOrFocusedTests,
  formatTestPolicyViolations
} from "./test-file-policy";

const requiredScripts = [
  "lint",
  "typecheck",
  "check:validation",
  "check:grok-docs",
  "check:todo",
  "check:e2e-coverage",
  "check:schemas",
  "check:docs",
  "doctor",
  "test",
  "test:coverage",
  "test:integration",
  "test:a11y",
  "test:visual",
  "test:performance",
  "test:security",
  "test:e2e",
  "test:e2e:raw",
  "test:real-grok",
  "test:all",
  "build"
];

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const missingScripts = requiredScripts.filter((script) => !packageJson.scripts?.[script]);
if (missingScripts.length > 0) {
  throw new Error(`Missing required npm scripts: ${missingScripts.join(", ")}`);
}

const violations = findSkippedOrFocusedTests();
if (violations.length > 0) {
  throw new Error(`Skipped or focused tests are not allowed:\n${formatTestPolicyViolations(violations)}`);
}

console.log("Validation contract checks passed.");
