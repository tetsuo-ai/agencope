import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  readJsonFile
} from "./contract-utils";

interface GrokFeatureRow {
  source: string;
  heading: string;
  headingId?: string;
  requiredBehavior: string;
  uiSurface: string;
  serverSurface: string;
  tests: string[];
  docs: string[];
  status: "required" | "implemented" | "blocked";
  notes: string;
}

interface GrokFeatureMatrix {
  version: number;
  inventory?: string;
  rows: GrokFeatureRow[];
}

interface GrokDocsInventory {
  version: number;
  sources: Array<{
    source: string;
    localPath: string;
    sha256: string | null;
    headings: Array<{
      id: string;
      text: string;
      line: number;
    }>;
  }>;
}

const PLACEHOLDER_SURFACE_PATTERNS = [
  /\bmapped in TODO contract\b/i,
  /\brelevant AgentScope\b/i,
  /\bbefore completion\b/i,
  /\bplaceholder\b/i,
  /\btbd\b/i
];

export function checkGrokDocCoverage(
  matrixPath = "docs/grok-feature-matrix.json",
  coverageDocPath = "docs/grok-doc-coverage.md",
  todoPath = "TODO.md"
): string[] {
  assertFileExists(matrixPath, "Grok feature matrix");
  assertFileExists(coverageDocPath, "Grok doc coverage report");
  const matrix = readJsonFile<GrokFeatureMatrix>(matrixPath);
  if (matrix.version !== 1) {
    throw new Error("Grok feature matrix must use version 1.");
  }
  assertNonEmptyArray(matrix.rows, "rows");

  const requiredSources = requiredGrokSources(todoPath);
  const inventoryPath = matrix.inventory ?? "docs/grok-docs-inventory.json";
  assertFileExists(inventoryPath, "Grok docs inventory");
  const inventory = readJsonFile<GrokDocsInventory>(inventoryPath);
  if (inventory.version !== 1) {
    throw new Error("Grok docs inventory must use version 1.");
  }
  const coverageDoc = readFileSync(coverageDocPath, "utf8");
  const rowsBySource = new Map<string, GrokFeatureRow[]>();
  for (const row of matrix.rows) {
    const existing = rowsBySource.get(row.source) ?? [];
    existing.push(row);
    rowsBySource.set(row.source, existing);
  }

  const errors: string[] = [];
  for (const source of requiredSources) {
    if (!coverageDoc.includes(source)) {
      errors.push(`Coverage doc missing source: ${source}`);
    }
    const sourceInventory = inventory.sources.find((entry) => entry.source === source);
    if (!sourceInventory) {
      errors.push(`Inventory missing source: ${source}`);
      continue;
    }
    validateLocalSnapshot(sourceInventory, errors);
    const rows = rowsBySource.get(source) ?? [];
    const rowHeadingIds = new Set(rows.map((row) => row.headingId));
    for (const heading of sourceInventory.headings) {
      if (!rowHeadingIds.has(heading.id)) {
        errors.push(`Feature matrix missing heading ${source}#${heading.text}`);
      }
      if (!coverageDoc.includes(heading.id)) {
        errors.push(`Coverage doc missing heading ${source}#${heading.text}`);
      }
    }
    for (const row of rows) {
      validateRow(row, sourceInventory.headings.map((heading) => heading.id), errors);
    }
  }

  for (const source of rowsBySource.keys()) {
    if (!requiredSources.includes(source)) {
      errors.push(`Feature matrix has stale source not listed in TODO.md: ${source}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Grok doc coverage check failed:\n${errors.join("\n")}`);
  }
  return requiredSources;
}

export function requiredGrokSources(todoPath: string): string[] {
  const todo = readFileSync(todoPath, "utf8");
  const section = todo.split("## Product Architecture")[0]?.split("### Required Local Grok Sources")[1];
  if (!section) {
    throw new Error("TODO.md is missing Required Local Grok Sources section.");
  }
  return [...new Set([...section.matchAll(/`(~\/\.grok\/[^`]+)`/g)].map((match) => match[1]))];
}

function validateRow(
  row: GrokFeatureRow,
  headingIds: string[],
  errors: string[]
): void {
  for (const field of [
    "source",
    "heading",
    "requiredBehavior",
    "uiSurface",
    "serverSurface",
    "notes"
  ] as const) {
    if (!row[field].trim()) {
      errors.push(`${row.source}: ${field} is required`);
    }
  }
  if (!["required", "implemented", "blocked"].includes(row.status)) {
    errors.push(`${row.source}: invalid status ${row.status}`);
  }
  if (!row.headingId || !headingIds.includes(row.headingId)) {
    errors.push(`${row.source}: headingId is missing or not in inventory for "${row.heading}"`);
  }
  validateConcreteSurface(row, "uiSurface", errors);
  validateConcreteSurface(row, "serverSurface", errors);
  for (const field of ["tests", "docs"] as const) {
    try {
      assertNonEmptyArray(row[field], `${row.source}.${field}`);
    } catch (error) {
      errors.push((error as Error).message);
    }
    for (const path of row[field] ?? []) {
      assertFileExists(path, `${row.source}.${field}`);
    }
  }
}

function validateConcreteSurface(
  row: GrokFeatureRow,
  field: "uiSurface" | "serverSurface",
  errors: string[]
): void {
  const value = row[field].trim();
  if (PLACEHOLDER_SURFACE_PATTERNS.some((pattern) => pattern.test(value))) {
    errors.push(`${row.source}#${row.heading}: ${field} maps only to placeholder coverage`);
  }
}

function validateLocalSnapshot(
  source: GrokDocsInventory["sources"][number],
  errors: string[]
): void {
  if (!existsSync(source.localPath)) {
    return;
  }
  const content = readFileSync(source.localPath, "utf8");
  const sha256 = createHash("sha256").update(content).digest("hex");
  if (source.sha256 && source.sha256 !== sha256) {
    errors.push(`Local Grok doc changed since snapshot: ${source.source}`);
  }
  const currentHeadings = [...content.matchAll(/^#{1,6}\s+(.+)$/gm)].map((match) =>
    match[1].trim()
  );
  const snapshotHeadings = source.headings.map((heading) => heading.text);
  for (const heading of currentHeadings) {
    if (!snapshotHeadings.includes(heading)) {
      errors.push(`Local Grok doc gained unmapped heading ${source.source}#${heading}`);
    }
  }
  for (const heading of snapshotHeadings) {
    if (!currentHeadings.includes(heading) && heading !== "document root") {
      errors.push(`Local Grok doc lost snapshot heading ${source.source}#${heading}`);
    }
  }
}

if (isMainModule(import.meta.url)) {
  const checked = checkGrokDocCoverage();
  console.log(`Grok doc coverage checks passed for ${checked.length} sources.`);
}
