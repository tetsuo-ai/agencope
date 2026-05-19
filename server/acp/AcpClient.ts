import type {
  AgentScopeEvent,
  ErrorEvent,
  ExtensionAuditEvent,
  PermissionRequestedEvent,
  ProcessLifecycleEvent,
  SessionReadyEvent
} from "../../src/lib/events";
import { makeEventId } from "../../src/lib/events";
import {
  normalizePermissionOperation,
  normalizePermissionScopeSupport,
  unsupportedPermissionScopeSupport
} from "../../src/lib/permissionModel";
import { redactSecrets, sanitizeForDisplay, type AgentScopeConfig } from "../config";
import type {
  AcpSession,
  AcpNegotiation,
  AcpPromptPart,
  AcpPromptResult,
  AgentScopeEventCallback,
  CreateOrLoadSessionOptions,
  JsonRpcRequest,
  McpServerConfig
} from "./AcpTypes";
import { JsonRpcStream, type JsonRpcRequestHandle, type JsonRpcStreamOptions } from "./JsonRpcStream";
import { classifyToolRisk, normalizeUnsupportedRequest, normalizeUpdate } from "./normalizeUpdate";
import { discoverGrokExtensionCapabilities, routeGrokExtensionMethod } from "./ExtensionRouter";

export interface AcpClientOptions {
  config: AgentScopeConfig;
  streamOptions?: Partial<JsonRpcStreamOptions>;
}

export class AcpClient {
  private readonly stream: JsonRpcStream;
  private readonly callbacks = new Set<AgentScopeEventCallback>();
  private readonly pendingPermissionRequests = new Map<
    string | number,
    PermissionRequestedEvent
  >();
  private session: AcpSession | null = null;
  private negotiated: AcpNegotiation | null = null;
  private activePrompt: JsonRpcRequestHandle | null = null;
  private connected = false;
  private shuttingDown = false;

  constructor(private readonly options: AcpClientOptions) {
    this.stream = new JsonRpcStream({
      command: options.config.grokBin,
      args: options.config.grokArgs,
      cwd: options.config.workspace,
      requestTimeoutMs: options.config.requestTimeoutMs,
      onStderr: (line) => this.handleStderr(line),
      ...options.streamOptions
    });

    this.stream.onNotification((message) => {
      const events = normalizeUpdate(message, {
        debugRaw: options.config.debugRaw,
        workspace: options.config.workspace
      });
      for (const event of events) {
        this.emit(event);
      }
    });

    this.stream.onRequest((request) => this.handleAgentRequest(request));
    this.stream.onError((error) => {
      if (this.shuttingDown) {
        return;
      }
      this.emitProcessLifecycle("crash", "Grok ACP process crashed.", {
        message: redactSecrets(error.message)
      });
      this.emitProcessLifecycle("error", "Grok ACP process emitted an error.", {
        message: redactSecrets(error.message)
      });
      this.emitError(error.message, "ACP_STREAM_ERROR", true);
    });
    this.stream.onExit((code, signal) => {
      this.connected = false;
      if (this.shuttingDown) {
        this.emitProcessLifecycle("exit", "Grok ACP process exited.", {
          code,
          signal,
          intentional: true
        });
        return;
      }
      if (code !== 0 || signal !== null) {
        this.emitProcessLifecycle("crash", "Grok ACP process exited unexpectedly.", { code, signal });
      }
      this.emitProcessLifecycle("exit", "Grok ACP process exited.", { code, signal });
      this.emitError("Grok ACP process exited.", "ACP_PROCESS_EXIT", true);
    });
  }

  isConnected(): boolean {
    return this.connected;
  }

  currentSession(): AcpSession | null {
    return this.session;
  }

  negotiation(): AcpNegotiation | null {
    return this.negotiated;
  }

  async initialize(): Promise<void> {
    this.emitProcessLifecycle("spawn", "Grok ACP process spawned.", {
      command: this.options.config.grokBin,
      args: this.options.config.grokArgs
    });
    this.emitProcessLifecycle("starting", "Starting Grok ACP process.");
    const result = await this.stream.request("initialize", {
      protocolVersion: "1",
      clientInfo: {
        name: "AgentScope",
        version: "0.0.0"
      },
      capabilities: {
        session: true,
        streaming: true,
        permissions: true
      }
    });
    this.negotiated = parseInitializeResult(result);
    this.connected = true;
    this.emitProcessLifecycle("ready", "Grok ACP process is ready.");
  }

  async authenticate(): Promise<void> {
    // Grok Build normally uses local CLI authentication. Keep this method so
    // forks can wire `x.ai/auth/*` flows without changing the client contract.
    return Promise.resolve();
  }

  async newSession(cwd: string, mcpServers: McpServerConfig[]): Promise<AcpSession> {
    const result = await this.stream.request("session/new", {
      cwd,
      mcpServers: sanitizeMcpServers(mcpServers)
    });
    this.session = sessionFromResult(result, {
      sessionId: "",
      cwd,
      createdAt: new Date().toISOString(),
      model: this.options.config.model,
      requireSessionId: true
    });
    this.emitSessionReady(false);
    return this.session;
  }

  async loadSession(
    sessionId: string,
    cwd: string,
    mcpServers: McpServerConfig[]
  ): Promise<AcpSession> {
    const result = await this.stream.request("session/load", {
      sessionId,
      cwd,
      mcpServers: sanitizeMcpServers(mcpServers)
    });
    this.session = sessionFromResult(result, {
      sessionId,
      cwd,
      createdAt: new Date().toISOString(),
      model: this.options.config.model,
      requireSessionId: false
    });
    this.emitSessionReady(true);
    return this.session;
  }

  async createOrLoadSession(options: CreateOrLoadSessionOptions): Promise<AcpSession> {
    if (options.sessionId) {
      return this.loadSession(options.sessionId, options.cwd, options.mcpServers);
    }

    return this.newSession(options.cwd, options.mcpServers);
  }

  async prompt(sessionId: string, parts: AcpPromptPart[]): Promise<AcpPromptResult> {
    const handle = this.stream.requestHandle(
      "session/prompt",
      {
        sessionId,
        prompt: sanitizePromptParts(parts)
      },
      this.options.config.promptTimeoutMs
    );
    this.activePrompt = handle;
    try {
      const result = await handle.promise;
      return promptResultFromResult(result, handle.id);
    } finally {
      if (this.activePrompt?.id === handle.id) {
        this.activePrompt = null;
      }
    }
  }

  cancelPrompt(reason = "Prompt cancelled by user."): boolean {
    const active = this.activePrompt;
    if (!active) {
      return false;
    }
    this.stream.notify("$/cancelRequest", {
      id: active.id,
      reason: redactSecrets(reason)
    });
    const cancelled = active.cancel(reason);
    if (cancelled) {
      this.activePrompt = null;
    }
    return cancelled;
  }

  async sendPermissionDecision(
    requestId: string | number,
    decision: "approved" | "denied"
  ): Promise<void> {
    const pending = this.pendingPermissionRequests.get(requestId);
    this.pendingPermissionRequests.delete(requestId);
    if (pending) {
      this.stream.respond(requestId, { decision });
    }
    this.emit({
      id: makeEventId("permission-audit"),
      type: "permission_audit",
      timestamp: new Date().toISOString(),
      requestId,
      method: pending?.method ?? "unknown",
      status: decision,
      summary: `Permission request ${decision}.`,
      source: "acp",
      targetClientId: pending?.targetClientId,
      correlationId: pending?.correlationId
    });
  }

  onUpdate(callback: AgentScopeEventCallback): () => void {
    this.callbacks.add(callback);
    return () => this.callbacks.delete(callback);
  }

  dispose(): void {
    if (this.shuttingDown) {
      return;
    }
    this.shuttingDown = true;
    this.emitProcessLifecycle("shutdown", "Shutting down Grok ACP process.");
    this.stream.dispose();
  }

  private handleStderr(line: string): void {
    const safe = sanitizeForDisplay(line);
    const summary = typeof safe === "string"
      ? `Grok stderr: ${safe}`
      : "Grok stderr output truncated for display.";
    const details = typeof safe === "string" ? undefined : safe;
    console.error(`[grok] ${typeof safe === "string" ? safe : safe.preview}`);
    this.emitProcessLifecycle("stderr", summary, details);
  }

  private handleAgentRequest(request: JsonRpcRequest): void {
    if (isKnownPermissionRequest(request.method)) {
      const permission = this.permissionRequestFromKnownMethod(request);
      if (request.id !== null) {
        this.pendingPermissionRequests.set(request.id, permission);
      }
      this.emit(permission);
      return;
    }

    const unsupported = normalizeUnsupportedRequest(request, {
      debugRaw: this.options.config.debugRaw,
      workspace: this.options.config.workspace
    });
    const route = routeGrokExtensionMethod(request.method);
    if (route.namespace === "x.ai") {
      this.emitExtensionAudit(request, route, unsupported.risk, unsupported);
    }
    this.emit(unsupported);

    const permission: PermissionRequestedEvent = {
      id: makeEventId("permission"),
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: request.id,
      method: request.method,
      status: "unsupported",
      operation: normalizePermissionOperation(undefined, request.method),
      scopeSupport: unsupportedPermissionScopeSupport(),
      summary: unsupported.summary,
      workspace: this.options.config.workspace,
      risk: unsupported.risk,
      extensionCategory: unsupported.extensionCategory,
      reason: "Unsupported ACP host request. Blocked by AgentScope fail-closed policy.",
      source: "acp",
      targetClientId: unsupported.targetClientId,
      correlationId: unsupported.correlationId,
      raw: this.options.config.debugRaw ? sanitizeForDisplay(request) : undefined
    };
    this.emit(permission);
    this.stream.respondError(
      request.id,
      -32601,
      `AgentScope does not support host method "${request.method}" yet. Request blocked.`
    );
  }

  private permissionRequestFromKnownMethod(request: JsonRpcRequest): PermissionRequestedEvent {
    const params = request.params && typeof request.params === "object"
      ? (request.params as Record<string, unknown>)
      : {};
    const toolName = redactSecrets(String(params.toolName ?? params.tool ?? params.method ?? request.method));
    const route = routeGrokExtensionMethod(toolName);
    const methodText = `${request.method} ${toolName}`;
    return {
      id: makeEventId("permission"),
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: request.id,
      method: request.method,
      status: "pending",
      operation: normalizePermissionOperation(params.operation, methodText),
      scopeSupport: normalizePermissionScopeSupport(
        params.scopeSupport ?? params.supportedScopes ?? params.scopes
      ),
      summary: `Grok requested permission for ${toolName}. Review before choosing approve or deny.`,
      workspace: this.options.config.workspace,
      risk: route.risk === "unknown" ? classifyToolRisk(toolName) : route.risk,
      extensionCategory: route.namespace === "x.ai" ? route.category : undefined,
      source: "acp",
      targetClientId: stringOrUndefined(asRecord(params._meta).targetClientId),
      correlationId: stringOrUndefined(asRecord(params._meta).correlationId),
      raw: this.options.config.debugRaw ? sanitizeForDisplay(request) : undefined
    };
  }

  private emitExtensionAudit(
    request: JsonRpcRequest,
    route: ReturnType<typeof routeGrokExtensionMethod>,
    risk: ExtensionAuditEvent["risk"],
    metadata: Pick<ExtensionAuditEvent, "targetClientId" | "correlationId" | "parentId">
  ): void {
    this.emit({
      id: makeEventId("extension-audit"),
      type: "extension_audit",
      timestamp: new Date().toISOString(),
      requestId: request.id,
      method: request.method,
      category: route.category,
      status: "blocked",
      summary: `Blocked unsupported Grok ${route.description} extension method "${request.method}".`,
      risk,
      source: "acp",
      targetClientId: metadata.targetClientId,
      correlationId: metadata.correlationId,
      parentId: metadata.parentId,
      raw: this.options.config.debugRaw ? sanitizeForDisplay(request) : undefined
    });
  }

  private emit(event: AgentScopeEvent): void {
    for (const callback of this.callbacks) {
      callback(event);
    }
  }

  private emitSessionReady(loadedFromEnv: boolean): void {
    if (!this.session) {
      return;
    }

    const event: SessionReadyEvent = {
      id: makeEventId("session"),
      type: "session_ready",
      timestamp: new Date().toISOString(),
      session: {
        sessionId: this.session.sessionId,
        workspace: this.session.cwd,
        createdAt: this.session.createdAt,
        loadedFromEnv,
        model: this.session.model
      },
      source: "acp"
    };
    this.emit(event);
  }

  private emitError(message: string, code: string, recoverable: boolean): void {
    const safeMessage = redactSecrets(message);
    const event: ErrorEvent = {
      id: makeEventId("error"),
      type: "error",
      timestamp: new Date().toISOString(),
      message: safeMessage,
      code,
      recoverable,
      source: "acp"
    };
    this.emit(event);
  }

  private emitProcessLifecycle(
    phase: ProcessLifecycleEvent["phase"],
    summary: string,
    details?: unknown
  ): void {
    const safeDetails = details === undefined ? undefined : sanitizeForDisplay(details);
    const event: ProcessLifecycleEvent = {
      id: makeEventId("process"),
      type: "process_lifecycle",
      timestamp: new Date().toISOString(),
      phase,
      summary: redactSecrets(summary),
      details: safeDetails,
      source: "acp"
    };
    this.emit(event);
  }
}

interface AcpSessionFallback {
  sessionId: string;
  cwd: string;
  createdAt: string;
  model: string;
  requireSessionId: boolean;
}

function sessionFromResult(result: unknown, fallback: AcpSessionFallback): AcpSession {
  const record = asRecord(result);
  const session = asRecord(record.session);
  const sessionId = stringOrUndefined(record.sessionId) ??
    stringOrUndefined(record.id) ??
    stringOrUndefined(session.sessionId) ??
    stringOrUndefined(session.id) ??
    fallback.sessionId;
  if (!sessionId && fallback.requireSessionId) {
    throw new Error("ACP session response did not include a sessionId");
  }

  return {
    sessionId,
    cwd: stringOrUndefined(record.cwd) ??
      stringOrUndefined(record.workspace) ??
      stringOrUndefined(session.cwd) ??
      stringOrUndefined(session.workspace) ??
      fallback.cwd,
    createdAt: stringOrUndefined(record.createdAt) ??
      stringOrUndefined(session.createdAt) ??
      fallback.createdAt,
    model: stringOrUndefined(record.model) ??
      stringOrUndefined(record.modelId) ??
      stringOrUndefined(session.model) ??
      stringOrUndefined(session.modelId) ??
      fallback.model
  };
}

type AcpMcpServerLaunchConfig = {
  name: string;
  command: string;
  args: string[];
  env: Array<{ name: string; value: string }>;
};

function sanitizeMcpServers(mcpServers: McpServerConfig[]): AcpMcpServerLaunchConfig[] {
  return mcpServers.flatMap((server) => {
    if (server.enabled === false || typeof server.command !== "string") {
      return [];
    }
    return [{
      name: server.name,
      command: server.command,
      args: server.args ?? [],
      env: Object.entries(redactSecrets(server.env ?? {}))
        .map(([name, value]) => ({ name, value: String(value) }))
    }];
  });
}

function sanitizePromptParts(parts: AcpPromptPart[]): AcpPromptPart[] {
  return parts.map((part) => ({
    type: "text",
    text: part.text
  }));
}

function promptResultFromResult(result: unknown, requestId: AcpPromptResult["requestId"]): AcpPromptResult {
  const record = asRecord(result);
  const summary = stringOrUndefined(record.summary) ??
    stringOrUndefined(record.message) ??
    "Prompt completed.";
  return {
    requestId,
    summary: redactSecrets(summary),
    result: sanitizeForDisplay(result)
  };
}

function isKnownPermissionRequest(method: string): boolean {
  return [
    "permission/request",
    "session/request_permission",
    "x.ai/permission/request",
    "x.ai/session/request_permission"
  ].includes(method);
}

function parseInitializeResult(result: unknown): AcpNegotiation {
  const record = asRecord(result);
  const protocolVersion = stringOrNull(record.protocolVersion);
  const serverInfo = asRecord(record.serverInfo);
  const capabilities = asRecord(record.capabilities);
  const warnings: string[] = [];

  if (protocolVersion !== "1") {
    warnings.push(`Expected ACP protocol version 1 but received ${protocolVersion ?? "unknown"}.`);
  }
  if (Object.keys(capabilities).length === 0) {
    warnings.push("ACP server did not report capabilities.");
  }
  for (const capability of ["session", "streaming", "permissions"]) {
    if (capabilities[capability] !== true) {
      warnings.push(`ACP server did not confirm required capability: ${capability}.`);
    }
  }

  return {
    protocolVersion,
    serverInfo: {
      name: stringOrUndefined(serverInfo.name),
      version: stringOrUndefined(serverInfo.version)
    },
    capabilities,
    extensions: discoverGrokExtensionCapabilities(capabilities),
    warnings
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
