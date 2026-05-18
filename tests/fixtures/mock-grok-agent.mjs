import readline from "node:readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

const sessionId = "mock-session-001";

rl.on("line", (line) => {
  if (!line.trim()) {
    return;
  }

  const message = JSON.parse(line);
  switch (message.method) {
    case "initialize":
      respond(message.id, {
        protocolVersion: "1",
        serverInfo: { name: "mock-grok-agent", version: "0.0.0" }
      });
      break;
    case "session/new":
      respond(message.id, { sessionId });
      break;
    case "session/load":
      respond(message.id, { sessionId: message.params?.sessionId ?? sessionId });
      break;
    case "session/prompt":
      emitUpdate("agent_thought_chunk", { content: { text: "Inspecting repository context. " } });
      emitUpdate("tool_call", {
        name: "x.ai/fs/list",
        arguments: { path: "." },
        status: "completed"
      });
      emitUpdate("plan", {
        entries: [
          { id: "1", text: "Read repository structure", status: "done" },
          { id: "2", text: "Summarize architecture", status: "in_progress" }
        ]
      });
      emitUpdate("agent_message_chunk", {
        content: {
          text: "AgentScope is wired to stream mocked Grok Build ACP events."
        }
      });
      respond(message.id, { ok: true });
      break;
    default:
      respond(message.id, { ok: true });
  }
});

function emitUpdate(type, update) {
  write({
    jsonrpc: "2.0",
    method: "session/update",
    params: {
      sessionId,
      update: {
        type,
        ...update
      }
    }
  });
}

function respond(id, result) {
  write({ jsonrpc: "2.0", id, result });
}

function write(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}
