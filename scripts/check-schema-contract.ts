import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  readJsonFile
} from "./contract-utils";
import { readFileSync } from "node:fs";

interface SchemaContract {
  id: string;
  versioned: boolean;
  sources: string[];
  consumers: string[];
  tests: string[];
  migrations: string;
  validation: string;
  expectedExports?: string[];
}

interface SchemaContractMatrix {
  version: number;
  schemas: SchemaContract[];
}

export function checkSchemaContract(path = "docs/schema-contracts.json"): string[] {
  assertFileExists(path, "schema contract matrix");
  const matrix = readJsonFile<SchemaContractMatrix>(path);
  if (matrix.version !== 1) {
    throw new Error("Schema contract matrix must use version 1.");
  }
  assertNonEmptyArray(matrix.schemas, "schemas");

  const errors: string[] = [];
  for (const schema of matrix.schemas) {
    validateSchema(schema, errors);
  }

  if (errors.length > 0) {
    throw new Error(`Schema contract check failed:\n${errors.join("\n")}`);
  }
  return matrix.schemas.map((schema) => schema.id);
}

function validateSchema(schema: SchemaContract, errors: string[]): void {
  if (!schema.id?.trim()) {
    errors.push("Schema entry is missing an id");
  }
  if (!schema.versioned) {
    errors.push(`${schema.id}: schema must be versioned`);
  }
  for (const field of ["sources", "consumers", "tests"] as const) {
    try {
      assertNonEmptyArray(schema[field], `${schema.id}.${field}`);
    } catch (error) {
      errors.push((error as Error).message);
    }
    for (const path of schema[field] ?? []) {
      assertFileExists(String(path), `${schema.id}.${field}`);
    }
  }
  if (!schema.migrations.trim()) {
    errors.push(`${schema.id}: migrations must describe upgrade behavior`);
  }
  if (!schema.validation.trim()) {
    errors.push(`${schema.id}: validation must describe the gate`);
  }
  if (schema.expectedExports) {
    const sourceContents = schema.sources.map((source) => ({
      source,
      content: readFileSync(source, "utf8")
    }));
    for (const expected of schema.expectedExports) {
      if (!sourceContents.some(({ content }) => content.includes(expected))) {
        errors.push(`${schema.id}: no source includes ${expected}`);
      }
    }
  }
}

if (isMainModule(import.meta.url)) {
  const checked = checkSchemaContract();
  console.log(`Schema contract checks passed for ${checked.length} schemas.`);
}
