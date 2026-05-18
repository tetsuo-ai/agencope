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
  manualVerification: string[];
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
  }

  if (errors.length > 0) {
    throw new Error(`E2E coverage check failed:\n${errors.join("\n")}`);
  }
  return rows.map((row) => row.id);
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

if (isMainModule(import.meta.url)) {
  const categoryArg = process.argv.find((arg) => arg.startsWith("--category="));
  const category = categoryArg?.split("=")[1];
  const checked = checkE2ECoverage(undefined, undefined, category);
  console.log(`E2E coverage checks passed for ${checked.length} TODO rows.`);
}
