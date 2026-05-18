import type { Express } from "express";
import type { AgentScopeRuntime } from "../runtime";

export function registerHealthRoutes(app: Express, runtime: AgentScopeRuntime): void {
  app.get("/health", (_request, response) => {
    const state = runtime.state();
    response.json({
      ok: state.connection !== "error",
      name: "AgentScope",
      connection: state.connection,
      grokConnected: state.connection === "connected",
      session: state.session,
      localOnly: state.localOnly,
      debugRaw: state.debugRaw,
      errors: state.errors
    });
  });

  app.get("/api/session", (_request, response) => {
    response.json(runtime.state().session);
  });

  app.get("/api/mcp", (_request, response) => {
    response.json({ servers: runtime.mcpServers() });
  });

  app.post("/api/session/load", async (request, response) => {
    const sessionId =
      typeof request.body?.sessionId === "string" ? request.body.sessionId : "";
    await runtime.loadSession(sessionId);
    response.json(runtime.state().session);
  });
}
