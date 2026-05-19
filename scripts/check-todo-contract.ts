import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  parseTodoRows,
  readJsonFile
} from "./contract-utils";
import { readFileSync } from "node:fs";

interface SectionContract {
  section: string;
  status: "required";
  sourceDocs: string[];
  targetFiles: string[];
  testFiles: string[];
  docs: string[];
  edgeCases: CompletionEdgeCaseCoverage;
  manualVerification: string[];
  manualVerificationCoverage: ManualVerificationCoverage;
  notes: string;
}

interface CompletionEdgeCaseCoverage {
  malformedInput: string;
  hugeInput: string;
  missingLocalFiles: string;
  permissionDenial: string;
  disconnectedGrok: string;
  reconnect: string;
  staleData: string;
  redaction: string;
  unsupportedExtensionMethods: string;
}

interface ManualVerificationCoverage {
  uiFlows: string;
  localProcessBehavior: string;
  rawDebugBehavior: string;
  realGrokBehavior: string;
  safetySensitiveActions: string;
}

interface TodoContractMatrix {
  version: number;
  source: "TODO.md";
  sections: SectionContract[];
}

const EDGE_CASE_FIELDS = [
  "malformedInput",
  "hugeInput",
  "missingLocalFiles",
  "permissionDenial",
  "disconnectedGrok",
  "reconnect",
  "staleData",
  "redaction",
  "unsupportedExtensionMethods"
] as const satisfies readonly (keyof CompletionEdgeCaseCoverage)[];

const MANUAL_VERIFICATION_FIELDS = [
  "uiFlows",
  "localProcessBehavior",
  "rawDebugBehavior",
  "realGrokBehavior",
  "safetySensitiveActions"
] as const satisfies readonly (keyof ManualVerificationCoverage)[];

const IMPLEMENTATION_PATH_PREFIXES = ["src/", "server/", "scripts/"];

const DISALLOWED_COMPLETION_PATTERNS = [
  { label: "fixture-only completion evidence", pattern: new RegExp("\\bplaceholder " + "fixtures?\\b", "i") },
  { label: "fake-data completion evidence", pattern: new RegExp("\\bstatic " + "fake data\\b", "i") },
  { label: "hidden registry completion evidence", pattern: new RegExp("\\bunrendered " + "registr(?:y|ies)(?: entries)?\\b", "i") },
  { label: "stub-only completion evidence", pattern: new RegExp("\\bstub(?:bed)?[- ]only " + "implementation\\b", "i") }
] as const;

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
  const validatedSections = new Set<string>();

  for (const row of rows) {
    const contract = contracts.get(row.section);
    if (!contract) {
      errors.push(`${row.id}: missing section contract for "${row.section}"`);
      continue;
    }
    if (!validatedSections.has(row.section)) {
      validateContract(row.section, contract, errors);
      validatedSections.add(row.section);
    }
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
    "edgeCases",
    "manualVerification"
  ] as const) {
    if (field === "edgeCases") {
      validateEdgeCases(section, contract.edgeCases, errors);
    } else {
      try {
        assertNonEmptyArray(contract[field], `${section}.${field}`);
      } catch (error) {
        errors.push((error as Error).message);
      }
    }
  }
  validateManualVerificationCoverage(section, contract.manualVerificationCoverage, errors);
  for (const field of ["sourceDocs", "targetFiles", "testFiles", "docs"] as const) {
    for (const path of contract[field]) {
      if (typeof path !== "string" || path.trim() === "") {
        errors.push(`${section}.${field} contains an empty path`);
      } else {
        assertFileExists(path, `${section}.${field}`);
      }
    }
  }
  validateCompletionText(section, contract, errors);
  validateImplementationFiles(section, contract.targetFiles, errors);
  if (!contract.notes.trim()) {
    errors.push(`${section}.notes must explain coverage intent`);
  }
}

function validateEdgeCases(
  section: string,
  edgeCases: CompletionEdgeCaseCoverage,
  errors: string[]
): void {
  if (!edgeCases || typeof edgeCases !== "object" || Array.isArray(edgeCases)) {
    errors.push(`${section}.edgeCases must document required completion edge-case categories.`);
    return;
  }
  for (const field of EDGE_CASE_FIELDS) {
    validateEvidenceString(`${section}.edgeCases.${field}`, edgeCases[field], errors);
  }
}

function validateManualVerificationCoverage(
  section: string,
  coverage: ManualVerificationCoverage,
  errors: string[]
): void {
  if (!coverage || typeof coverage !== "object" || Array.isArray(coverage)) {
    errors.push(`${section}.manualVerificationCoverage must document required manual verification categories.`);
    return;
  }
  for (const field of MANUAL_VERIFICATION_FIELDS) {
    validateEvidenceString(`${section}.manualVerificationCoverage.${field}`, coverage[field], errors);
  }
}

function validateEvidenceString(label: string, value: unknown, errors: string[]): void {
  if (typeof value !== "string" || value.trim().length < 24) {
    errors.push(`${label} must contain concrete verification evidence.`);
  }
}

function validateCompletionText(
  section: string,
  contract: SectionContract,
  errors: string[]
): void {
  const fields = [
    contract.notes,
    ...contract.manualVerification,
    ...Object.values(contract.edgeCases ?? {}),
    ...Object.values(contract.manualVerificationCoverage ?? {})
  ];
  for (const value of fields) {
    if (typeof value !== "string") {
      continue;
    }
    for (const disallowed of DISALLOWED_COMPLETION_PATTERNS) {
      if (disallowed.pattern.test(value)) {
        errors.push(`${section}: completion evidence must not rely on ${disallowed.label}`);
      }
    }
  }
}

function validateImplementationFiles(section: string, paths: string[], errors: string[]): void {
  for (const path of paths) {
    if (!isImplementationPath(path)) {
      continue;
    }
    const lines = readFileSync(path, "utf8").split(/\r?\n/);
    for (const [index, line] of lines.entries()) {
      const withoutTodoPath = line.replace(/TODO\.md/g, "");
      for (const disallowed of DISALLOWED_COMPLETION_PATTERNS) {
        if (disallowed.pattern.test(withoutTodoPath)) {
          errors.push(`${section}: ${path}:${index + 1} contains ${disallowed.label}`);
        }
      }
      if (isTodoComment(withoutTodoPath)) {
        errors.push(`${section}: ${path}:${index + 1} contains a TODO/FIXME comment`);
      }
    }
  }
}

function isImplementationPath(path: string): boolean {
  return IMPLEMENTATION_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function isTodoComment(line: string): boolean {
  return (
    /^\s*(?:\/\/|#|<!--|\*)\s*(?:TODO|FIXME)\b/i.test(line) ||
    /\/\*.*\b(?:TODO|FIXME)\b/i.test(line)
  );
}

if (isMainModule(import.meta.url)) {
  const checked = checkTodoContract();
  console.log(`TODO contract checks passed for ${checked.length} TODO rows.`);
}
