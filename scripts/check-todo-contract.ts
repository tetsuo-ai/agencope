import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  parseTodoRows,
  readJsonFile
} from "./contract-utils";

interface SectionContract {
  section: string;
  status: "required";
  sourceDocs: string[];
  targetFiles: string[];
  testFiles: string[];
  docs: string[];
  manualVerification: string[];
  notes: string;
}

interface TodoContractMatrix {
  version: number;
  source: "TODO.md";
  sections: SectionContract[];
}

export function checkTodoContract(
  matrixPath = "docs/todo-contract-matrix.json",
  todoPath = "TODO.md"
): string[] {
  assertFileExists(matrixPath, "TODO contract matrix");
  const matrix = readJsonFile<TodoContractMatrix>(matrixPath);
  if (matrix.version !== 1 || matrix.source !== "TODO.md") {
    throw new Error("TODO contract matrix must use version 1 and source TODO.md.");
  }

  const rows = parseTodoRows(todoPath);
  const contracts = new Map(matrix.sections.map((entry) => [entry.section, entry]));
  const errors: string[] = [];

  for (const row of rows) {
    const contract = contracts.get(row.section);
    if (!contract) {
      errors.push(`${row.id}: missing section contract for "${row.section}"`);
      continue;
    }
    validateContract(row.section, contract, errors);
  }

  const todoSections = new Set(rows.map((row) => row.section));
  for (const contract of matrix.sections) {
    if (!todoSections.has(contract.section)) {
      errors.push(`Stale section contract: "${contract.section}" is not in TODO.md`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`TODO contract check failed:\n${errors.join("\n")}`);
  }
  return rows.map((row) => row.id);
}

function validateContract(
  section: string,
  contract: SectionContract,
  errors: string[]
): void {
  if (contract.status !== "required") {
    errors.push(`${section}: status must be required`);
  }
  for (const field of [
    "sourceDocs",
    "targetFiles",
    "testFiles",
    "docs",
    "manualVerification"
  ] as const) {
    try {
      assertNonEmptyArray(contract[field], `${section}.${field}`);
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  for (const field of ["sourceDocs", "targetFiles", "testFiles", "docs"] as const) {
    for (const path of contract[field]) {
      if (typeof path !== "string" || path.trim() === "") {
        errors.push(`${section}.${field} contains an empty path`);
      } else {
        assertFileExists(path, `${section}.${field}`);
      }
    }
  }
  if (!contract.notes.trim()) {
    errors.push(`${section}.notes must explain coverage intent`);
  }
}

if (isMainModule(import.meta.url)) {
  const checked = checkTodoContract();
  console.log(`TODO contract checks passed for ${checked.length} TODO rows.`);
}
