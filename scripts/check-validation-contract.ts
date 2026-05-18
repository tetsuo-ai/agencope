import { readFileSync } from "node:fs";
import {
  findSkippedOrFocusedTests,
  formatTestPolicyViolations
} from "./test-file-policy";
import {
  missingValidationScripts,
  requiredValidationCommands,
  unsupportedValidationCommands
} from "./validation-commands";

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const validationCommands = requiredValidationCommands();
const unsupportedCommands = unsupportedValidationCommands(validationCommands);
if (unsupportedCommands.length > 0) {
  throw new Error(`Unsupported required validation commands: ${unsupportedCommands.join(", ")}`);
}

const missingScripts = missingValidationScripts(validationCommands, packageJson.scripts ?? {});
if (missingScripts.length > 0) {
  throw new Error(`Missing required npm scripts: ${missingScripts.join(", ")}`);
}

const violations = findSkippedOrFocusedTests();
if (violations.length > 0) {
  throw new Error(`Skipped or focused tests are not allowed:\n${formatTestPolicyViolations(violations)}`);
}

console.log("Validation contract checks passed.");
