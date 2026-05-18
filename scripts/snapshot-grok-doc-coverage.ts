import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { isMainModule } from "./contract-utils";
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
  const matrix = featureMatrixFromInventory(inventory);
  writeFileSync(
    "docs/grok-docs-inventory.json",
    `${JSON.stringify(inventory, null, 2)}\n`
  );
  writeFileSync(
    "docs/grok-feature-matrix.json",
    `${JSON.stringify(matrix, null, 2)}\n`
  );
  writeFileSync(
    "docs/grok-doc-coverage.md",
    coverageDocFromInventory(inventory, matrix)
  );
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
    "source listed in `TODO.md` appears here, that every snapshot heading has a",
    "matrix row, and that changed local docs are re-snapshotted before completion.",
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
  writeCoverageArtifacts();
  console.log("Grok doc coverage artifacts written.");
}
