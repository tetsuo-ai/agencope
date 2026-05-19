import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync
} from "node:fs";
import type { Dirent, Stats } from "node:fs";
import { join } from "node:path";
import { sanitizeForDisplay, type AgentScopeConfig } from "./config";

export const AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION = 1;
export const GROK_SESSION_SUMMARY_MAX_BYTES = 128 * 1024;
export const GROK_SESSION_SIGNALS_MAX_BYTES = 64 * 1024;
export const GROK_SESSION_DISCOVERY_LIMIT = 200;
export const GROK_SESSION_DISK_ENTRY_LIMIT = 2_000;

export type GrokSessionSummaryStatus = "ready" | "warning";

export interface GrokSessionTokenUsage {
  input?: number;
  output?: number;
  total?: number;
}

export interface GrokSessionSummary {
  sessionId: string;
  workspace: string;
  encodedWorkspace: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number | null;
  parentSessionId: string | null;
  turnCount: number | null;
  tokenUsage: GrokSessionTokenUsage | null;
  diskBytes: number;
  status: GrokSessionSummaryStatus;
  warnings: string[];
}

export interface GrokSessionsApiSnapshot {
  schemaVersion: typeof AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION;
  root: string;
  sessions: GrokSessionSummary[];
  warnings: string[];
}

interface BoundedJsonResult {
  value: Record<string, unknown> | null;
  warning: string | null;
}

interface DiskUsageResult {
  bytes: number;
  truncated: boolean;
}

interface GrokSessionFileSystem {
  existsSync: (path: string) => boolean;
  lstatSync: (path: string) => Stats;
  readFileSync: (path: string, encoding: BufferEncoding) => string;
  readdirSync: (path: string, options: { withFileTypes: true }) => Dirent[];
}

const nodeFileSystem: GrokSessionFileSystem = {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync
};

export function inspectGrokSessions(
  config: Pick<AgentScopeConfig, "home">,
  fileSystem: GrokSessionFileSystem = nodeFileSystem
): GrokSessionsApiSnapshot {
  const root = config.home ? join(config.home, ".grok", "sessions") : "";
  const warnings: string[] = [];
  if (!config.home) {
    warnings.push("Home directory is unavailable; Grok sessions cannot be inspected.");
    return snapshot(root, [], warnings);
  }
  if (!fileSystem.existsSync(root)) {
    warnings.push("Grok sessions directory is not present.");
    return snapshot(displayPath(root, config.home), [], warnings);
  }

  const sessions = discoverSessionDirs(root, warnings, fileSystem)
    .map((entry) => summarizeSession(entry, config.home, fileSystem))
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, GROK_SESSION_DISCOVERY_LIMIT);

  return snapshot(displayPath(root, config.home), sessions, warnings);
}

function snapshot(
  root: string,
  sessions: GrokSessionSummary[],
  warnings: string[]
): GrokSessionsApiSnapshot {
  return {
    schemaVersion: AGENTSCOPE_GROK_SESSIONS_API_SCHEMA_VERSION,
    root,
    sessions,
    warnings
  };
}

function discoverSessionDirs(
  root: string,
  warnings: string[],
  fileSystem: GrokSessionFileSystem
): Array<{ encodedWorkspace: string; workspaceDir: string; sessionId: string; sessionDir: string }> {
  const entries: Array<{ encodedWorkspace: string; workspaceDir: string; sessionId: string; sessionDir: string }> = [];
  for (const workspace of safeReadDir(root, fileSystem)) {
    if (!workspace.isDirectory()) {
      continue;
    }
    const workspaceDir = join(root, workspace.name);
    for (const session of safeReadDir(workspaceDir, fileSystem)) {
      if (session.isDirectory()) {
        entries.push({
          encodedWorkspace: workspace.name,
          workspaceDir,
          sessionId: session.name,
          sessionDir: join(workspaceDir, session.name)
        });
      }
    }
  }
  if (entries.length > GROK_SESSION_DISCOVERY_LIMIT) {
    warnings.push(`Grok session discovery was limited to ${GROK_SESSION_DISCOVERY_LIMIT} recent sessions.`);
  }
  return entries;
}

function summarizeSession(
  entry: { encodedWorkspace: string; sessionId: string; sessionDir: string },
  home: string,
  fileSystem: GrokSessionFileSystem
): GrokSessionSummary {
  const warnings: string[] = [];
  const stats = safeStat(entry.sessionDir, fileSystem);
  const summary = readBoundedJson(
    join(entry.sessionDir, "summary.json"),
    "summary.json",
    GROK_SESSION_SUMMARY_MAX_BYTES,
    fileSystem
  );
  const signals = readBoundedJson(
    join(entry.sessionDir, "signals.json"),
    "signals.json",
    GROK_SESSION_SIGNALS_MAX_BYTES,
    fileSystem
  );
  const disk = diskUsage(entry.sessionDir, fileSystem);
  const decodedWorkspace = decodeWorkspace(entry.encodedWorkspace, warnings);
  const workspace = displayPath(safeDisplayString(decodedWorkspace), home);
  const summaryRecord = summary.value ?? {};
  const signalsRecord = signals.value ?? {};

  pushWarning(warnings, summary.warning);
  pushWarning(warnings, signals.warning);
  if (disk.truncated) {
    warnings.push(`Disk footprint was truncated after ${GROK_SESSION_DISK_ENTRY_LIMIT} entries.`);
  }

  return {
    sessionId: safeDisplayString(entry.sessionId),
    workspace,
    encodedWorkspace: encodeURIComponent(workspace),
    title: safeDisplayString(stringField(summaryRecord, ["title"]) ?? "Untitled session"),
    model: safeDisplayString(stringField(summaryRecord, ["model"]) ?? "unknown"),
    createdAt: isoTime(stringField(summaryRecord, ["created_at", "createdAt"]), stats),
    updatedAt: isoTime(stringField(summaryRecord, ["updated_at", "updatedAt"]), stats),
    messageCount: numberField(summaryRecord, ["message_count", "messageCount"]),
    parentSessionId: nullableDisplayString(stringField(summaryRecord, ["parent_session_id", "parentSessionId"])),
    turnCount: numberField(signalsRecord, ["turn_count", "turnCount", "turns"]),
    tokenUsage: tokenUsage(signalsRecord),
    diskBytes: disk.bytes,
    status: warnings.length > 0 ? "warning" : "ready",
    warnings
  };
}

function readBoundedJson(
  path: string,
  label: string,
  maxBytes: number,
  fileSystem: GrokSessionFileSystem
): BoundedJsonResult {
  const stats = safeStat(path, fileSystem);
  if (!stats) {
    return { value: null, warning: null };
  }
  if (!stats.isFile()) {
    return { value: null, warning: `${label} is not a file.` };
  }
  if (stats.size > maxBytes) {
    return { value: null, warning: `${label} exceeds the ${maxBytes} byte metadata limit.` };
  }
  try {
    const parsed = JSON.parse(fileSystem.readFileSync(path, "utf8")) as unknown;
    return isRecord(parsed)
      ? { value: parsed, warning: null }
      : { value: null, warning: `${label} did not contain a JSON object.` };
  } catch {
    return { value: null, warning: `${label} could not be parsed.` };
  }
}

function diskUsage(path: string, fileSystem: GrokSessionFileSystem): DiskUsageResult {
  const stack = [path];
  let bytes = 0;
  let entries = 0;
  let truncated = false;
  while (stack.length > 0) {
    const current = stack.pop() as string;
    const stats = safeStat(current, fileSystem);
    if (!stats) {
      continue;
    }
    bytes += stats.size;
    entries += 1;
    if (entries >= GROK_SESSION_DISK_ENTRY_LIMIT) {
      truncated = stack.length > 0;
      stack.length = 0;
      continue;
    }
    if (stats.isDirectory()) {
      for (const child of safeReadDir(current, fileSystem)) {
        stack.push(join(current, child.name));
      }
    }
  }
  return { bytes, truncated };
}

function tokenUsage(record: Record<string, unknown>): GrokSessionTokenUsage | null {
  const source = recordField(record, ["token_usage", "tokenUsage", "usage"]);
  const usage = isRecord(source) ? source : record;
  const input = numberField(usage, ["input", "input_tokens", "prompt_tokens"]);
  const output = numberField(usage, ["output", "output_tokens", "completion_tokens"]);
  const total = numberField(usage, ["total", "total_tokens"]);
  const result: GrokSessionTokenUsage = {};
  if (input !== null) {
    result.input = input;
  }
  if (output !== null) {
    result.output = output;
  }
  if (total !== null) {
    result.total = total;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function isoTime(value: string | null, stats: Stats | null): string {
  const parsed = value ? Date.parse(value) : Number.NaN;
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString();
  }
  return (stats?.mtime ?? new Date(0)).toISOString();
}

function decodeWorkspace(encodedWorkspace: string, warnings: string[]): string {
  try {
    return decodeURIComponent(encodedWorkspace);
  } catch {
    warnings.push("Workspace path encoding could not be decoded.");
    return encodedWorkspace;
  }
}

function stringField(record: Record<string, unknown>, keys: string[]): string | null {
  const value = recordField(record, keys);
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function numberField(record: Record<string, unknown>, keys: string[]): number | null {
  const value = recordField(record, keys);
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function recordField(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      return record[key];
    }
  }
  return null;
}

function nullableDisplayString(value: string | null): string | null {
  return value === null ? null : safeDisplayString(value);
}

function safeDisplayString(value: string): string {
  const safe = sanitizeForDisplay(value, 512);
  return typeof safe === "string" ? safe : safe.preview;
}

function displayPath(path: string, home: string): string {
  return safeDisplayString(path.replace(home, "~"));
}

function pushWarning(warnings: string[], warning: string | null): void {
  if (warning) {
    warnings.push(safeDisplayString(warning));
  }
}

function safeReadDir(path: string, fileSystem: GrokSessionFileSystem): Dirent[] {
  try {
    return fileSystem.readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeStat(path: string, fileSystem: GrokSessionFileSystem): Stats | null {
  try {
    return fileSystem.lstatSync(path);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
