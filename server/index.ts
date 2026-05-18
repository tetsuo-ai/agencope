import { createApp } from "./app";
import type { AgentScopeConfig } from "./config";
import type { AgentScopeRuntime } from "./runtime";

type CreatedApp = ReturnType<typeof createApp>;
type ExitFn = (code?: number) => never;
type SignalTarget = Pick<NodeJS.Process, "on">;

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
  exit: ExitFn = process.exit
): void {
  runtime.dispose();
  server.close(() => exit(0));
}

export function startServer(
  created: CreatedApp = createApp(),
  signalTarget: SignalTarget = process,
  exit: ExitFn = process.exit
): CreatedApp {
  const { server, runtime, config } = created;

  server.on("error", (error: NodeJS.ErrnoException) => {
    handleServerError(error, config);
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `AgentScope server listening on http://${config.host}:${config.port}`
    );
    void runtime.start();
  });

  const shutdown = () => {
    shutdownServer(server, runtime, exit);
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
