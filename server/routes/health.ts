import type { Express } from "express";
import type { AgentScopeConfig } from "../config";
import { inspectHooksPlugins } from "../hooksPlugins";
import { inspectMemory } from "../memory";
import type { AgentScopeRuntime } from "../runtime";
import { runDoctor } from "../setupDoctor";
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
      localOnly: state.localOnly,
      debugRaw: state.debugRaw,
      errors: state.errors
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

  app.get("/api/hooks-plugins", (_request, response) => {
    response.json(inspectHooksPlugins(config));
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

  app.delete("/api/local-state", (_request, response) => {
    runtime.deleteLocalState();
    response.json({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      ok: true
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
