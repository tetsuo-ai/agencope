import { createApp } from "./app";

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
export { createApp };
