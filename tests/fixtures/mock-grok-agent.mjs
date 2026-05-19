import readline from "node:readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

const sessionId = "mock-session-001";
const mode = process.env.AGENTSCOPE_FAKE_GROK_MODE ?? "normal";

if (mode === "exit") {
  process.exit(42);
}

rl.on("line", (line) => {
  if (!line.trim()) {
    return;
  }

  const message = JSON.parse(line);
  if (!message.method) {
    return;
  }

  switch (message.method) {
    case "initialize":
      if (mode === "hang-initialize") {
        return;
      }
      if (mode === "initialize-error") {
        respondError(message.id, -32000, "initialize failed");
        return;
      }
      if (mode === "initialize-auth-error") {
        respondError(message.id, -32000, "unauthorized login required");
        return;
      }
      respond(message.id, {
        protocolVersion: "1",
        serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
        capabilities: {
          session: true,
          streaming: true,
          permissions: true
        }
      });
      if (mode === "invalid-json") {
        process.stdout.write("not json\n");
      }
      if (mode === "unknown-response") {
        respond("skills-reload", { ok: true });
      }
      break;
    case "session/new":
      if (mode === "session-new-error") {
        respondError(message.id, -32001, "session new failed");
        return;
      }
      if (!message.params?.cwd || !Array.isArray(message.params?.mcpServers)) {
        respondError(message.id, -32602, "session new missing cwd or mcpServers");
        return;
      }
      respond(message.id, {
        sessionId,
        cwd: message.params.cwd,
        model: "grok-build"
      });
      break;
    case "session/load":
      if (mode === "session-load-error") {
        respondError(message.id, -32002, "session load failed");
        return;
      }
      respond(message.id, {
        sessionId: message.params?.sessionId ?? sessionId,
        cwd: message.params?.cwd,
        model: "grok-build"
      });
      break;
    case "session/prompt":
      if (mode === "prompt-error") {
        respondError(message.id, -32003, "prompt failed");
        return;
      }
      if (mode === "hang-prompt") {
        emitUpdate("agent_thought_chunk", { content: { text: "Waiting on a long prompt. " } });
        return;
      }
      if (mode === "known-permission-request") {
        write({
          jsonrpc: "2.0",
          id: "known-request-1",
          method: "permission/request",
          params: { toolName: "x.ai/fs/read_file" }
        });
      }
      if (mode === "permission-request" || promptText(message).includes("permission")) {
        write({
          jsonrpc: "2.0",
          id: "host-request-1",
          method: "x.ai/terminal/create",
          params: { command: "npm test" }
        });
      }
      if (mode === "session-update-variants") {
        emitUpdate("permission_request", {
          requestId: "update-permission-1",
          toolName: "x.ai/fs/write_file",
          reason: "needs approval"
        });
        emitUpdate("tool_call_update", {
          tool: "x.ai/terminal/run",
          status: "completed",
          output: "ok"
        });
        emitUpdate("git_diff", {
          target: "src/App.tsx",
          status: "completed",
          diff: "diff --git a/src/App.tsx b/src/App.tsx"
        });
        emitUpdate("error", {
          code: "SESSION_WARNING",
          message: "recoverable warning",
          recoverable: true
        });
        emitUpdate("available_commands_update", {
          availableCommands: [
            { name: "flush", description: "Flush memory" },
            { name: "dream", description: "Consolidate memory" }
          ]
        });
        write({
          jsonrpc: "2.0",
          method: "x.ai/session_notification",
          params: {
            sessionId,
            notification: {
              type: "turn_complete",
              message: "Turn complete"
            }
          }
        });
      }
      if (mode === "all-events") {
        emitAllEventFixtures();
        respond(message.id, { ok: true });
        return;
      }
      emitUpdate("agent_thought_chunk", { content: { text: "Inspecting repository context. " } });
      emitUpdate("tool_call", {
        tool: "x.ai/fs/list",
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
        sessionUpdate: type,
        ...update
      }
    }
  });
}

function emitAllEventFixtures() {
  write({
    jsonrpc: "2.0",
    id: "known-all-events-1",
    method: "permission/request",
    params: { toolName: "x.ai/fs/read_file" }
  });
  write({
    jsonrpc: "2.0",
    id: "host-all-events-1",
    method: "x.ai/terminal/create",
    params: { command: "npm test" }
  });
  write({
    jsonrpc: "2.0",
    method: "telemetry/update",
    params: { status: "offline" }
  });
  emitUpdate("agent_thought_chunk", { content: { text: "Thinking through the fixture. " } });
  emitUpdate("tool_call", {
    tool: "x.ai/fs/list",
    arguments: { path: "." },
    status: "completed"
  });
  emitUpdate("hook_error", {
    hookName: "safe-shell",
    hookEvent: "PreToolUse",
    message: "hook stderr token=secret",
    output: { stderr: "token=secret" }
  });
  emitUpdate("memory_status", {
    enabled: true,
    message: "Memory fixture enabled."
  });
  emitUpdate("permission_request", {
    requestId: "update-permission-all-events",
    toolName: "x.ai/fs/write_file",
    reason: "needs deterministic approval"
  });
  emitUpdate("tool_call_update", {
    tool: "x.ai/terminal/run",
    status: "completed",
    output: "ok"
  });
  emitUpdate("git_diff", {
    target: "src/App.tsx",
    status: "completed",
    diff: "diff --git a/src/App.tsx b/src/App.tsx"
  });
  emitUpdate("plan", {
    entries: [
      { id: "1", text: "Emit all normalized fixtures", status: "done" }
    ]
  });
  emitUpdate("error", {
    code: "FIXTURE_WARNING",
    message: "recoverable fixture warning",
    recoverable: true
  });
  emitUpdate("available_commands_update", {
    availableCommands: [
      { name: "flush", description: "Flush memory" },
      { name: "dream", description: "Consolidate memory" }
    ]
  });
  write({
    jsonrpc: "2.0",
    method: "x.ai/session_notification",
    params: {
      sessionId,
      notification: {
        type: "turn_complete",
        message: "Fixture turn complete"
      }
    }
  });
  emitUpdate("agent_message_chunk", {
    content: {
      text: "All deterministic mock Grok event fixtures streamed."
    }
  });
}

function respond(id, result) {
  write({ jsonrpc: "2.0", id, result });
}

function respondError(id, code, message) {
  write({ jsonrpc: "2.0", id, error: { code, message } });
}

function promptText(message) {
  return String(
    message.params?.prompt
      ?.map((part) => part?.text ?? "")
      .join(" ")
      .toLowerCase() ?? ""
  );
}

function write(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}
