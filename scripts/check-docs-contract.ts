import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, join, normalize } from "node:path";
import {
  assertFileExists,
  assertNonEmptyArray,
  isMainModule,
  listFiles,
  packageJson,
  readJsonFile
} from "./contract-utils";

interface DocsContract {
  version: number;
  requiredFiles: string[];
  referenceSurfaces?: string[];
  packageScripts: string[];
  envVars: string[];
  eventNames?: string[];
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
  validateReferenceSurfaces(contract, errors);
  validateEventNames(contract.eventNames ?? [], errors);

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

function validateReferenceSurfaces(contract: DocsContract, errors: string[]): void {
  const pkg = packageJson();
  const scripts = pkg.scripts ?? {};
  const surfaces = contract.referenceSurfaces ?? contract.requiredFiles;
  const files = referenceFiles(surfaces, errors);

  validatePackageScriptReferences(scripts, errors);

  for (const file of files) {
    const content = readFileSync(file, "utf8");
    validateNpmRunReferences(file, content, scripts, errors);
    validateMarkdownLinks(file, content, errors);
    validateInlineRepoPaths(file, content, errors);
  }
}

function referenceFiles(surfaces: string[], errors: string[]): string[] {
  const files = new Set<string>();
  for (const surface of surfaces) {
    if (!existsSync(surface)) {
      errors.push(`Missing reference surface: ${surface}`);
      continue;
    }
    const candidates = isReferenceFile(surface) ? [surface] : listFiles(surface).filter(isReferenceFile);
    for (const candidate of candidates) {
      files.add(candidate);
    }
  }
  return [...files].sort();
}

function isReferenceFile(path: string): boolean {
  return [".md", ".yml", ".yaml"].includes(extname(path)) ||
    ["AGENTS.md", "TODO.md", "README.md", "CONTRIBUTING.md", "SECURITY.md", "CODE_OF_CONDUCT.md", "package.json"].includes(path);
}

function validateNpmRunReferences(
  file: string,
  content: string,
  scripts: Record<string, string>,
  errors: string[]
): void {
  for (const match of content.matchAll(/\bnpm\s+run\s+([A-Za-z0-9:_-]+)/g)) {
    const script = match[1];
    if (!scripts[script]) {
      errors.push(`${file}: references missing npm script '${script}'`);
    }
  }
}

function validatePackageScriptReferences(scripts: Record<string, string>, errors: string[]): void {
  for (const [script, command] of Object.entries(scripts)) {
    for (const path of packageScriptPathTokens(command)) {
      if (!repoPathExists(path)) {
        errors.push(`package script '${script}' references missing path '${path}'`);
      }
    }
  }
}

function packageScriptPathTokens(command: string): string[] {
  return [...command.matchAll(/\b(?:scripts|tests|src|server|docs|examples)\/[^\s"'|&;]+|\b(?:playwright\.[\w.-]+\.ts|vite\.config\.ts|tsconfig\.json)\b/g)]
    .map((match) => cleanReferencePath(match[0]))
    .filter((path) => path.length > 0 && !path.includes("*"));
}

function validateMarkdownLinks(file: string, content: string, errors: string[]): void {
  for (const match of content.matchAll(/\[[^\]]+]\(([^)]+)\)/g)) {
    const target = cleanReferencePath(match[1].split("#")[0].split("?")[0]);
    if (!target || shouldSkipReference(target)) {
      continue;
    }
    const resolved = normalize(join(dirname(file), target));
    if (!existsSync(resolved)) {
      errors.push(`${file}: markdown link references missing path '${target}'`);
    }
  }
}

function validateInlineRepoPaths(file: string, content: string, errors: string[]): void {
  for (const match of content.matchAll(/`([^`]+)`/g)) {
    const target = cleanReferencePath(match[1]);
    if (!isRepoPathCandidate(target) || shouldSkipReference(target)) {
      continue;
    }
    if (!repoPathExists(target)) {
      errors.push(`${file}: inline path references missing path '${target}'`);
    }
  }
}

function validateEventNames(eventNames: string[], errors: string[]): void {
  if (eventNames.length === 0) {
    return;
  }
  const source = readFileSync("src/lib/events.ts", "utf8");
  const knownEvents = new Set(
    [...source.matchAll(/type:\s+"([^"]+)"/g)].map((match) => match[1])
  );
  for (const eventName of eventNames) {
    if (!knownEvents.has(eventName)) {
      errors.push(`Docs contract references missing AgentScope event '${eventName}'`);
    }
  }
}

function isRepoPathCandidate(value: string): boolean {
  return /^(?:src|server|scripts|tests|docs|examples|\.github)\//.test(value) ||
    /^(?:AGENTS|TODO|README|CONTRIBUTING|SECURITY|CODE_OF_CONDUCT|CHANGELOG|LICENSE|package-lock|package|tsconfig|vite\.config|playwright(?:\.[\w-]+)?\.config)\.(?:md|json|ts|yml|yaml)?$/.test(value) ||
    value === ".env.example";
}

function shouldSkipReference(value: string): boolean {
  return value.length === 0 ||
    value.startsWith("#") ||
    value.startsWith("/") ||
    value.startsWith("~") ||
    value.startsWith("http:") ||
    value.startsWith("https:") ||
    value.startsWith("mailto:") ||
    value.includes("*") ||
    value.includes("$");
}

function repoPathExists(path: string): boolean {
  return !isAbsolute(path) && existsSync(normalize(path));
}

function cleanReferencePath(value: string): string {
  return value
    .trim()
    .replace(/^<|>$/g, "")
    .replace(/^\.\/+/, "")
    .replace(/[),.;:]+$/g, "");
}

if (isMainModule(import.meta.url)) {
  const checked = checkDocsContract();
  console.log(`Docs contract checks passed for ${checked.length} claims.`);
}
