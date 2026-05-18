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
  writeFileSync(
    "docs/grok-docs-inventory.json",
    `${JSON.stringify(inventory, null, 2)}\n`
  );
  writeFileSync(
    "docs/grok-feature-matrix.json",
    `${JSON.stringify(featureMatrixFromInventory(inventory), null, 2)}\n`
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
