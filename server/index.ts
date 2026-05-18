import http from "node:http";
import express from "express";
import { loadConfig } from "./config";
import { registerHealthRoutes } from "./routes/health";
import { registerWebSocket } from "./routes/websocket";
import { AgentScopeRuntime } from "./runtime";
import type { AgentScopeConfig } from "./config";

export function createApp(config: AgentScopeConfig = loadConfig()) {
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
  server.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `AgentScope server could not bind http://${config.host}:${config.port}. ` +
          "Another process is already using that port. Stop it or set AGENTSCOPE_PORT."
      );
      process.exit(1);
    }

    throw error;
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `AgentScope server listening on http://${config.host}:${config.port}`
    );
    void runtime.start();
  });

  const shutdown = () => {
    runtime.dispose();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

export { app, server, runtime };
