import type { Express } from "express";
import type { AgentScopeConfig } from "../config";
import { inspectConfigOverview } from "../configOverview";
import {
  inspectGrokSessionReplay,
  inspectGrokSessions,
  validateGrokSessionReplayRequest
} from "../grokSessions";
import { runHeadlessCommand, validateHeadlessRunRequest } from "../headlessRun";
import { inspectHooksPlugins } from "../hooksPlugins";
import { inspectMemory, previewMemoryContent } from "../memory";
import type { AgentScopeRuntime } from "../runtime";
import { runDoctor } from "../setupDoctor";
import { inspectSkillsAgents, previewSkillContent } from "../skillsAgents";
import {
  AGENTSCOPE_HTTP_SCHEMA_VERSION,
  httpError,
  validateLoadSessionRequest
} from "./httpSchemas";

export function registerHealthRoutes(
  app: Express,
  runtime: AgentScopeRuntime,
  config: AgentScopeConfig
): void {
  app.get("/health", (_request, response) => {
    const state = runtime.state();
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      ok: state.connection !== "error",
      name: "AgentScope",
      connection: state.connection,
      grokConnected: state.connection === "connected",
      session: state.session,
      acp: state.acp,
      release: state.release,
      localOnly: state.localOnly,
      debugRaw: state.debugRaw,
      errors: state.errors,
      diagnostics: runtime.diagnostics()
    });
  });

  app.get("/api/session", (_request, response) => {
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      session: runtime.state().session
    });
  });

  app.get("/api/mcp", (_request, response) => {
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      servers: runtime.mcpServers()
    });
  });

  app.get("/api/memory", (_request, response) => {
    response.json(inspectMemory(config));
  });

  app.post("/api/memory/preview", (request, response) => {
    const body = request.body as unknown;
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "itemId") ||
      typeof (body as { itemId?: unknown }).itemId !== "string" ||
      !(body as { itemId: string }).itemId.trim()
    ) {
      response.status(400).json(httpError("HTTP_REQUEST_INVALID", "Memory preview requires an itemId."));
      return;
    }

    const preview = previewMemoryContent(config, (body as { itemId: string }).itemId);
    if (!preview) {
      response.status(404).json(httpError("HTTP_REQUEST_INVALID", "Memory preview is unavailable."));
      return;
    }
    response.json(preview);
  });

  app.get("/api/hooks-plugins", (_request, response) => {
    response.json(inspectHooksPlugins(config));
  });

  app.get("/api/config-overview", (_request, response) => {
    response.json(inspectConfigOverview(config));
  });

  app.post("/api/headless/run", async (request, response) => {
    const parsed = validateHeadlessRunRequest(request.body);
    if (!parsed.ok) {
      response.status(400).json(httpError("HTTP_REQUEST_INVALID", parsed.error));
      return;
    }

    const result = await runHeadlessCommand(config, parsed.options);
    if (!result.ok) {
      response.status(result.status).json(httpError("HTTP_REQUEST_INVALID", result.error));
      return;
    }
    response.json(result.response);
  });

  app.get("/api/skills-agents", (_request, response) => {
    response.json(inspectSkillsAgents(config));
  });

  app.post("/api/skills-agents/skill-preview", (request, response) => {
    const body = request.body as unknown;
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "skillId") ||
      typeof (body as { skillId?: unknown }).skillId !== "string" ||
      !(body as { skillId: string }).skillId.trim()
    ) {
      response.status(400).json(httpError("HTTP_REQUEST_INVALID", "Skill preview requires a skillId."));
      return;
    }

    const preview = previewSkillContent(config, (body as { skillId: string }).skillId);
    if (!preview) {
      response.status(404).json(httpError("HTTP_REQUEST_INVALID", "Skill preview is unavailable."));
      return;
    }
    response.json(preview);
  });

  app.get("/api/local-state", (_request, response) => {
    const snapshot = runtime.localStateSnapshot();
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      enabled: runtime.localStateEnabled(),
      state: snapshot.state,
      warnings: snapshot.warnings
    });
  });

  app.get("/api/grok-sessions", (_request, response) => {
    response.json(inspectGrokSessions(config));
  });

  app.post("/api/grok-sessions/replay", (request, response) => {
    const parsed = validateGrokSessionReplayRequest(request.body);
    if (!parsed.ok) {
      response.status(400).json(httpError("HTTP_REQUEST_INVALID", parsed.error));
      return;
    }

    const replay = inspectGrokSessionReplay(config, parsed.sessionKey);
    if (!replay) {
      response.status(404).json(httpError("HTTP_REQUEST_INVALID", "Grok session replay is unavailable."));
      return;
    }
    response.json(replay);
  });

  app.get("/api/doctor", async (_request, response) => {
    const state = runtime.state();
    response.json(await runDoctor(process.env, {
      acpMetadata: state.acp,
      config,
      checkProcess: false,
      checkServerPort: false,
      cwd: process.cwd()
    }));
  });

  app.get("/api/diagnostics", (_request, response) => {
    response.json(runtime.diagnostics());
  });

  app.delete("/api/local-state", (_request, response) => {
    runtime.deleteLocalState();
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      ok: true
    });
  });

  app.delete("/api/local-state/history", (_request, response) => {
    const snapshot = runtime.clearLocalStateHistory();
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      ok: true,
      state: snapshot.state,
      warnings: snapshot.warnings
    });
  });

  app.post("/api/session/load", async (request, response) => {
    const parsed = validateLoadSessionRequest(request.body);
    if (!parsed.ok) {
      response.status(400).json(httpError("HTTP_REQUEST_INVALID", parsed.error));
      return;
    }

    await runtime.loadSession(parsed.value.sessionId);
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      session: runtime.state().session
    });
  });
}
