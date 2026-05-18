import type {
  AgentScopeEvent,
  ErrorEvent,
  PermissionRequestedEvent,
  SessionReadyEvent
} from "../../src/lib/events";
import { makeEventId } from "../../src/lib/events";
import { redactSecrets, type AgentScopeConfig } from "../config";
import type {
  AcpSession,
  AgentScopeEventCallback,
  CreateOrLoadSessionOptions,
  JsonRpcRequest,
  McpServerConfig
} from "./AcpTypes";
import { JsonRpcStream, type JsonRpcStreamOptions } from "./JsonRpcStream";
import { classifyToolRisk, normalizeUnsupportedRequest, normalizeUpdate } from "./normalizeUpdate";

export interface AcpClientOptions {
  config: AgentScopeConfig;
  streamOptions?: Partial<JsonRpcStreamOptions>;
}

export class AcpClient {
  private readonly stream: JsonRpcStream;
  private readonly callbacks = new Set<AgentScopeEventCallback>();
  private session: AcpSession | null = null;
  private connected = false;

  constructor(private readonly options: AcpClientOptions) {
    this.stream = new JsonRpcStream({
      command: options.config.grokBin,
      args: options.config.grokArgs,
      cwd: options.config.workspace,
      requestTimeoutMs: 30_000,
      onStderr: (line) => console.error(`[grok] ${line}`),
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
    this.stream.onError((error) => this.emitError(error.message, "ACP_STREAM_ERROR", true));
    this.stream.onExit(() => {
      this.connected = false;
      this.emitError("Grok ACP process exited.", "ACP_PROCESS_EXIT", true);
    });
  }

  isConnected(): boolean {
    return this.connected;
  }

  currentSession(): AcpSession | null {
    return this.session;
  }

  async initialize(): Promise<void> {
    await this.stream.request("initialize", {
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
    this.connected = true;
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
    const sessionId = extractSessionId(result);
    this.session = {
      sessionId,
      cwd,
      createdAt: new Date().toISOString()
    };
    this.emitSessionReady(false);
    return this.session;
  }

  async loadSession(
    sessionId: string,
    cwd: string,
    mcpServers: McpServerConfig[]
  ): Promise<AcpSession> {
    await this.stream.request("session/load", {
      sessionId,
      cwd,
      mcpServers: sanitizeMcpServers(mcpServers)
    });
    this.session = {
      sessionId,
      cwd,
      createdAt: new Date().toISOString()
    };
    this.emitSessionReady(true);
    return this.session;
  }

  async createOrLoadSession(options: CreateOrLoadSessionOptions): Promise<AcpSession> {
    if (options.sessionId) {
      return this.loadSession(options.sessionId, options.cwd, options.mcpServers);
    }

    return this.newSession(options.cwd, options.mcpServers);
  }

  async prompt(sessionId: string, text: string): Promise<void> {
    await this.stream.request("session/prompt", {
      sessionId,
      prompt: [
        {
          type: "text",
          text
        }
      ]
    });
  }

  async sendPermissionDecision(
    requestId: string | number,
    decision: "approved" | "denied"
  ): Promise<void> {
    this.stream.respond(requestId, { decision });
  }

  onUpdate(callback: AgentScopeEventCallback): () => void {
    this.callbacks.add(callback);
    return () => this.callbacks.delete(callback);
  }

  dispose(): void {
    this.stream.dispose();
  }

  private handleAgentRequest(request: JsonRpcRequest): void {
    const unsupported = normalizeUnsupportedRequest(request, {
      debugRaw: this.options.config.debugRaw,
      workspace: this.options.config.workspace
    });
    this.emit(unsupported);

    const permission: PermissionRequestedEvent = {
      id: makeEventId("permission"),
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: request.id,
      method: request.method,
      status: "unsupported",
      summary: unsupported.summary,
      workspace: this.options.config.workspace,
      risk: classifyToolRisk(request.method),
      reason: "Unsupported ACP host request. Blocked by AgentScope fail-closed policy.",
      raw: this.options.config.debugRaw ? redactSecrets(request) : undefined
    };
    this.emit(permission);
    this.stream.respondError(
      request.id,
      -32601,
      `AgentScope does not support host method "${request.method}" yet. Request blocked.`
    );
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
        loadedFromEnv
      }
    };
    this.emit(event);
  }

  private emitError(message: string, code: string, recoverable: boolean): void {
    const event: ErrorEvent = {
      id: makeEventId("error"),
      type: "error",
      timestamp: new Date().toISOString(),
      message,
      code,
      recoverable
    };
    this.emit(event);
  }
}

function extractSessionId(result: unknown): string {
  if (result && typeof result === "object") {
    const record = result as Record<string, unknown>;
    if (typeof record.sessionId === "string") {
      return record.sessionId;
    }
    const session = record.session;
    if (session && typeof session === "object") {
      const sessionRecord = session as Record<string, unknown>;
      if (typeof sessionRecord.id === "string") {
        return sessionRecord.id;
      }
    }
  }

  throw new Error("ACP session response did not include a sessionId");
}

function sanitizeMcpServers(mcpServers: McpServerConfig[]): McpServerConfig[] {
  return mcpServers.map((server) => ({
    ...server,
    env: server.env ? redactSecrets(server.env) : undefined,
    headers: server.headers ? redactSecrets(server.headers) : undefined
  }));
}
