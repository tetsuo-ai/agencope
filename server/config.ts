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
  enableLocalState: boolean;
  enableDadPanel: boolean;
  mcpServers: McpServerConfig[];
  yoloWarning: boolean;
  allowedOrigins: string[];
  workspaceExists: boolean;
}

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
    enableLocalState,
    enableDadPanel,
    mcpServers: [],
    yoloWarning: grokArgs.includes("--yolo"),
    allowedOrigins,
    workspaceExists: existsSync(workspace)
  };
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
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }

  return parsed;
}

export function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: string[]
): boolean {
  if (!origin) {
    return true;
  }

  try {
    const parsed = new URL(origin);
    const isLocalhost =
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    return isLocalhost && allowedOrigins.includes(origin);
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
