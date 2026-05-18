import type { McpServerConfig, McpToolSummary } from "../../server/acp/AcpTypes";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_MCP_API_SCHEMA_VERSION = 1;

export interface McpApiSnapshot {
  schemaVersion: number;
  servers: McpServerConfig[];
}

type McpApiResult =
  | { ok: true; snapshot: McpApiSnapshot }
  | { ok: false; error: string };

export async function fetchMcpSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<McpApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/mcp", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`MCP request failed with HTTP ${response.status}.`);
  }

  const parsed = validateMcpApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export function validateMcpApiResponse(value: unknown): McpApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, ["schemaVersion", "servers"])) {
    return { ok: false, error: "MCP response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_MCP_API_SCHEMA_VERSION) {
    return { ok: false, error: "MCP response schema is unsupported." };
  }
  const servers = mcpServers(value.servers);
  if (!servers) {
    return { ok: false, error: "MCP server list is malformed." };
  }
  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_MCP_API_SCHEMA_VERSION,
      servers
    }
  };
}

function mcpServers(value: unknown): McpServerConfig[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const servers: McpServerConfig[] = [];
  for (const entry of value) {
    const server = mcpServer(entry);
    if (!server) {
      return null;
    }
    servers.push(server);
  }
  return servers;
}

function mcpServer(value: unknown): McpServerConfig | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "name",
    "source",
    "sourcePath",
    "transport",
    "command",
    "args",
    "url",
    "enabled",
    "env",
    "envExpansion",
    "headers",
    "tools",
    "resources",
    "prompts",
    "capabilities",
    "startupTimeoutSec",
    "toolTimeoutSec",
    "toolTimeouts",
    "oauthStatus",
    "status"
  ])) {
    return null;
  }
  if (
    typeof value.name !== "string" ||
    !optionalString(value.source) ||
    !optionalString(value.sourcePath) ||
    !optionalTransport(value.transport) ||
    !optionalString(value.command) ||
    !optionalStringArray(value.args) ||
    !optionalString(value.url) ||
    typeof value.enabled !== "boolean" ||
    !optionalStringRecord(value.env) ||
    !optionalEnvExpansion(value.envExpansion) ||
    !optionalStringRecord(value.headers) ||
    !optionalMcpTools(value.tools) ||
    !optionalMcpResources(value.resources) ||
    !optionalMcpPrompts(value.prompts) ||
    !optionalMcpCapabilities(value.capabilities) ||
    !optionalPositiveNumber(value.startupTimeoutSec) ||
    !optionalPositiveNumber(value.toolTimeoutSec) ||
    !optionalNumberRecord(value.toolTimeouts) ||
    !optionalOAuthStatus(value.oauthStatus) ||
    !optionalMcpStatus(value.status)
  ) {
    return null;
  }
  return {
    name: value.name,
    source: value.source,
    sourcePath: value.sourcePath,
    transport: value.transport,
    command: value.command,
    args: value.args,
    url: value.url,
    enabled: value.enabled,
    env: value.env,
    envExpansion: value.envExpansion,
    headers: value.headers,
    tools: value.tools,
    resources: value.resources,
    prompts: value.prompts,
    capabilities: value.capabilities,
    startupTimeoutSec: value.startupTimeoutSec,
    toolTimeoutSec: value.toolTimeoutSec,
    toolTimeouts: value.toolTimeouts,
    oauthStatus: value.oauthStatus,
    status: value.status
  };
}

function optionalMcpTools(value: unknown): value is McpToolSummary[] | undefined {
  return value === undefined ||
    (
      Array.isArray(value) &&
      value.every((tool) =>
        isRecord(tool) &&
        hasOnlyKeys(tool, ["name", "description", "risk", "inputSchema", "outputSchema"]) &&
        typeof tool.name === "string" &&
        optionalString(tool.description) &&
        optionalString(tool.risk) &&
        optionalMcpSchema(tool.inputSchema) &&
        optionalMcpSchema(tool.outputSchema)
      )
    );
}

function optionalMcpResources(value: unknown): value is McpServerConfig["resources"] | undefined {
  return value === undefined ||
    (
      Array.isArray(value) &&
      value.every((resource) =>
        isRecord(resource) &&
        hasOnlyKeys(resource, ["uri", "name", "mimeType"]) &&
        typeof resource.uri === "string" &&
        optionalString(resource.name) &&
        optionalString(resource.mimeType)
      )
    );
}

function optionalMcpPrompts(value: unknown): value is McpServerConfig["prompts"] | undefined {
  return value === undefined ||
    (
      Array.isArray(value) &&
      value.every((prompt) =>
        isRecord(prompt) &&
        hasOnlyKeys(prompt, ["name", "description", "arguments"]) &&
        typeof prompt.name === "string" &&
        optionalString(prompt.description) &&
        optionalStringArray(prompt.arguments)
      )
    );
}

function optionalMcpCapabilities(value: unknown): value is McpServerConfig["capabilities"] | undefined {
  return value === undefined ||
    (
      isRecord(value) &&
      hasOnlyKeys(value, ["tools", "resources", "prompts", "sampling"]) &&
      optionalBoolean(value.tools) &&
      optionalBoolean(value.resources) &&
      optionalBoolean(value.prompts) &&
      optionalBoolean(value.sampling)
    );
}

function optionalMcpSchema(value: unknown): value is NonNullable<McpToolSummary["inputSchema"]> | undefined {
  return value === undefined ||
    (
      isRecord(value) &&
      hasOnlyKeys(value, ["type", "required", "properties"]) &&
      optionalString(value.type) &&
      optionalStringArray(value.required) &&
      optionalStringArray(value.properties)
    );
}

function optionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === "boolean";
}

function optionalTransport(value: unknown): value is McpServerConfig["transport"] | undefined {
  return value === undefined ||
    value === "stdio" ||
    value === "http" ||
    value === "sse" ||
    value === "streamable_http" ||
    value === "unknown";
}

function optionalMcpStatus(value: unknown): value is McpServerConfig["status"] | undefined {
  return value === undefined ||
    value === "unknown" ||
    value === "running" ||
    value === "stopped" ||
    value === "auth_error" ||
    value === "disabled" ||
    value === "crashed";
}

function optionalEnvExpansion(value: unknown): value is McpServerConfig["envExpansion"] | undefined {
  return value === undefined ||
    value === "none" ||
    value === "literal" ||
    value === "references";
}

function optionalOAuthStatus(value: unknown): value is McpServerConfig["oauthStatus"] | undefined {
  return value === undefined ||
    value === "unknown" ||
    value === "required" ||
    value === "authenticated" ||
    value === "failed" ||
    value === "not_required";
}

function optionalPositiveNumber(value: unknown): value is number | undefined {
  return value === undefined ||
    (typeof value === "number" && Number.isFinite(value) && value > 0);
}

function optionalNumberRecord(value: unknown): value is Record<string, number> | undefined {
  return value === undefined ||
    (
      isRecord(value) &&
      Object.values(value).every((entry) =>
        typeof entry === "number" && Number.isFinite(entry) && entry > 0
      )
    );
}

function optionalStringRecord(value: unknown): value is Record<string, string> | undefined {
  return value === undefined ||
    (
      isRecord(value) &&
      Object.values(value).every((entry) => typeof entry === "string")
    );
}

function optionalStringArray(value: unknown): value is string[] | undefined {
  return value === undefined ||
    (Array.isArray(value) && value.every((entry) => typeof entry === "string"));
}

function optionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
