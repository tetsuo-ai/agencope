import http from "node:http";
import express from "express";
import { loadConfig, type AgentScopeConfig } from "./config";
import { registerHealthRoutes } from "./routes/health";
import { jsonBodyErrorHandler } from "./routes/httpSchemas";
import { registerWebSocket } from "./routes/websocket";
import { AgentScopeRuntime } from "./runtime";

export function createApp(config: AgentScopeConfig = loadConfig()) {
  const app = express();
  const server = http.createServer(app);
  const runtime = new AgentScopeRuntime(config);

  app.use(express.json({ limit: "128kb" }));
  app.use(jsonBodyErrorHandler);
  registerHealthRoutes(app, runtime);
  registerWebSocket(server, runtime, config);

  return { app, server, runtime, config };
}
