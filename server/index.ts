import { createApp } from "./app";
import type { AgentScopeConfig } from "./config";
import type { AgentScopeRuntime } from "./runtime";
import type { WebSocketServer, WebSocket } from "ws";

type CreatedApp = ReturnType<typeof createApp>;
type ExitFn = (code?: number) => never;
type SignalTarget = Pick<NodeJS.Process, "on">;

interface ShutdownOptions {
  webSocketServer?: WebSocketServer;
  timeoutMs?: number;
}

export function handleServerError(
  error: NodeJS.ErrnoException,
  config: AgentScopeConfig,
  exit: ExitFn = process.exit
): void {
  if (error.code === "EADDRINUSE") {
    console.error(
      `AgentScope server could not bind http://${config.host}:${config.port}. ` +
        "Another process is already using that port. Stop it or set AGENTSCOPE_PORT."
    );
    exit(1);
  }

  throw error;
}

export function shutdownServer(
  server: CreatedApp["server"],
  runtime: AgentScopeRuntime,
  exit: ExitFn = process.exit,
  options: ShutdownOptions = {}
): void {
  void gracefulShutdownServer(server, runtime, options)
    .then(() => exit(0))
    .catch((error) => {
      console.error(`AgentScope shutdown failed: ${(error as Error).message}`);
      exit(1);
    });
}

export async function gracefulShutdownServer(
  server: CreatedApp["server"],
  runtime: Pick<AgentScopeRuntime, "dispose">,
  options: ShutdownOptions = {}
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const forceTimer = setTimeout(() => {
    options.webSocketServer?.clients.forEach((client) => {
      if (client.readyState !== client.CLOSED) {
        client.terminate();
      }
    });
    server.closeAllConnections();
  }, timeoutMs);
  forceTimer.unref?.();

  try {
    const websocketClosed = closeWebSocketServer(options.webSocketServer);
    runtime.dispose();
    await Promise.all([websocketClosed, closeHttpServer(server)]);
  } finally {
    clearTimeout(forceTimer);
  }
}

export function startServer(
  created: CreatedApp = createApp(),
  signalTarget: SignalTarget = process,
  exit: ExitFn = process.exit
): CreatedApp {
  const { server, runtime, config } = created;

  server.on("error", (error: NodeJS.ErrnoException) => {
    handleServerError(error, config, exit);
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `AgentScope server listening on http://${config.host}:${config.port}`
    );
    void runtime.start();
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    shutdownServer(server, runtime, exit, {
      webSocketServer: created.webSocketServer
    });
  };

  signalTarget.on("SIGINT", shutdown);
  signalTarget.on("SIGTERM", shutdown);

  return created;
}

const { app, server, runtime } =
  /* v8 ignore next -- The entrypoint side-effect path is covered by child-process integration tests; importing it in Vitest would register real process signal handlers. */
  process.env.NODE_ENV !== "test" ? startServer() : createApp();

export { app, server, runtime };
export { createApp };

function closeWebSocketServer(webSocketServer: WebSocketServer | undefined): Promise<void> {
  if (!webSocketServer) {
    return Promise.resolve();
  }

  for (const client of webSocketServer.clients) {
    closeWebSocketClient(client);
  }

  return new Promise((resolve, reject) => {
    webSocketServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function closeWebSocketClient(client: WebSocket): void {
  if (client.readyState === client.OPEN) {
    client.close(1001, "AgentScope is shutting down.");
    return;
  }
  if (client.readyState !== client.CLOSED) {
    client.terminate();
  }
}

function closeHttpServer(server: CreatedApp["server"]): Promise<void> {
  if (!server.listening) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}
