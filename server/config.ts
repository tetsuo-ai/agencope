import { existsSync } from "node:fs";
import { resolve } from "node:path";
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
    mcpServers: parseMcpServers(env.AGENTSCOPE_MCP_SERVERS_JSON),
    yoloWarning: grokArgs.includes("--yolo"),
    allowedOrigins,
    workspaceExists: existsSync(workspace)
  };
}

export function parseMcpServers(value: string | undefined): McpServerConfig[] {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
      .map((entry) => ({
        name: String(entry.name ?? "unnamed"),
        command: typeof entry.command === "string" ? entry.command : undefined,
        args: Array.isArray(entry.args) ? entry.args.map(String) : undefined,
        url: typeof entry.url === "string" ? entry.url : undefined,
        enabled: entry.enabled !== false,
        env: isStringRecord(entry.env) ? redactSecrets(entry.env) : undefined,
        headers: isStringRecord(entry.headers) ? redactSecrets(entry.headers) : undefined,
        status:
          entry.enabled === false
            ? "disabled"
            : typeof entry.status === "string"
              ? (entry.status as McpServerConfig["status"])
              : "unknown"
      }));
  } catch {
    return [];
  }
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
