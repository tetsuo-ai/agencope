import express from "express";

const host = "127.0.0.1";
const port = Number(process.env.AGENTSCOPE_PORT ?? 5179);
const app = express();

app.get("/health", (_request, response) => {
  response.json({
    ok: true,
    name: "AgentScope",
    grokConnected: false,
    mode: "foundation"
  });
});

if (process.env.NODE_ENV !== "test") {
  app.listen(port, host, () => {
    console.log(`AgentScope server listening on http://${host}:${port}`);
  });
}

export { app };
