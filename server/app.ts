import http from "node:http";
import express, { type RequestHandler } from "express";
import { isAllowedOrigin, loadConfig, type AgentScopeConfig } from "./config";
import { registerHealthRoutes } from "./routes/health";
import { AGENTSCOPE_HTTP_SCHEMA_VERSION, jsonBodyErrorHandler } from "./routes/httpSchemas";
import { registerWebSocket } from "./routes/websocket";
import { AgentScopeRuntime } from "./runtime";
import { AGENTSCOPE_HTTP_JSON_LIMIT_BYTES, securityHeaders } from "../src/lib/security";

export function createApp(config: AgentScopeConfig = loadConfig()) {
  const app = express();
  const server = http.createServer(app);
  const runtime = new AgentScopeRuntime(config);

  app.use(localSecurityHeaders());
  app.use(localHttpCors(config));
  app.use(express.json({ limit: AGENTSCOPE_HTTP_JSON_LIMIT_BYTES }));
  app.use(jsonBodyErrorHandler);
  registerHealthRoutes(app, runtime, config);
  const webSocketServer = registerWebSocket(server, runtime, config);

  return { app, server, runtime, config, webSocketServer };
}

export function localSecurityHeaders(): RequestHandler {
  const headers = securityHeaders();
  return (_request, response, next) => {
    for (const [name, value] of Object.entries(headers)) {
      response.setHeader(name, value);
    }
    next();
  };
}

export function localHttpCors(config: AgentScopeConfig): RequestHandler {
  return (request, response, next) => {
    const origin = request.headers.origin;
    if (!isAllowedOrigin(origin, config.allowedOrigins)) {
      response.status(403).json({
        schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
        error: {
          code: "HTTP_ORIGIN_FORBIDDEN",
          message: "Only localhost browser origins may call the AgentScope bridge."
        }
      });
      return;
    }

    if (origin) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
      response.setHeader("Access-Control-Allow-Headers", "content-type");
      response.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    }

    if (request.method === "OPTIONS") {
      response.status(204).end();
      return;
    }

    next();
  };
}
