import type { AgentScopeEvent, AgentScopeState, ErrorEvent, SessionMetadata } from "../src/lib/events";
import { makeEventId } from "../src/lib/events";
import { AcpClient } from "./acp/AcpClient";
import type { McpServerConfig } from "./acp/AcpTypes";
import type { AgentScopeConfig } from "./config";

type RuntimeListener = (event: AgentScopeEvent) => void;

export class AgentScopeRuntime {
  private acp: AcpClient | null = null;
  private listeners = new Set<RuntimeListener>();
  private errors: string[] = [];
  private session: SessionMetadata;
  private promptRunning = false;
  private connection: AgentScopeState["connection"] = "idle";

  constructor(private readonly config: AgentScopeConfig) {
    this.session = {
      sessionId: null,
      workspace: config.workspace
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
    return {
      connection: this.connection,
      promptStatus: this.promptRunning ? "running" : "idle",
      session: this.session,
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

  async prompt(text: string): Promise<void> {
    if (!this.acp || !this.session.sessionId) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true);
      return;
    }

    this.promptRunning = true;
    try {
      await this.acp.prompt(this.session.sessionId, text);
    } catch (error) {
      this.recordError((error as Error).message, "PROMPT_FAILED", true);
    } finally {
      this.promptRunning = false;
    }
  }

  async resetSession(): Promise<void> {
    if (!this.acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true);
      return;
    }

    try {
      await this.acp.newSession(this.config.workspace, this.config.mcpServers);
    } catch (error) {
      this.recordError((error as Error).message, "SESSION_RESET_FAILED", true);
    }
  }

  async loadSession(sessionId: string): Promise<void> {
    if (!sessionId.trim()) {
      this.recordError("Session ID is required.", "SESSION_ID_REQUIRED", true);
      return;
    }

    if (!this.acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true);
      return;
    }

    try {
      await this.acp.loadSession(
        sessionId.trim(),
        this.config.workspace,
        this.config.mcpServers
      );
    } catch (error) {
      this.recordError((error as Error).message, "SESSION_LOAD_FAILED", true);
    }
  }

  async permissionDecision(
    requestId: string | number,
    decision: "approved" | "denied"
  ): Promise<void> {
    if (!this.acp) {
      this.recordError("Grok is not connected yet.", "GROK_NOT_CONNECTED", true);
      return;
    }

    await this.acp.sendPermissionDecision(requestId, decision);
  }

  reportClientError(message: string, code = "CLIENT_MESSAGE_INVALID"): void {
    this.recordError(message, code, true);
  }

  mcpServers(): McpServerConfig[] {
    return this.config.mcpServers;
  }

  dispose(): void {
    this.acp?.dispose();
  }

  private handleAcpEvent(event: AgentScopeEvent): void {
    if (event.type === "session_ready") {
      this.session = event.session;
      this.connection = "connected";
    }
    if (event.type === "error") {
      this.errors.push(event.message);
      this.connection = "error";
    }
    this.emit(event);
  }

  private recordError(message: string, code: string, recoverable: boolean): void {
    this.errors.push(message);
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

  private emit(event: AgentScopeEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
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
