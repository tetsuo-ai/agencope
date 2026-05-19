import type { RuntimeActivityEvent, ToolCallEvent, ToolCategory } from "./events";

export type ToolDisplayMode =
  | "read"
  | "edit"
  | "write"
  | "grep"
  | "web"
  | "todo"
  | "task"
  | "memory"
  | "terminal"
  | "unknown";

export interface ToolFileChange {
  path: string;
  status: "modified" | "added" | "deleted" | "renamed" | "unknown";
  additions?: number | null;
  deletions?: number | null;
  diff?: string | null;
}

export interface ToolOutputInspection {
  preview: string;
  expanded: string;
  inspector: string;
  truncated: boolean;
  empty: boolean;
}

const TASK_CATEGORIES: ToolCategory[] = ["background", "scheduler", "task"];

export function toolDisplayMode(tool: Pick<ToolCallEvent, "name" | "category" | "risk">): ToolDisplayMode {
  const name = tool.name.toLowerCase();
  if (tool.category === "terminal") {
    return "terminal";
  }
  if (tool.category === "web") {
    return "web";
  }
  if (tool.category === "todo") {
    return "todo";
  }
  if (tool.category === "memory") {
    return "memory";
  }
  if (TASK_CATEGORIES.includes(tool.category)) {
    return "task";
  }
  if (tool.category === "search" || /\b(grep|ripgrep|rg|search|find)\b/.test(name)) {
    return "grep";
  }
  if (/edit|patch|apply/.test(name)) {
    return "edit";
  }
  if (/write|create|delete|remove|rename|move|commit|stage/.test(name) || tool.risk === "write") {
    return "write";
  }
  if (tool.category === "filesystem" || tool.category === "git" || tool.risk === "read") {
    return "read";
  }
  return "unknown";
}

export function toolLifecycleTags(tool: Pick<ToolCallEvent, "category" | "status" | "taskId">): string[] {
  const tags = [tool.status];
  if (tool.category === "terminal") {
    tags.push(tool.taskId ? "background terminal" : "foreground command");
  }
  if (tool.category === "scheduler") {
    tags.push("scheduler task");
  }
  if (tool.category === "background") {
    tags.push("background task");
  }
  if (tool.taskId) {
    tags.push(`task ${tool.taskId}`);
  }
  return tags;
}

export function inspectToolOutput(value: unknown): ToolOutputInspection {
  const expanded = formatToolDisplayValue(value);
  const truncated = isTruncatedDisplayValue(value);
  return {
    preview: truncated ? value.preview : truncatePreview(expanded),
    expanded,
    inspector: JSON.stringify({
      truncated,
      chars: expanded.length,
      lines: expanded.length === 0 ? 0 : expanded.split(/\r?\n/).length
    }, null, 2),
    truncated,
    empty: expanded.length === 0
  };
}

export function formatToolDisplayValue(value: unknown): string {
  if (isTruncatedDisplayValue(value)) {
    return value.preview;
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value, null, 2) ?? "";
}

export function extractToolFileChanges(tool: Pick<ToolCallEvent, "name" | "category" | "arguments" | "output">): ToolFileChange[] {
  return dedupeFileChanges([
    ...fileChangesFromValue(tool.arguments),
    ...fileChangesFromValue(tool.output),
    ...fileChangesFromToolName(tool.name, tool.arguments)
  ]);
}

export function extractPayloadFileChanges(payload: unknown): ToolFileChange[] {
  if (!isRecord(payload)) {
    return [];
  }
  if (payload.type === "tool_call") {
    return extractToolFileChanges({
      name: typeof payload.name === "string" ? payload.name : "unknown",
      category: isToolCategory(payload.category) ? payload.category : "unknown",
      arguments: payload.arguments,
      output: payload.output
    });
  }
  if (payload.type === "runtime_activity") {
    const runtime = payload as unknown as RuntimeActivityEvent;
    return dedupeFileChanges([
      ...fileChangesFromValue(runtime.details),
      ...fileChangeFromRuntime(runtime)
    ]);
  }
  return fileChangesFromValue(payload);
}

function truncatePreview(value: string): string {
  return value.length > 600 ? `${value.slice(0, 600)} ... [output truncated]` : value;
}

function fileChangesFromToolName(name: string, value: unknown): ToolFileChange[] {
  const normalized = name.toLowerCase();
  if (!/(apply_patch|patch|diff|git\/status|git\/diff|fs\/write|fs\/edit|fs\/delete|fs\/rename)/.test(normalized)) {
    return [];
  }
  const record = isRecord(value) ? value : {};
  const path = readString(record, ["path", "file", "filePath", "target"]) ?? "tool operation";
  return [fileChange({
    path,
    status: statusFromText(normalized),
    additions: readNumber(record, ["additions", "added"]),
    deletions: readNumber(record, ["deletions", "deleted"]),
    diff: readString(record, ["diff", "patch"])
  })];
}

function fileChangeFromRuntime(event: RuntimeActivityEvent): ToolFileChange[] {
  if (event.kind !== "file_change" && event.kind !== "diff") {
    return [];
  }
  return [fileChange({
    path: event.target ?? event.label,
    status: event.kind === "diff" ? "modified" : statusFromText(event.label),
    diff: typeof event.details === "string" ? event.details : null
  })];
}

function fileChangesFromValue(value: unknown): ToolFileChange[] {
  if (Array.isArray(value)) {
    return value.flatMap(fileChangesFromValue);
  }
  if (!isRecord(value)) {
    return [];
  }

  const nested = [
    value.files,
    value.changes,
    value.fileChanges,
    value.diffs,
    value.gitStatus
  ].flatMap(fileChangesFromValue);
  const grouped = groupedStatusFileChanges(value);
  const direct = directFileChange(value);
  return [...nested, ...grouped, ...(direct ? [direct] : [])];
}

function groupedStatusFileChanges(value: Record<string, unknown>): ToolFileChange[] {
  const groups: Array<[string, ToolFileChange["status"]]> = [
    ["created", "added"],
    ["added", "added"],
    ["modified", "modified"],
    ["changed", "modified"],
    ["deleted", "deleted"],
    ["removed", "deleted"],
    ["renamed", "renamed"]
  ];
  return groups.flatMap(([field, status]) => pathsFromUnknown(value[field]).map((path) => fileChange({ path, status })));
}

function directFileChange(value: Record<string, unknown>): ToolFileChange | null {
  const path = readString(value, ["path", "file", "filePath", "file_path", "target", "name"]);
  const diff = readString(value, ["diff", "patch"]);
  if (!path && !diff) {
    return null;
  }
  return fileChange({
    path: path ?? "inline diff",
    status: statusFromText(readString(value, ["status", "state", "action", "operation"]) ?? (diff ? "diff" : "")),
    additions: readNumber(value, ["additions", "added"]),
    deletions: readNumber(value, ["deletions", "deleted"]),
    diff
  });
}

function pathsFromUnknown(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(pathsFromUnknown);
  }
  if (isRecord(value)) {
    return [readString(value, ["path", "file", "filePath", "name"])].filter((entry): entry is string => Boolean(entry));
  }
  return [];
}

function fileChange(change: ToolFileChange): ToolFileChange {
  return {
    ...change,
    status: change.status,
    additions: change.additions ?? null,
    deletions: change.deletions ?? null,
    diff: change.diff ?? null
  };
}

function statusFromText(value: string): ToolFileChange["status"] {
  const normalized = value.toLowerCase();
  if (/rename|move/.test(normalized)) {
    return "renamed";
  }
  if (/delete|remove/.test(normalized)) {
    return "deleted";
  }
  if (/create|add|new/.test(normalized)) {
    return "added";
  }
  if (/edit|write|modify|modified|change|changed|diff|patch|apply|stage|commit/.test(normalized)) {
    return "modified";
  }
  return "unknown";
}

function dedupeFileChanges(changes: ToolFileChange[]): ToolFileChange[] {
  const seen = new Set<string>();
  return changes.filter((change) => {
    const key = `${change.path}:${change.status}:${change.diff ?? ""}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function readString(value: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    if (typeof value[key] === "string" && value[key].length > 0) {
      return value[key];
    }
  }
  return undefined;
}

function readNumber(value: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    if (typeof value[key] === "number" && Number.isFinite(value[key])) {
      return value[key];
    }
  }
  return null;
}

function isTruncatedDisplayValue(value: unknown): value is { truncated: true; preview: string } {
  return Boolean(value) &&
    typeof value === "object" &&
    (value as { truncated?: unknown }).truncated === true &&
    typeof (value as { preview?: unknown }).preview === "string";
}

function isToolCategory(value: unknown): value is ToolCategory {
  return [
    "filesystem",
    "git",
    "search",
    "terminal",
    "web",
    "todo",
    "task",
    "memory",
    "mcp",
    "background",
    "scheduler",
    "unknown"
  ].includes(String(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
