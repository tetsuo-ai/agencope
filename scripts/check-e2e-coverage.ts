import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  parseTodoRows,
  readJsonFile
} from "./contract-utils";

interface E2ESectionCoverage {
  section: string;
  userFacing: boolean;
  playwrightProjects?: string[];
  viewports?: string[];
  coverageTypes?: string[];
  tests?: string[];
  nonBrowserContractTest?: string;
  workflowCoverage?: E2ENamedCoverage[];
  stateCoverage?: E2ENamedCoverage[];
  manualVerification: string[];
}

interface E2ENamedCoverage {
  name: string;
  coverage: "playwright" | "non-browser-contract";
  tests: string[];
  projects?: string[];
  viewports?: string[];
  assertions: string[];
}

interface E2ECoverageMatrix {
  version: number;
  source: "TODO.md";
  sections: E2ESectionCoverage[];
}

const categoryMap: Record<string, string> = {
  accessibility: "accessibility",
  visual: "visual",
  performance: "performance",
  security: "security"
};

export const requiredE2EWorkflowCoverage = [
  "first run",
  "setup doctor",
  "connect",
  "reconnect",
  "new session",
  "load session",
  "prompt send",
  "real WebSocket streaming",
  "stop",
  "retry",
  "command palette",
  "slash commands",
  "timeline filters",
  "timeline search",
  "inspector",
  "permissions",
  "raw-debug off",
  "raw-debug on",
  "MCP",
  "memory",
  "hooks/plugins",
  "DAD",
  "sessions",
  "session browser",
  "replay",
  "import",
  "export",
  "settings",
  "local-state clear",
  "error recovery",
  "unsupported requests",
  "safe demo mode"
] as const;

export const requiredE2EStateCoverage = [
  "loading",
  "empty",
  "success",
  "running",
  "disconnected",
  "reconnecting",
  "error",
  "permission denied",
  "unsupported",
  "redacted",
  "raw-debug disabled",
  "raw-debug enabled",
  "degraded capability",
  "recovery"
] as const;

const knownPlaywrightProjects = new Set([
  "chromium",
  "tablet-chromium",
  "mobile-chromium",
  "raw-debug-chromium",
  "visual-desktop",
  "visual-tablet",
  "visual-mobile"
]);

export function checkE2ECoverage(
  matrixPath = "docs/e2e-coverage-matrix.json",
  todoPath = "TODO.md",
  category?: string
): string[] {
  assertFileExists(matrixPath, "E2E coverage matrix");
  const matrix = readJsonFile<E2ECoverageMatrix>(matrixPath);
  if (matrix.version !== 1 || matrix.source !== "TODO.md") {
    throw new Error("E2E coverage matrix must use version 1 and source TODO.md.");
  }

  const rows = parseTodoRows(todoPath);
  const contracts = new Map(matrix.sections.map((entry) => [entry.section, entry]));
  const errors: string[] = [];
  const requiredCoverage = category ? categoryMap[category] : undefined;
  if (category && !requiredCoverage) {
    throw new Error(`Unknown E2E coverage category: ${category}`);
  }

  for (const row of rows) {
    const coverage = contracts.get(row.section);
    if (!coverage) {
      errors.push(`${row.id}: missing E2E coverage mapping for "${row.section}"`);
      continue;
    }
    validateCoverage(row.section, coverage, errors, requiredCoverage);
  }

  const todoSections = new Set(rows.map((row) => row.section));
  for (const coverage of matrix.sections) {
    if (!todoSections.has(coverage.section)) {
      errors.push(`Stale E2E coverage mapping: "${coverage.section}" is not in TODO.md`);
    }
    validateKnownProjects(coverage, errors);
    if (coverage.section === "Testing Contract") {
      validateNamedCoverage(
        coverage.section,
        "workflowCoverage",
        coverage.workflowCoverage,
        requiredE2EWorkflowCoverage,
        errors
      );
      validateNamedCoverage(
        coverage.section,
        "stateCoverage",
        coverage.stateCoverage,
        requiredE2EStateCoverage,
        errors
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(`E2E coverage check failed:\n${errors.join("\n")}`);
  }
  return rows.map((row) => row.id);
}

function validateKnownProjects(coverage: E2ESectionCoverage, errors: string[]): void {
  for (const project of coverage.playwrightProjects ?? []) {
    if (!knownPlaywrightProjects.has(project)) {
      errors.push(`${coverage.section}: unknown Playwright project "${project}"`);
    }
  }
}

function validateCoverage(
  section: string,
  coverage: E2ESectionCoverage,
  errors: string[],
  requiredCoverage: string | undefined
): void {
  try {
    assertNonEmptyArray(coverage.manualVerification, `${section}.manualVerification`);
  } catch (error) {
    errors.push((error as Error).message);
  }

  if (coverage.userFacing) {
    for (const field of ["playwrightProjects", "viewports", "coverageTypes", "tests"] as const) {
      try {
        assertNonEmptyArray(coverage[field], `${section}.${field}`);
      } catch (error) {
        errors.push((error as Error).message);
      }
    }
    for (const path of coverage.tests ?? []) {
      assertFileExists(path, `${section}.tests`);
    }
    if (requiredCoverage && !(coverage.coverageTypes ?? []).includes(requiredCoverage)) {
      errors.push(`${section}: missing ${requiredCoverage} E2E coverage type`);
    }
    return;
  }

  if (!coverage.nonBrowserContractTest) {
    errors.push(`${section}: non-user-facing rows need a nonBrowserContractTest`);
  } else {
    assertFileExists(coverage.nonBrowserContractTest, `${section}.nonBrowserContractTest`);
  }
}

function validateNamedCoverage(
  section: string,
  field: "workflowCoverage" | "stateCoverage",
  entries: E2ENamedCoverage[] | undefined,
  required: readonly string[],
  errors: string[]
): void {
  try {
    assertNonEmptyArray(entries, `${section}.${field}`);
  } catch (error) {
    errors.push((error as Error).message);
    return;
  }

  const expected = new Set(required.map(normalizeCoverageName));
  const actual = new Map(entries.map((entry) => [normalizeCoverageName(entry.name), entry]));

  for (const name of required) {
    if (!actual.has(normalizeCoverageName(name))) {
      errors.push(`${section}.${field}: missing required coverage for "${name}"`);
    }
  }
  for (const entry of entries) {
    if (!expected.has(normalizeCoverageName(entry.name))) {
      errors.push(`${section}.${field}: stale coverage entry "${entry.name}"`);
    }
    validateNamedCoverageEntry(section, field, entry, errors);
  }
}

function validateNamedCoverageEntry(
  section: string,
  field: "workflowCoverage" | "stateCoverage",
  entry: E2ENamedCoverage,
  errors: string[]
): void {
  const label = `${section}.${field}.${entry.name}`;
  try {
    assertNonEmptyArray(entry.tests, `${label}.tests`);
    assertNonEmptyArray(entry.assertions, `${label}.assertions`);
  } catch (error) {
    errors.push((error as Error).message);
  }

  for (const path of entry.tests ?? []) {
    assertFileExists(path, `${label}.tests`);
  }

  if (entry.coverage === "playwright") {
    try {
      assertNonEmptyArray(entry.projects, `${label}.projects`);
      assertNonEmptyArray(entry.viewports, `${label}.viewports`);
    } catch (error) {
      errors.push((error as Error).message);
    }
    if (!(entry.tests ?? []).some((path) => path.startsWith("tests/smoke/") || path.startsWith("tests/smoke-raw/"))) {
      errors.push(`${label}: Playwright coverage must include a smoke test path.`);
    }
    for (const project of entry.projects ?? []) {
      if (!knownPlaywrightProjects.has(project)) {
        errors.push(`${label}: unknown Playwright project "${project}"`);
      }
    }
    return;
  }

  if (entry.coverage !== "non-browser-contract") {
    errors.push(`${label}: coverage must be "playwright" or "non-browser-contract".`);
  }
}

function normalizeCoverageName(name: string): string {
  return name.trim().toLowerCase();
}

if (isMainModule(import.meta.url)) {
  const categoryArg = process.argv.find((arg) => arg.startsWith("--category="));
  const category = categoryArg?.split("=")[1];
  const checked = checkE2ECoverage(undefined, undefined, category);
  console.log(`E2E coverage checks passed for ${checked.length} TODO rows.`);
}
