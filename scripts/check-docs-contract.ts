import { readFileSync } from "node:fs";
import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  packageJson,
  readJsonFile
} from "./contract-utils";

interface DocsContract {
  version: number;
  requiredFiles: string[];
  packageScripts: string[];
  envVars: string[];
  claims: Array<{
    id: string;
    docs: string[];
    requiredText: string[];
  }>;
}

export function checkDocsContract(path = "docs/docs-contract.json"): string[] {
  assertFileExists(path, "docs contract");
  const contract = readJsonFile<DocsContract>(path);
  if (contract.version !== 1) {
    throw new Error("Docs contract must use version 1.");
  }

  const errors: string[] = [];
  validateFiles(contract.requiredFiles, "requiredFiles", errors);
  validateScripts(contract.packageScripts, errors);
  validateEnvVars(contract.envVars, errors);
  validateClaims(contract.claims, errors);

  if (errors.length > 0) {
    throw new Error(`Docs contract check failed:\n${errors.join("\n")}`);
  }
  return contract.claims.map((claim) => claim.id);
}

function validateFiles(paths: string[], label: string, errors: string[]): void {
  try {
    assertNonEmptyArray(paths, label);
  } catch (error) {
    errors.push((error as Error).message);
  }
  for (const path of paths ?? []) {
    assertFileExists(path, label);
  }
}

function validateScripts(scripts: string[], errors: string[]): void {
  const pkg = packageJson();
  for (const script of scripts) {
    if (!pkg.scripts?.[script]) {
      errors.push(`Missing package script: ${script}`);
    }
  }
}

function validateEnvVars(envVars: string[], errors: string[]): void {
  const envExample = readFileSync(".env.example", "utf8");
  const readme = readFileSync("README.md", "utf8");
  for (const envVar of envVars) {
    if (!envExample.includes(`${envVar}=`)) {
      errors.push(`.env.example missing ${envVar}`);
    }
    if (!readme.includes(envVar)) {
      errors.push(`README.md missing ${envVar}`);
    }
  }
}

function validateClaims(
  claims: DocsContract["claims"],
  errors: string[]
): void {
  try {
    assertNonEmptyArray(claims, "claims");
  } catch (error) {
    errors.push((error as Error).message);
  }

  for (const claim of claims ?? []) {
    validateFiles(claim.docs, `${claim.id}.docs`, errors);
    try {
      assertNonEmptyArray(claim.requiredText, `${claim.id}.requiredText`);
    } catch (error) {
      errors.push((error as Error).message);
    }
    const docContents = claim.docs.map((doc) => ({
      doc,
      content: readFileSync(doc, "utf8")
    }));
    for (const text of claim.requiredText) {
      if (!docContents.some(({ content }) => content.includes(text))) {
        errors.push(`${claim.id}: no claim doc contains "${text}"`);
      }
    }
  }
}

if (isMainModule(import.meta.url)) {
  const checked = checkDocsContract();
  console.log(`Docs contract checks passed for ${checked.length} claims.`);
}
