import type {
  AgentScopeEvent,
  AgentScopeEventSource,
  AgentScopeState,
  ErrorEvent,
  SessionMetadata
} from "../src/lib/events";
import { makeEventId } from "../src/lib/events";
import {
  AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
  type AgentScopeDiagnosticsSnapshot
} from "../src/lib/observability";
import { AcpClient } from "./acp/AcpClient";
import type { McpServerConfig } from "./acp/AcpTypes";
import type { AgentScopeConfig } from "./config";
import { redactSecrets } from "./config";
import { LocalStateStore, type LocalStateResult } from "./localState";
import { createReleaseMetadata } from "./release";

type RuntimeListener = (event: AgentScopeEvent) => void;

export interface RuntimeActionContext {
  clientId?: string;
  correlationId?: string;
  parentId?: string;
}

export class AgentScopeRuntime {
  private acp: AcpClient | null = null;
  private listeners = new Set<RuntimeListener>();
  private errors: string[] = [];
  private session: SessionMetadata;
  private promptRunning = false;
  private connection: AgentScopeState["connection"] = "idle";
  private eventSequence = 0;
  private activeActionContext: RuntimeActionContext | null = null;
  private readonly localState: LocalStateStore;
  private readonly startedAt = new Date().toISOString();
  private activeClients = 0;
  private rejectedMessages = 0;
  private droppedMessages = 0;
  private reconnectAttempts = 0;

  constructor(private readonly config: AgentScopeConfig) {
    this.localState = new LocalStateStore({
      workspace: config.workspace,
      enabled: config.enableLocalState && config.workspaceExists
    });
    this.session = {
      sessionId: null,
      workspace: config.workspace,
      model: config.model
    };

    if (!config.workspaceExists) {
      this.recordError(
        `Workspace does not exist: ${config.workspace}`,
        "WORKSPACE_MISSING",
        false
      );
    }

    if (config.yoloWarning) {
      this.recordError(
        "`--yolo` was found in AGENTSCOPE_GROK_ARGS. AgentScope does not enable it by default.",
        "YOLO_WARNING",
        true
      );
    }
  }

  state(): AgentScopeState {
    const acp = this.acp?.negotiation() ?? null;
    return {
      connection: this.connection,
      promptStatus: this.promptRunning ? "running" : "idle",
      session: this.session,
      acp,
      release: createReleaseMetadata(this.config, acp),
      debugRaw: this.config.debugRaw,
      localOnly: this.config.host === "127.0.0.1",
      yoloWarning: this.config.yoloWarning,
      errors: [...this.errors]
    };
  }

  async start(): Promise<void> {
    if (!this.config.workspaceExists) {
      this.connection = "error";
      return;
    }

    this.connection = "connecting";
    try {
      this.acp = new AcpClient({ config: this.config });
      this.acp.onUpdate((event) => this.handleAcpEvent(event));
      await this.acp.initialize();
      await this.acp.authenticate();
      await this.acp.createOrLoadSession({
        cwd: this.config.workspace,
        sessionId: this.config.sessionId,
        mcpServers: this.config.mcpServers
      });
      this.connection = "connected";
    } catch (error) {
      this.connection = "error";
      this.recordError(
        setupErrorMessage(error),
        "GROK_SETUP_ERROR",
        true
      );
    }
  }

  onEvent(listener: RuntimeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async prompt(text: string, context: RuntimeActionContext = {}): Promise<void> {
    const acp = this.acp;
    const sessionId = this.session.sessionId;
    if (!acp || !sessionId) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true, context);
      return;
    }
    if (this.promptRunning) {
      this.recordError(
        "A prompt is already running. Stop it before sending another prompt.",
        "PROMPT_ALREADY_RUNNING",
        true,
        context
      );
      return;
    }

    this.promptRunning = true;
    try {
      await this.withActionContext(contextWithCorrelation(context, "prompt"), () =>
        acp.prompt(sessionId, text)
      );
    } catch (error) {
      const message = (error as Error).message;
      this.recordError(
        message,
        message === "Prompt cancelled by user." ? "PROMPT_CANCELLED" : "PROMPT_FAILED",
        true,
        context
      );
    } finally {
      this.promptRunning = false;
    }
  }

  cancelPrompt(context: RuntimeActionContext = {}): void {
    if (!this.promptRunning || !this.acp?.cancelPrompt()) {
      this.recordError("No prompt is currently running.", "PROMPT_NOT_RUNNING", true, context);
      return;
    }
    this.promptRunning = false;
  }

  async resetSession(context: RuntimeActionContext = {}): Promise<void> {
    const acp = this.acp;
    if (!acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true, context);
      return;
    }

    try {
      await this.withActionContext(contextWithCorrelation(context, "session"), () =>
        acp.newSession(this.config.workspace, this.config.mcpServers)
      );
    } catch (error) {
      this.recordError((error as Error).message, "SESSION_RESET_FAILED", true, context);
    }
  }

  async loadSession(sessionId: string, context: RuntimeActionContext = {}): Promise<void> {
    if (!sessionId.trim()) {
      this.recordError("Session ID is required.", "SESSION_ID_REQUIRED", true, context);
      return;
    }

    const acp = this.acp;
    if (!acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true, context);
      return;
    }

    try {
      await this.withActionContext(contextWithCorrelation(context, "session"), () =>
        acp.loadSession(
          sessionId.trim(),
          this.config.workspace,
          this.config.mcpServers
        )
      );
    } catch (error) {
      this.recordError((error as Error).message, "SESSION_LOAD_FAILED", true, context);
    }
  }

  async permissionDecision(
    requestId: string | number,
    decision: "approved" | "denied",
    context: RuntimeActionContext = {}
  ): Promise<void> {
    const acp = this.acp;
    if (!acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true, context);
      return;
    }

    await this.withActionContext(contextWithCorrelation(context, "permission"), () =>
      acp.sendPermissionDecision(requestId, decision)
    );
  }

  reportClientError(
    message: string,
    code = "CLIENT_MESSAGE_INVALID",
    context: RuntimeActionContext = {}
  ): void {
    this.recordError(message, code, true, context);
  }

  mcpServers(): McpServerConfig[] {
    return this.config.mcpServers;
  }

  diagnostics(): AgentScopeDiagnosticsSnapshot {
    const state = this.state();
    return {
      schemaVersion: AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      startedAt: this.startedAt,
      process: {
        connection: state.connection,
        promptStatus: state.promptStatus,
        sessionId: state.session.sessionId,
        eventSequence: this.eventSequence,
        errorCount: this.errors.length,
        reconnectAttempts: this.reconnectAttempts
      },
      websocket: {
        activeClients: this.activeClients,
        listenerCount: this.listeners.size,
        rejectedMessages: this.rejectedMessages,
        droppedMessages: this.droppedMessages
      },
      http: {
        localOnly: state.localOnly,
        debugRaw: state.debugRaw
      },
      localState: {
        enabled: this.localState.enabled()
      }
    };
  }

  clientConnected(): void {
    this.activeClients += 1;
  }

  clientDisconnected(): void {
    this.activeClients = Math.max(0, this.activeClients - 1);
  }

  recordRejectedClientMessage(): void {
    this.rejectedMessages += 1;
  }

  recordDroppedMessage(): void {
    this.droppedMessages += 1;
  }

  localStateEnabled(): boolean {
    return this.localState.enabled();
  }

  localStateSnapshot(): LocalStateResult {
    return this.localState.load();
  }

  deleteLocalState(): void {
    this.localState.deleteAll();
  }

  dispose(): void {
    this.acp?.dispose();
  }

  private handleAcpEvent(event: AgentScopeEvent): void {
    const enriched = this.enrichEvent(event, "acp");
    if (enriched.type === "session_ready") {
      this.session = enriched.session;
      this.connection = "connected";
      this.persistLocalSession(enriched.session);
    }
    if (enriched.type === "error") {
      this.errors.push(enriched.message);
      this.connection = "error";
    }
    this.emit(enriched);
  }

  private recordError(
    message: string,
    code: string,
    recoverable: boolean,
    context: RuntimeActionContext = {}
  ): void {
    const safeMessage = redactSecrets(message);
    this.errors.push(safeMessage);
    const event: ErrorEvent = {
      id: makeEventId("error"),
      type: "error",
      timestamp: new Date().toISOString(),
      message: safeMessage,
      code,
      recoverable
    };
    this.emit(this.enrichEvent(event, "runtime", context));
  }

  private emit(event: AgentScopeEvent): void {
    this.persistLocalEvent(event);
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private enrichEvent(
    event: AgentScopeEvent,
    source: AgentScopeEventSource,
    context: RuntimeActionContext = this.activeActionContext ?? {}
  ): AgentScopeEvent {
    return {
      ...event,
      sequence: this.nextSequence(),
      correlationId: event.correlationId ?? context.correlationId,
      parentId: event.parentId ?? context.parentId,
      targetClientId: event.targetClientId ?? context.clientId,
      source: event.source ?? source
    };
  }

  private async withActionContext<T>(
    context: RuntimeActionContext,
    action: () => Promise<T>
  ): Promise<T> {
    const previous = this.activeActionContext;
    this.activeActionContext = context;
    try {
      return await action();
    } finally {
      this.activeActionContext = previous;
    }
  }

  private nextSequence(): number {
    this.eventSequence += 1;
    return this.eventSequence;
  }

  private persistLocalSession(session: SessionMetadata): void {
    try {
      this.localState.recordSession(session);
    } catch (error) {
      this.errors.push(`Local state session write failed: ${(error as Error).message}`);
    }
  }

  private persistLocalEvent(event: AgentScopeEvent): void {
    try {
      this.localState.recordEvent(event);
    } catch (error) {
      this.errors.push(`Local state event write failed: ${(error as Error).message}`);
    }
  }
}

function contextWithCorrelation(
  context: RuntimeActionContext,
  prefix: string
): RuntimeActionContext {
  return {
    ...context,
    correlationId: context.correlationId ?? makeEventId(prefix)
  };
}

export function setupErrorMessage(error: unknown): string {
  const message = (error as Error).message;
  if (/ENOENT|not found|spawn/i.test(message)) {
    return "Could not start Grok Build. Install Grok, ensure it is on PATH, or set AGENTSCOPE_GROK_BIN.";
  }
  if (/auth|unauthorized|login/i.test(message)) {
    return "Grok authentication failed. Run Grok locally and complete authentication before starting AgentScope.";
  }
  return message || "Could not start Grok Build.";
}
