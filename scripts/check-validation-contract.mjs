import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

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

const testFiles = listFiles("tests").filter((file) =>
  /\.(test|spec)\.(ts|tsx|js|mjs)$/.test(file)
);
const forbidden = [
  /\b(?:describe|it|test)\.skip\b/,
  /\b(?:describe|it|test)\.only\b/
];
const violations = [];
for (const file of testFiles) {
  const content = readFileSync(file, "utf8");
  for (const pattern of forbidden) {
    if (pattern.test(content)) {
      violations.push(`${file}: ${pattern}`);
    }
  }
}

if (violations.length > 0) {
  throw new Error(`Skipped or focused tests are not allowed:\n${violations.join("\n")}`);
}

console.log("Validation contract checks passed.");

function listFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}
