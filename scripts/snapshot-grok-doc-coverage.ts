import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { isMainModule, readJsonFile } from "./contract-utils";
import { requiredGrokSources } from "./check-grok-doc-coverage";

interface HeadingSnapshot {
  id: string;
  level: number;
  text: string;
  line: number;
}

interface SourceSnapshot {
  source: string;
  localPath: string;
  available: boolean;
  lineCount: number;
  sha256: string | null;
  headings: HeadingSnapshot[];
}

export interface GrokDocsInventory {
  version: number;
  generatedFrom: string;
  generatedAt: string;
  sources: SourceSnapshot[];
}

export interface CoverageArtifactCheckResult {
  staleArtifacts: string[];
  skippedSources: string[];
}

export function snapshotGrokDocCoverage(
  todoPath = "TODO.md"
): GrokDocsInventory {
  const sources = requiredGrokSources(todoPath);
  return {
    version: 1,
    generatedFrom: "local ~/.grok docs",
    generatedAt: new Date().toISOString(),
    sources: sources.map(snapshotSource)
  };
}

export function writeCoverageArtifacts(): void {
  const inventory = snapshotGrokDocCoverage();
  const artifacts = coverageArtifactsFromInventory(inventory);
  writeFileSync("docs/grok-docs-inventory.json", artifacts.inventory);
  writeFileSync("docs/grok-feature-matrix.json", artifacts.matrix);
  writeFileSync("docs/grok-doc-coverage.md", artifacts.coverageDoc);
}

export function checkCoverageArtifacts(): CoverageArtifactCheckResult {
  const committedInventory = readJsonFile<GrokDocsInventory>("docs/grok-docs-inventory.json");
  const inventory = snapshotGrokDocCoverage();
  const committedAvailability = new Map(
    committedInventory.sources.map((source) => [source.source, source.available])
  );
  const skippedSources = inventory.sources
    .filter((source) => !source.available && committedAvailability.get(source.source) === true)
    .map((source) => source.source);

  if (skippedSources.length > 0) {
    return { staleArtifacts: [], skippedSources };
  }

  inventory.generatedAt = committedInventory.generatedAt;
  const artifacts = coverageArtifactsFromInventory(inventory);
  const expected = new Map([
    ["docs/grok-docs-inventory.json", artifacts.inventory],
    ["docs/grok-feature-matrix.json", artifacts.matrix],
    ["docs/grok-doc-coverage.md", artifacts.coverageDoc]
  ]);
  const staleArtifacts = [...expected.entries()]
    .filter(([path, content]) => readFileSync(path, "utf8") !== content)
    .map(([path]) => path);

  return { staleArtifacts, skippedSources };
}

function snapshotSource(source: string): SourceSnapshot {
  const localPath = source.replace(/^~/, homedir());
  if (!existsSync(localPath)) {
    return {
      source,
      localPath,
      available: false,
      lineCount: 0,
      sha256: null,
      headings: [
        {
          id: headingId(source, "document unavailable", 0),
          level: 1,
          text: "document unavailable",
          line: 0
        }
      ]
    };
  }

  const content = readFileSync(localPath, "utf8");
  const lines = content.split(/\r?\n/);
  const headings = lines.flatMap((line, index) => {
    const match = /^(#{1,6})\s+(.+)$/.exec(line);
    if (!match) {
      return [];
    }
    const text = match[2].trim();
    return [{
      id: headingId(source, text, index + 1),
      level: match[1].length,
      text,
      line: index + 1
    }];
  });

  return {
    source,
    localPath,
    available: true,
    lineCount: lines.length,
    sha256: createHash("sha256").update(content).digest("hex"),
    headings: headings.length > 0
      ? headings
      : [{
          id: headingId(source, "document root", 1),
          level: 1,
          text: "document root",
          line: 1
        }]
  };
}

function featureMatrixFromInventory(inventory: GrokDocsInventory) {
  return {
    version: 1,
    inventory: "docs/grok-docs-inventory.json",
    rows: inventory.sources.flatMap((source) =>
      source.headings.map((heading) => ({
        source: source.source,
        heading: heading.text,
        headingId: heading.id,
        requiredBehavior: `Map Grok documentation heading "${heading.text}" into AgentScope behavior, fail-closed handling, tests, and user documentation.`,
        uiSurface: "Mapped in TODO contract and implemented by the relevant AgentScope panel or inspector before completion.",
        serverSurface: "Mapped in TODO contract and implemented by the relevant AgentScope runtime, router, config, or diagnostics path before completion.",
        tests: ["tests/foundation.test.ts"],
        docs: ["docs/grok-doc-coverage.md"],
        status: "required",
        notes: source.available
          ? `Snapshot line ${heading.line}; source hash ${source.sha256}.`
          : "Local source unavailable at snapshot time; coverage row records fallback behavior."
      }))
    )
  };
}

function coverageArtifactsFromInventory(inventory: GrokDocsInventory) {
  const matrix = featureMatrixFromInventory(inventory);
  return {
    inventory: `${JSON.stringify(inventory, null, 2)}\n`,
    matrix: `${JSON.stringify(matrix, null, 2)}\n`,
    coverageDoc: coverageDocFromInventory(inventory, matrix)
  };
}

function coverageDocFromInventory(
  inventory: GrokDocsInventory,
  matrix: ReturnType<typeof featureMatrixFromInventory>
): string {
  const rowsByHeading = new Map(matrix.rows.map((row) => [row.headingId, row]));
  const lines = [
    "# Grok Doc Coverage",
    "",
    "This document tracks the local Grok sources that must map into AgentScope",
    "surfaces, tests, and docs. The source snapshot is",
    "`docs/grok-docs-inventory.json`. The executable matrix is",
    "`docs/grok-feature-matrix.json`; `npm run check:grok-docs` verifies that every",
    "source listed in `TODO.md` appears here and that every snapshot heading has a",
    "matrix row. `npm run check:grok-docs:snapshot` reruns the inventory in",
    "non-mutating mode in CI and fails when committed snapshot artifacts are stale.",
    "",
    "Local source availability may differ across machines. Missing local Grok docs",
    "must be reported as compatibility/setup state, not ignored.",
    "",
    "## Updating The Matrix",
    "",
    "When local Grok docs change, run:",
    "",
    "```bash",
    "npm run snapshot:grok-docs",
    "npm run check:grok-docs",
    "npm run check:grok-docs:snapshot",
    "```",
    "",
    "Review `docs/grok-docs-inventory.json` for source availability, line counts,",
    "and hashes. Review `docs/grok-feature-matrix.json` for each new heading's",
    "AgentScope behavior, UI surface, server surface, tests, docs, status, and",
    "notes before marking related TODO rows complete. Missing local docs must remain",
    "visible as source availability metadata instead of being removed from the",
    "matrix.",
    "",
    "## Source Availability",
    "",
    "| Source | Available | Lines | Hash | Coverage status |",
    "| --- | --- | ---: | --- | --- |"
  ];

  for (const source of inventory.sources) {
    lines.push([
      inlineCode(source.source),
      source.available ? "yes" : "no",
      String(source.lineCount),
      source.sha256 ? inlineCode(source.sha256) : "unavailable",
      "Required"
    ].join(" | ").replace(/^/, "| ").replace(/$/, " |"));
  }

  lines.push(
    "",
    "## Heading Coverage",
    "",
    "| Source | Heading ID | Line | Heading | Matrix status | Tests | Docs |",
    "| --- | --- | ---: | --- | --- | --- | --- |"
  );

  for (const source of inventory.sources) {
    for (const heading of source.headings) {
      const row = rowsByHeading.get(heading.id);
      lines.push([
        inlineCode(source.source),
        inlineCode(heading.id),
        String(heading.line),
        escapeTable(heading.text),
        row?.status ?? "missing",
        (row?.tests ?? []).map(inlineCode).join("<br>") || "missing",
        (row?.docs ?? []).map(inlineCode).join("<br>") || "missing"
      ].join(" | ").replace(/^/, "| ").replace(/$/, " |"));
    }
  }

  return `${lines.join("\n")}\n`;
}

function inlineCode(value: string): string {
  return `\`${escapeTable(value)}\``;
}

function escapeTable(value: string): string {
  return value.replaceAll("|", "\\|");
}

function headingId(source: string, heading: string, line: number): string {
  return createHash("sha1")
    .update(`${source}\n${heading}\n${line}`)
    .digest("hex")
    .slice(0, 12);
}

if (isMainModule(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const result = checkCoverageArtifacts();
    if (result.staleArtifacts.length > 0) {
      throw new Error(
        `Grok doc coverage artifacts are stale. Run npm run snapshot:grok-docs.\n${result.staleArtifacts.join("\n")}`
      );
    }
    if (result.skippedSources.length > 0) {
      console.log(`Grok doc snapshot check skipped unavailable local sources: ${result.skippedSources.join(", ")}`);
    } else {
      console.log("Grok doc coverage artifacts are current.");
    }
  } else {
    writeCoverageArtifacts();
    console.log("Grok doc coverage artifacts written.");
  }
}
