import type { AcpConnectionMetadata, AgentScopeEvent } from "../../src/lib/events";

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: JsonRpcId;
  method: string;
  params?: unknown;
}

export interface JsonRpcNotification {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
}

export interface JsonRpcSuccessResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result: unknown;
}

export interface JsonRpcErrorObject {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcErrorResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  error: JsonRpcErrorObject;
}

export type JsonRpcMessage =
  | JsonRpcRequest
  | JsonRpcNotification
  | JsonRpcSuccessResponse
  | JsonRpcErrorResponse;

export interface McpServerConfig {
  name: string;
  source?: string;
  sourcePath?: string;
  transport?: "stdio" | "http" | "sse" | "streamable_http" | "unknown";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  env?: Record<string, string>;
  envExpansion?: "none" | "literal" | "references";
  headers?: Record<string, string>;
  tools?: McpToolSummary[];
  resources?: McpResourceSummary[];
  prompts?: McpPromptSummary[];
  capabilities?: McpCapabilitySummary;
  startupTimeoutSec?: number;
  toolTimeoutSec?: number;
  toolTimeouts?: Record<string, number>;
  oauthStatus?: "unknown" | "required" | "authenticated" | "failed" | "not_required";
  status?: "unknown" | "running" | "stopped" | "disabled" | "auth_error" | "crashed";
}

export interface McpToolSummary {
  name: string;
  description?: string;
  risk?: string;
  inputSchema?: McpSchemaSummary;
  outputSchema?: McpSchemaSummary;
}

export interface McpResourceSummary {
  uri: string;
  name?: string;
  mimeType?: string;
}

export interface McpPromptSummary {
  name: string;
  description?: string;
  arguments?: string[];
}

export interface McpCapabilitySummary {
  tools?: boolean;
  resources?: boolean;
  prompts?: boolean;
  sampling?: boolean;
}

export interface McpSchemaSummary {
  type?: string;
  required?: string[];
  properties?: string[];
}

export interface AcpSession {
  sessionId: string;
  cwd: string;
  createdAt: string;
  model: string;
}

export interface AcpPromptTextPart {
  type: "text";
  text: string;
}

export type AcpPromptPart = AcpPromptTextPart;

export interface AcpPromptResult {
  requestId: JsonRpcId;
  summary: string;
  result?: unknown;
}

export type AcpNegotiation = AcpConnectionMetadata;

export interface CreateOrLoadSessionOptions {
  cwd: string;
  sessionId?: string | null;
  mcpServers: McpServerConfig[];
}

export type AgentScopeEventCallback = (event: AgentScopeEvent) => void;
