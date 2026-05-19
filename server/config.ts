import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { redactSecretValue } from "../src/lib/redaction";
import type { McpSchemaSummary, McpServerConfig } from "./acp/AcpTypes";

export interface AgentScopeConfig {
  host: string;
  port: number;
  workspace: string;
  grokBin: string;
  grokArgs: string[];
  model: string;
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
  home: string;
  grokMemoryEnv: string | undefined;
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
  const home = env.HOME || env.USERPROFILE || "";
  const grokBin = env.AGENTSCOPE_GROK_BIN || "grok";
  const grokArgs = parseArgs(env.AGENTSCOPE_GROK_ARGS || "agent stdio");
  const model = inferGrokModel(grokArgs, home, env);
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
    model,
    sessionId,
    debugRaw,
    defaultPromptMode,
    readOnlyPrompt,
    requestTimeoutMs,
    promptTimeoutMs,
    enableLocalState,
    enableDadPanel,
    mcpServers: discoverMcpServers(workspace, env),
    yoloWarning: grokArgs.includes("--yolo"),
    allowedOrigins,
    workspaceExists: existsSync(workspace),
    home,
    grokMemoryEnv: env.GROK_MEMORY
  };
}

export function inferGrokModel(
  grokArgs: string[],
  home = "",
  env: NodeJS.ProcessEnv = process.env
): string {
  const cliModel = cliModelArg(grokArgs);
  if (cliModel) {
    return redactSecrets(cliModel);
  }
  if (env.GROK_MODEL?.trim()) {
    return redactSecrets(env.GROK_MODEL.trim());
  }
  const configuredModel = home ? userConfiguredModel(join(home, ".grok/config.toml")) : null;
  return configuredModel ?? "grok-build";
}

export function discoverProjectMcpServers(workspace: string): McpServerConfig[] {
  return mergeMcpServers([
    ...discoverProjectCompatibilityMcpServers(workspace),
    ...discoverProjectGrokMcpServers(workspace)
  ]);
}

export function discoverMcpServers(
  workspace: string,
  env: NodeJS.ProcessEnv = process.env
): McpServerConfig[] {
  const home = env.HOME || env.USERPROFILE;
  return mergeMcpServers([
    ...(home ? parseMcpConfigFile(join(home, ".claude.json"), "user-claude-json") : []),
    ...discoverProjectCompatibilityMcpServers(workspace),
    ...(home ? parseGrokMcpConfigFile(join(home, ".grok/config.toml"), "grok-user-toml") : []),
    ...discoverProjectGrokMcpServers(workspace),
    ...parseMcpServers(env.AGENTSCOPE_MCP_SERVERS_JSON)
  ]);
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

function discoverProjectCompatibilityMcpServers(workspace: string): McpServerConfig[] {
  return [
    ...parseMcpConfigFile(join(workspace, ".mcp.json"), "project-mcp"),
    ...parseMcpConfigFile(join(workspace, ".claude.json"), "claude-json")
  ];
}

function discoverProjectGrokMcpServers(workspace: string): McpServerConfig[] {
  return discoverProjectGrokConfigPaths(workspace)
    .flatMap((path) => parseGrokMcpConfigFile(path, "grok-project-toml"));
}

function discoverProjectGrokConfigPaths(workspace: string): string[] {
  const root = findRepoRoot(workspace);
  const directories = directoriesFromRoot(root, workspace);
  return directories.map((directory) => join(directory, ".grok/config.toml"));
}

function findRepoRoot(workspace: string): string {
  let current = resolve(workspace);
  while (true) {
    if (existsSync(join(current, ".git"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return resolve(workspace);
    }
    current = parent;
  }
}

function directoriesFromRoot(root: string, workspace: string): string[] {
  const resolvedRoot = resolve(root);
  const directories: string[] = [];
  let current = resolve(workspace);
  while (current !== resolvedRoot) {
    directories.unshift(current);
    current = dirname(current);
  }
  directories.unshift(resolvedRoot);
  return directories;
}

function parseGrokMcpConfigFile(path: string, source: string): McpServerConfig[] {
  if (!existsSync(path)) {
    return [];
  }

  try {
    return parseGrokMcpConfigToml(readFileSync(path, "utf8"), source, path);
  } catch {
    return [];
  }
}

export function parseGrokMcpConfigToml(
  value: string,
  source = "grok-project-toml",
  sourcePath = "config.toml"
): McpServerConfig[] {
  const servers: Record<string, Record<string, unknown>> = {};
  let current: { name: string; table?: "env" | "headers" | "tool_timeouts" } | null = null;

  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    const section = line.match(/^\[([^\]]+)]$/);
    if (section) {
      const parts = splitTomlPath(section[1]);
      current = parts[0] === "mcp_servers" && parts[1]
        ? {
            name: parts[1],
            table: parts[2] === "env" || parts[2] === "headers" || parts[2] === "tool_timeouts"
              ? parts[2]
              : undefined
          }
        : null;
      if (current && !servers[current.name]) {
        servers[current.name] = {};
      }
      continue;
    }
    if (!current) {
      continue;
    }
    const assignment = splitTomlAssignment(line);
    if (!assignment) {
      continue;
    }
    const [key, rawValue] = assignment;
    const server = servers[current.name];
    if (current.table) {
      const nested = asRecord(server[current.table]) ?? {};
      nested[key] = parseTomlValue(rawValue);
      server[current.table] = nested;
    } else {
      server[key] = parseTomlValue(rawValue);
    }
  }

  return normalizeMcpServers({ mcpServers: servers }, source, sourcePath);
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
        envExpansion: mcpEnvExpansion(entry.env),
        headers: isStringRecord(entry.headers) ? redactSecrets(entry.headers) : undefined,
        tools: parseMcpTools(entry.tools),
        resources: parseMcpResources(entry.resources),
        prompts: parseMcpPrompts(entry.prompts),
        capabilities: parseMcpCapabilities(entry.capabilities),
        startupTimeoutSec: positiveNumber(entry.startup_timeout_sec),
        toolTimeoutSec: positiveNumber(entry.tool_timeout_sec),
        toolTimeouts: isNumberRecord(entry.tool_timeouts) ? entry.tool_timeouts : undefined,
        oauthStatus: mcpOAuthStatus(entry.oauth_status ?? entry.oauthStatus ?? entry.oauth),
        status: enabled ? mcpStatus(entry.status) : "disabled"
      };
    });
}

function mergeMcpServers(servers: McpServerConfig[]): McpServerConfig[] {
  const byName = new Map<string, McpServerConfig>();
  for (const server of servers) {
    if (byName.has(server.name)) {
      byName.delete(server.name);
    }
    byName.set(server.name, server);
  }
  return [...byName.values()];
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
  switch (value) {
    case "connected":
    case "running":
      return "running";
    case "disconnected":
    case "stopped":
      return "stopped";
    case "disabled":
      return "disabled";
    case "auth_error":
    case "auth-error":
      return "auth_error";
    case "crashed":
    case "crash":
    case "error":
      return "crashed";
    case "unknown":
      return "unknown";
    default:
      return "unknown";
  }
}

function mcpEnvExpansion(value: unknown): NonNullable<McpServerConfig["envExpansion"]> {
  if (!isStringRecord(value) || Object.keys(value).length === 0) {
    return "none";
  }
  const envReferencePattern = /\$(?:\{[A-Za-z_][A-Za-z0-9_]*}|[A-Za-z_][A-Za-z0-9_]*)/;
  return Object.values(value).some((entry) => envReferencePattern.test(entry))
    ? "references"
    : "literal";
}

function mcpOAuthStatus(value: unknown): McpServerConfig["oauthStatus"] {
  return value === "unknown" ||
    value === "required" ||
    value === "authenticated" ||
    value === "failed" ||
    value === "not_required"
    ? value
    : undefined;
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
      risk: typeof tool.risk === "string" ? tool.risk : undefined,
      inputSchema: schemaSummary(tool.inputSchema ?? tool.input_schema),
      outputSchema: schemaSummary(tool.outputSchema ?? tool.output_schema)
    }));
}

function parseMcpResources(value: unknown): McpServerConfig["resources"] {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value
    .filter((resource): resource is Record<string, unknown> =>
      Boolean(resource && typeof resource === "object" && !Array.isArray(resource))
    )
    .filter((resource) => typeof resource.uri === "string")
    .map((resource) => ({
      uri: String(resource.uri),
      name: typeof resource.name === "string" ? resource.name : undefined,
      mimeType: typeof resource.mimeType === "string"
        ? resource.mimeType
        : typeof resource.mime_type === "string" ? resource.mime_type : undefined
    }));
}

function parseMcpPrompts(value: unknown): McpServerConfig["prompts"] {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value
    .filter((prompt): prompt is Record<string, unknown> =>
      Boolean(prompt && typeof prompt === "object" && !Array.isArray(prompt))
    )
    .filter((prompt) => typeof prompt.name === "string")
    .map((prompt) => ({
      name: String(prompt.name),
      description: typeof prompt.description === "string" ? prompt.description : undefined,
      arguments: Array.isArray(prompt.arguments)
        ? prompt.arguments.filter((argument): argument is string => typeof argument === "string")
        : undefined
    }));
}

function parseMcpCapabilities(value: unknown): McpServerConfig["capabilities"] {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }
  const capabilities = {
    tools: optionalBoolean(record.tools),
    resources: optionalBoolean(record.resources),
    prompts: optionalBoolean(record.prompts),
    sampling: optionalBoolean(record.sampling)
  };
  return Object.values(capabilities).some((entry) => entry !== undefined)
    ? capabilities
    : undefined;
}

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function schemaSummary(value: unknown): McpSchemaSummary | undefined {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }
  const properties = asRecord(record.properties);
  const summary = {
    type: typeof record.type === "string" ? record.type : undefined,
    required: Array.isArray(record.required)
      ? record.required.filter((entry): entry is string => typeof entry === "string")
      : undefined,
    properties: properties ? Object.keys(properties) : undefined
  };
  return Object.values(summary).some((entry) => entry !== undefined)
    ? summary
    : undefined;
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every((entry) =>
    typeof entry === "number" && Number.isFinite(entry) && entry > 0
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function stripTomlComment(value: string): string {
  let quoted = false;
  let quote = "";
  let escaped = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\" && quoted) {
      escaped = true;
      continue;
    }
    if ((char === "\"" || char === "'") && (!quoted || quote === char)) {
      quoted = !quoted;
      quote = quoted ? char : "";
      continue;
    }
    if (char === "#" && !quoted) {
      return value.slice(0, index);
    }
  }
  return value;
}

function splitTomlAssignment(value: string): [string, string] | null {
  const index = findTopLevelSeparator(value, "=");
  if (index < 0) {
    return null;
  }
  return [
    unquoteTomlKey(value.slice(0, index).trim()),
    value.slice(index + 1).trim()
  ];
}

function splitTomlPath(value: string): string[] {
  return splitTopLevel(value, ".").map((part) => unquoteTomlKey(part.trim()));
}

function parseTomlValue(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed.startsWith("\"") && trimmed.endsWith("\"")) {
    return trimmed.slice(1, -1).replace(/\\"/g, "\"").replace(/\\\\/g, "\\");
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    return inner ? splitTopLevel(inner, ",").map((entry) => parseTomlValue(entry)) : [];
  }
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    const record: Record<string, unknown> = {};
    const inner = trimmed.slice(1, -1).trim();
    for (const item of inner ? splitTopLevel(inner, ",") : []) {
      const assignment = splitTomlAssignment(item);
      if (assignment) {
        record[assignment[0]] = parseTomlValue(assignment[1]);
      }
    }
    return record;
  }
  return trimmed;
}

function splitTopLevel(value: string, separator: string): string[] {
  const parts: string[] = [];
  let start = 0;
  while (true) {
    const index = findTopLevelSeparator(value, separator, start);
    if (index < 0) {
      parts.push(value.slice(start).trim());
      return parts;
    }
    parts.push(value.slice(start, index).trim());
    start = index + separator.length;
  }
}

function findTopLevelSeparator(value: string, separator: string, offset = 0): number {
  let quoted = false;
  let quote = "";
  let escaped = false;
  let depth = 0;
  for (let index = offset; index < value.length; index += 1) {
    const char = value[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\" && quoted) {
      escaped = true;
      continue;
    }
    if ((char === "\"" || char === "'") && (!quoted || quote === char)) {
      quoted = !quoted;
      quote = quoted ? char : "";
      continue;
    }
    if (!quoted && (char === "[" || char === "{")) {
      depth += 1;
      continue;
    }
    if (!quoted && (char === "]" || char === "}")) {
      depth -= 1;
      continue;
    }
    if (!quoted && depth === 0 && value.startsWith(separator, index)) {
      return index;
    }
  }
  return -1;
}

function unquoteTomlKey(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return String(parseTomlValue(trimmed));
  }
  return trimmed;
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

function cliModelArg(args: string[]): string | null {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--model" || arg === "-m") {
      const next = args[index + 1]?.trim();
      return next && !next.startsWith("-") ? next : null;
    }
    if (arg.startsWith("--model=")) {
      return arg.slice("--model=".length).trim() || null;
    }
  }
  return null;
}

function userConfiguredModel(path: string): string | null {
  if (!existsSync(path)) {
    return null;
  }
  try {
    return parseModelFromGrokConfig(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function parseModelFromGrokConfig(value: string): string | null {
  let section: string[] = [];
  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    const sectionMatch = line.match(/^\[([^\]]+)]$/);
    if (sectionMatch) {
      section = splitTomlPath(sectionMatch[1]);
      continue;
    }
    const assignment = splitTomlAssignment(line);
    if (!assignment) {
      continue;
    }
    const [key, rawValue] = assignment;
    const path = [...section, key].join(".");
    if (["models.default", "model", "default_model"].includes(path)) {
      const parsed = parseTomlValue(rawValue);
      return typeof parsed === "string" && parsed.trim()
        ? redactSecrets(parsed.trim())
        : null;
    }
  }
  return null;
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
  if (!value || typeof value !== "object" || Array.isArray(value)) {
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

export function redactSecrets<T>(value: T): T {
  return redactSecretValue(value) as T;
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
