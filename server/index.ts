import http from "node:http";
import express from "express";
import { loadConfig } from "./config";
import { registerHealthRoutes } from "./routes/health";
import { registerWebSocket } from "./routes/websocket";
import { AgentScopeRuntime } from "./runtime";

export function createApp() {
  const config = loadConfig();
  const app = express();
  const server = http.createServer(app);
  const runtime = new AgentScopeRuntime(config);

  app.use(express.json({ limit: "128kb" }));
  registerHealthRoutes(app, runtime);
  registerWebSocket(server, runtime, config);

  return { app, server, runtime, config };
}

const { app, server, runtime, config } = createApp();

if (process.env.NODE_ENV !== "test") {
  void runtime.start();
  server.listen(config.port, config.host, () => {
    console.log(
      `AgentScope server listening on http://${config.host}:${config.port}`
    );
  });

  const shutdown = () => {
    runtime.dispose();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

export { app, server, runtime };
