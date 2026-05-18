import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "./acp/AcpTypes";

export interface AgentScopeConfig {
  host: string;
  port: number;
  workspace: string;
  grokBin: string;
  grokArgs: string[];
  sessionId: string | null;
  debugRaw: boolean;
  defaultPromptMode: "readonly" | "normal";
  readOnlyPrompt: boolean;
  requestTimeoutMs: number;
  promptTimeoutMs: number;
  enableLocalState: boolean;
  enableDadPanel: boolean;
  mcpServers: McpServerConfig[];
  yoloWarning: boolean;
  allowedOrigins: string[];
  workspaceExists: boolean;
}

export interface TruncatedDisplayValue {
  truncated: true;
  originalBytes: number;
  maxBytes: number;
  preview: string;
}

export const DISPLAY_VALUE_MAX_BYTES = 32 * 1024;

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd()
): AgentScopeConfig {
  const host = "127.0.0.1";
  const port = parsePort(env.AGENTSCOPE_PORT, 5179);
  const workspace = resolve(env.AGENTSCOPE_WORKSPACE || cwd);
  const grokBin = env.AGENTSCOPE_GROK_BIN || "grok";
  const grokArgs = parseArgs(env.AGENTSCOPE_GROK_ARGS || "agent stdio");
  const debugRaw = parseBoolean(env.AGENTSCOPE_DEBUG_RAW, false);
  const readOnlyPrompt = parseBoolean(env.AGENTSCOPE_READ_ONLY_PROMPT, true);
  const requestTimeoutMs = parsePositiveInteger(env.AGENTSCOPE_REQUEST_TIMEOUT_MS, 30_000);
  const promptTimeoutMs = parsePositiveInteger(env.AGENTSCOPE_PROMPT_TIMEOUT_MS, 10 * 60_000);
  const enableLocalState = parseBoolean(env.AGENTSCOPE_ENABLE_LOCAL_STATE, false);
  const enableDadPanel = parseBoolean(env.AGENTSCOPE_ENABLE_DAD_PANEL, false);
  const defaultPromptMode =
    env.AGENTSCOPE_DEFAULT_PROMPT_MODE === "normal" ? "normal" : "readonly";
  const sessionId = env.AGENTSCOPE_SESSION_ID?.trim() || null;
  const allowedOrigins = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    `http://127.0.0.1:${port}`,
    `http://localhost:${port}`
  ];

  return {
    host,
    port,
    workspace,
    grokBin,
    grokArgs,
    sessionId,
    debugRaw,
    defaultPromptMode,
    readOnlyPrompt,
    requestTimeoutMs,
    promptTimeoutMs,
    enableLocalState,
    enableDadPanel,
    mcpServers: [
      ...parseMcpServers(env.AGENTSCOPE_MCP_SERVERS_JSON),
      ...discoverProjectMcpServers(workspace)
    ],
    yoloWarning: grokArgs.includes("--yolo"),
    allowedOrigins,
    workspaceExists: existsSync(workspace)
  };
}

export function discoverProjectMcpServers(workspace: string): McpServerConfig[] {
  return [
    ...parseMcpConfigFile(join(workspace, ".mcp.json"), "project-mcp"),
    ...parseMcpConfigFile(join(workspace, ".claude.json"), "claude-json")
  ];
}

export function parseMcpServers(
  value: string | undefined,
  source = "env",
  sourcePath = "AGENTSCOPE_MCP_SERVERS_JSON"
): McpServerConfig[] {
  if (!value) {
    return [];
  }

  try {
    return normalizeMcpServers(JSON.parse(value) as unknown, source, sourcePath);
  } catch {
    return [];
  }
}

function parseMcpConfigFile(path: string, source: string): McpServerConfig[] {
  if (!existsSync(path)) {
    return [];
  }

  try {
    return normalizeMcpServers(JSON.parse(readFileSync(path, "utf8")) as unknown, source, path);
  } catch {
    return [];
  }
}

function normalizeMcpServers(
  value: unknown,
  source: string,
  sourcePath: string
): McpServerConfig[] {
  return mcpServerEntries(value)
    .filter((entry): entry is { name?: string; value: Record<string, unknown> } =>
      Boolean(entry.value && typeof entry.value === "object" && !Array.isArray(entry.value))
    )
    .map(({ name, value: entry }) => {
      const url = typeof entry.url === "string" ? redactUrl(entry.url) : undefined;
      const enabled = entry.enabled !== false;
      return {
        name: String(entry.name ?? name ?? "unnamed"),
        source,
        sourcePath,
        transport: mcpTransport(entry, url),
        command: typeof entry.command === "string" ? entry.command : undefined,
        args: Array.isArray(entry.args) ? entry.args.map(String) : undefined,
        url,
        enabled,
        env: isStringRecord(entry.env) ? redactSecrets(entry.env) : undefined,
        headers: isStringRecord(entry.headers) ? redactSecrets(entry.headers) : undefined,
        tools: parseMcpTools(entry.tools),
        status: enabled ? mcpStatus(entry.status) : "disabled"
      };
    });
}

function mcpServerEntries(value: unknown): Array<{ name?: string; value: unknown }> {
  if (Array.isArray(value)) {
    return value.map((entry) => ({ value: entry }));
  }
  if (!value || typeof value !== "object") {
    return [];
  }
  const record = value as Record<string, unknown>;
  const servers = record.mcpServers;
  if (Array.isArray(servers)) {
    return servers.map((entry) => ({ value: entry }));
  }
  if (servers && typeof servers === "object") {
    return Object.entries(servers).map(([name, entry]) => ({ name, value: entry }));
  }
  return [];
}

function mcpTransport(
  entry: Record<string, unknown>,
  redactedUrl: string | undefined
): McpServerConfig["transport"] {
  if (entry.transport === "sse" || entry.type === "sse") {
    return "sse";
  }
  if (entry.transport === "streamable_http" || entry.type === "streamable_http") {
    return "streamable_http";
  }
  if (redactedUrl || entry.transport === "http" || entry.type === "http") {
    return "http";
  }
  if (typeof entry.command === "string") {
    return "stdio";
  }
  return "unknown";
}

function mcpStatus(value: unknown): McpServerConfig["status"] {
  return value === "connected" ||
    value === "disconnected" ||
    value === "auth_error" ||
    value === "disabled" ||
    value === "unknown"
    ? value
    : "unknown";
}

function parseMcpTools(value: unknown): McpServerConfig["tools"] {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value
    .filter((tool): tool is Record<string, unknown> => Boolean(tool && typeof tool === "object"))
    .map((tool) => ({
      name: String(tool.name ?? "unnamed"),
      description: typeof tool.description === "string" ? tool.description : undefined,
      risk: typeof tool.risk === "string" ? tool.risk : undefined
    }));
}

function redactUrl(value: string): string {
  try {
    const parsed = new URL(value);
    if (parsed.username || parsed.password) {
      parsed.username = "redacted";
      parsed.password = "redacted";
      return parsed.toString();
    }
  } catch {
    return redactSecrets(value);
  }
  return redactSecrets(value);
}

export function parseArgs(value: string): string[] {
  const matches = value.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
  return matches.map((part) => part.replace(/^['"]|['"]$/g, ""));
}

export function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function parsePort(value: string | undefined, fallback: number): number {
  return parsePositiveInteger(value, fallback, 65_535);
}

function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER
): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > max) {
    return fallback;
  }

  return parsed;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== "object") {
    return false;
  }

  return Object.values(value).every((entry) => typeof entry === "string");
}

export function isAllowedOrigin(
  origin: string | undefined,
  _allowedOrigins: string[]
): boolean {
  if (!origin) {
    return true;
  }

  try {
    const parsed = new URL(origin);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}

const secretKeys = [
  "token",
  "secret",
  "password",
  "api_key",
  "apikey",
  "authorization",
  "cookie"
];

export function redactSecrets<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as T;
  }

  if (value && typeof value === "object") {
    const redacted: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      const lower = key.toLowerCase();
      redacted[key] = secretKeys.some((secretKey) => lower.includes(secretKey))
        ? "[redacted]"
        : redactSecrets(nested);
    }
    return redacted as T;
  }

  if (typeof value === "string" && /(?:sk-|xai-|Bearer\s+)/i.test(value)) {
    return "[redacted]" as T;
  }

  return value;
}

export function sanitizeForDisplay<T>(
  value: T,
  maxBytes = DISPLAY_VALUE_MAX_BYTES
): T | TruncatedDisplayValue {
  const redacted = redactSecrets(value);
  const serialized = stringifyDisplayValue(redacted);
  const size = Buffer.byteLength(serialized, "utf8");
  if (size <= maxBytes) {
    return redacted;
  }

  return {
    truncated: true,
    originalBytes: size,
    maxBytes,
    preview: truncateUtf8(serialized, maxBytes)
  };
}

function stringifyDisplayValue(value: unknown): string {
  const serialized = JSON.stringify(value);
  return typeof serialized === "string" ? serialized : String(value);
}

function truncateUtf8(value: string, maxBytes: number): string {
  let bytes = 0;
  let output = "";
  for (const char of value) {
    const next = Buffer.byteLength(char, "utf8");
    if (bytes + next > maxBytes) {
      break;
    }
    output += char;
    bytes += next;
  }
  return output;
}
