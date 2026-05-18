import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export interface TodoRow {
  id: string;
  section: string;
  line: number;
  text: string;
  completed: boolean;
}

export function readJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function assertFileExists(path: string, label = path): void {
  if (!existsSync(path)) {
    throw new Error(`Missing ${label}: ${path}`);
  }
}

export function assertNonEmptyArray(
  value: unknown,
  label: string
): asserts value is unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${label} must be a non-empty array.`);
  }
}

export function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

export function parseTodoRows(path = "TODO.md"): TodoRow[] {
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const rows: TodoRow[] = [];
  let section = "Preamble";
  let current: { line: number; section: string; text: string; completed: boolean } | null = null;

  const flush = () => {
    if (!current) {
      return;
    }
    const text = current.text.replace(/\s+/g, " ").trim();
    rows.push({
      id: stableId(current.section, current.line, text),
      section: current.section,
      line: current.line,
      text,
      completed: current.completed
    });
    current = null;
  };

  for (const [index, line] of lines.entries()) {
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      section = heading[2].trim();
      continue;
    }

    const row = /^- \[( |x|X)\]\s+(.+)$/.exec(line);
    if (row) {
      flush();
      current = {
        line: index + 1,
        section,
        text: row[2].trim(),
        completed: row[1].toLowerCase() === "x"
      };
      continue;
    }

    if (current && /^\s{2,}\S/.test(line)) {
      current.text += ` ${line.trim()}`;
      continue;
    }

    if (line.trim() === "") {
      flush();
    }
  }

  flush();
  return rows;
}

export function packageJson(): {
  scripts?: Record<string, string>;
  engines?: Record<string, string>;
} {
  return readJsonFile("package.json");
}

export function isMainModule(importMetaUrl: string): boolean {
  return process.argv[1] !== undefined && importMetaUrl === pathToFileURL(process.argv[1]).href;
}

function stableId(section: string, line: number, text: string): string {
  const digest = createHash("sha1")
    .update(`${section}\n${text}`)
    .digest("hex")
    .slice(0, 8);
  const slug = text
    .toLowerCase()
    .replace(/`[^`]+`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `todo-${line}-${slug || "row"}-${digest}`;
}
