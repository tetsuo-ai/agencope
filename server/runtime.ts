import type {
  AgentScopeEvent,
  AgentScopeEventSource,
  AgentScopeState,
  ClientPromptAttachmentReference,
  ErrorEvent,
  ProcessLifecycleEvent,
  SessionMetadata,
  UserPromptEvent
} from "../src/lib/events";
import { makeEventId } from "../src/lib/events";
import {
  AGENTSCOPE_OBSERVABILITY_SCHEMA_VERSION,
  type AgentScopeDiagnosticsSnapshot
} from "../src/lib/observability";
import { AcpClient } from "./acp/AcpClient";
import type { AcpPromptPart, AcpPromptResult, McpServerConfig } from "./acp/AcpTypes";
import type { AgentScopeConfig } from "./config";
import { redactSecrets, sanitizeForDisplay } from "./config";
import { LocalStateStore, type LocalStateResult } from "./localState";
import { createReleaseMetadata } from "./release";

type RuntimeListener = (event: AgentScopeEvent) => void;

const PROMPT_QUEUE_POLICY: AgentScopeState["promptQueuePolicy"] = {
  mode: "reject-while-running",
  maxInFlight: 1,
  retry: "manual",
  reconnect: "restore-active-state"
};

const PROMPT_EVENT_TEXT_MAX_CHARS = 2000;
const PROMPT_EVENT_SUMMARY_MAX_CHARS = 140;

export interface RuntimeActionContext {
  clientId?: string;
  correlationId?: string;
  parentId?: string;
}

export interface RuntimePromptInput {
  text: string;
  parts?: AcpPromptPart[];
  attachments?: ClientPromptAttachmentReference[];
}

interface NormalizedRuntimePromptInput {
  text: string;
  parts: AcpPromptPart[];
  attachments?: ClientPromptAttachmentReference[];
}

export class AgentScopeRuntime {
  private acp: AcpClient | null = null;
  private listeners = new Set<RuntimeListener>();
  private errors: string[] = [];
  private session: SessionMetadata;
  private promptStatus: AgentScopeState["promptStatus"] = "idle";
  private connection: AgentScopeState["connection"] = "idle";
  private eventSequence = 0;
  private activeActionContext: RuntimeActionContext | null = null;
  private readonly localState: LocalStateStore;
  private readonly startedAt = new Date().toISOString();
  private activeClients = 0;
  private seenClientIds = new Set<string>();
  private rejectedMessages = 0;
  private droppedMessages = 0;
  private reconnectAttempts = 0;
  private disposed = false;
  private readonly backgroundPollers = new Set<NodeJS.Timeout>();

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
      promptStatus: this.promptStatus,
      session: this.session,
      acp,
      release: createReleaseMetadata(this.config, acp),
      promptQueuePolicy: PROMPT_QUEUE_POLICY,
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
    this.disposed = false;

    if (this.acp) {
      this.emitRuntimeLifecycle("restart", "Restarting Grok ACP process.");
      this.acp.dispose();
    }
    this.connection = "connecting";
    try {
      this.acp = new AcpClient({ config: this.config });
      this.acp.onUpdate((event) => this.handleAcpEvent(event));
      await this.acp.initialize();
      if (this.disposed) {
        return;
      }
      await this.acp.authenticate();
      if (this.disposed) {
        return;
      }
      await this.acp.createOrLoadSession({
        cwd: this.config.workspace,
        sessionId: this.config.sessionId,
        mcpServers: this.config.mcpServers
      });
      if (this.disposed) {
        return;
      }
      this.connection = "connected";
    } catch (error) {
      if (this.disposed) {
        this.connection = "disconnected";
        return;
      }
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

  async prompt(prompt: string | RuntimePromptInput, context: RuntimeActionContext = {}): Promise<void> {
    const acp = this.acp;
    const sessionId = this.session.sessionId;
    if (!acp || !sessionId) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true, context);
      return;
    }
    if (this.promptStatus === "running") {
      this.recordError(
        "A prompt is already running. Stop it before sending another prompt.",
        "PROMPT_ALREADY_RUNNING",
        true,
        context
      );
      return;
    }
    const input = normalizeRuntimePromptInput(prompt);
    if (!input) {
      this.promptStatus = "error";
      this.recordError("Prompt text is required.", "PROMPT_EMPTY", true, context);
      return;
    }
    if ((input.attachments?.length ?? 0) > 0) {
      this.promptStatus = "error";
      this.recordError(
        "Prompt attachments are not uploaded by AgentScope yet. Add @file references as prompt text instead.",
        "PROMPT_ATTACHMENTS_UNSUPPORTED",
        true,
        context
      );
      return;
    }

    const promptContext = contextWithCorrelation(context, "prompt");
    this.promptStatus = "running";
    this.emitUserPrompt(sessionId, input, promptContext);
    try {
      const result = await this.withActionContext(promptContext, () =>
        acp.prompt(sessionId, input.parts)
      );
      this.promptStatus = "complete";
      this.emitPromptResult(sessionId, "complete", result.summary, result, promptContext);
    } catch (error) {
      const message = (error as Error).message;
      const cancelled = message === "Prompt cancelled by user." || message === "Runtime shutting down.";
      this.promptStatus = "error";
      this.recordError(
        message,
        cancelled ? "PROMPT_CANCELLED" : "PROMPT_FAILED",
        true,
        promptContext
      );
      this.emitPromptResult(
        sessionId,
        cancelled ? "cancelled" : "error",
        message,
        undefined,
        promptContext
      );
    }
  }

  cancelPrompt(context: RuntimeActionContext = {}): void {
    if (this.promptStatus !== "running" || !this.acp?.cancelPrompt()) {
      this.recordError("No prompt is currently running.", "PROMPT_NOT_RUNNING", true, context);
      return;
    }
    this.promptStatus = "error";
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

  clientConnected(clientId?: string): void {
    this.activeClients += 1;
    if (!clientId) {
      return;
    }
    if (this.seenClientIds.has(clientId)) {
      this.reconnectAttempts += 1;
      this.emitRuntimeLifecycle("reconnect", "Browser client reconnected to the runtime.", {
        clientId,
        reconnectAttempts: this.reconnectAttempts
      });
    }
    this.seenClientIds.add(clientId);
  }

  clientDisconnected(_clientId?: string): void {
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

  clearLocalStateHistory(): LocalStateResult {
    return this.localState.clearHistory();
  }

  registerBackgroundPoller(poller: NodeJS.Timeout): () => void {
    if (this.disposed) {
      clearInterval(poller);
      clearTimeout(poller);
      return () => undefined;
    }
    this.backgroundPollers.add(poller);
    return () => {
      this.backgroundPollers.delete(poller);
      clearInterval(poller);
      clearTimeout(poller);
    };
  }

  deleteLocalState(): void {
    this.localState.deleteAll();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearBackgroundPollers();
    if (this.promptStatus === "running") {
      this.acp?.cancelPrompt("Runtime shutting down.");
    }
    this.acp?.dispose();
    this.acp = null;
    this.connection = "disconnected";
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

  private emitUserPrompt(
    sessionId: string,
    input: NormalizedRuntimePromptInput,
    context: RuntimeActionContext
  ): void {
    const text = promptEventText(input.text);
    const event: UserPromptEvent = {
      id: makeEventId("user-prompt"),
      type: "user_prompt",
      timestamp: new Date().toISOString(),
      sessionId,
      text,
      summary: promptEventSummary(
        text,
        input.parts.length,
        input.attachments?.length ?? 0
      ),
      partCount: input.parts.length,
      attachmentCount: input.attachments?.length ?? 0
    };
    this.emit(this.enrichEvent(event, "client", context));
  }

  private emitPromptResult(
    sessionId: string,
    status: "complete" | "cancelled" | "error",
    summary: string,
    result: AcpPromptResult | undefined,
    context: RuntimeActionContext
  ): void {
    this.emit(this.enrichEvent({
      id: makeEventId("prompt-result"),
      type: "prompt_result",
      timestamp: new Date().toISOString(),
      sessionId,
      requestId: result?.requestId,
      status,
      summary: redactSecrets(summary),
      result: this.config.debugRaw ? result?.result : undefined
    }, "runtime", context));
  }

  private emitRuntimeLifecycle(
    phase: ProcessLifecycleEvent["phase"],
    summary: string,
    details?: unknown
  ): void {
    this.emit(this.enrichEvent({
      id: makeEventId("process"),
      type: "process_lifecycle",
      timestamp: new Date().toISOString(),
      phase,
      summary: redactSecrets(summary),
      details: details === undefined ? undefined : sanitizeForDisplay(details)
    }, "runtime"));
  }

  private clearBackgroundPollers(): void {
    for (const poller of this.backgroundPollers) {
      clearInterval(poller);
      clearTimeout(poller);
    }
    this.backgroundPollers.clear();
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

function normalizeRuntimePromptInput(prompt: string | RuntimePromptInput): NormalizedRuntimePromptInput | null {
  if (typeof prompt === "string") {
    const text = prompt;
    return text.length > 0
      ? { text, parts: [{ type: "text", text }] }
      : null;
  }

  const parts = prompt.parts?.filter((part) => part.type === "text" && part.text.length > 0);
  const text = prompt.text.length > 0
    ? prompt.text
    : parts?.map((part) => part.text).join("\n") ?? "";
  if (text.length === 0 && (!parts || parts.length === 0)) {
    return null;
  }

  return {
    text,
    parts: parts && parts.length > 0 ? parts : [{ type: "text", text }],
    attachments: prompt.attachments
  };
}

function promptEventText(text: string): string {
  return compactPromptText(redactSecrets(text), PROMPT_EVENT_TEXT_MAX_CHARS);
}

function promptEventSummary(
  text: string,
  partCount: number,
  attachmentCount: number
): string {
  const partLabel = partCount === 1 ? "part" : "parts";
  const attachmentLabel = attachmentCount === 1 ? "attachment reference" : "attachment references";
  const attachmentSuffix = attachmentCount > 0
    ? `, ${attachmentCount} ${attachmentLabel}`
    : "";
  return `Submitted ${partCount} prompt ${partLabel}${attachmentSuffix}: ${compactPromptText(text, PROMPT_EVENT_SUMMARY_MAX_CHARS)}`;
}

function compactPromptText(text: string, maxChars: number): string {
  return text.length > maxChars
    ? `${text.slice(0, Math.max(0, maxChars - 3))}...`
    : text;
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
