import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { connectAgentScope, type AgentScopeClientHandlers } from "../../src/lib/client";
import type { AgentScopeEvent, AgentScopeState } from "../../src/lib/events";

const client = vi.hoisted(() => ({
  handlers: undefined as AgentScopeClientHandlers | undefined,
  send: vi.fn(),
  close: vi.fn()
}));

vi.mock("../../src/lib/client", () => ({
  connectAgentScope: vi.fn((handlers: AgentScopeClientHandlers) => {
    client.handlers = handlers;
    return {
      send: client.send,
      close: client.close
    };
  })
}));

describe("App", () => {
  beforeEach(() => {
    client.handlers = undefined;
    client.send.mockReset();
    client.close.mockReset();
    vi.mocked(connectAgentScope).mockClear();
  });

  it("renders server snapshots and sends prompt text", () => {
    render(<App />);
    emitState(connectedState());

    expect(screen.getByRole("heading", { name: /Grok Build ACP cockpit/i })).toBeInTheDocument();
    expect(screen.getAllByText("connected")[0]).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "Say hello." }
    });
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));

    expect(client.send).toHaveBeenCalledWith({ type: "prompt", text: "Say hello." });
  });

  it("renders streamed messages, thoughts, tools, plans, permissions, and errors", () => {
    render(<App />);
    emitState(connectedState({ debugRaw: true }));

    emitEvent({
      id: "m1",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "Visible answer"
    });
    emitEvent({
      id: "t1",
      type: "agent_thought_chunk",
      timestamp: new Date().toISOString(),
      text: "Visible thought"
    });
    emitEvent({
      id: "tool1",
      type: "tool_call",
      timestamp: new Date().toISOString(),
      name: "x.ai/fs/read_file",
      status: "completed",
      risk: "read"
    });
    emitEvent({
      id: "p1",
      type: "plan_updated",
      timestamp: new Date().toISOString(),
      entries: [{ id: "1", text: "Inspect repo", status: "done" }]
    });
    emitEvent({
      id: "perm1",
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: "r1",
      method: "x.ai/terminal/create",
      status: "unsupported",
      summary: "Request blocked",
      workspace: "/repo",
      risk: "execute"
    });
    emitEvent({
      id: "e1",
      type: "error",
      timestamp: new Date().toISOString(),
      message: "Recoverable test error",
      recoverable: true
    });

    expect(screen.getByText("Visible answer")).toBeInTheDocument();
    expect(screen.getByText("Visible thought")).toBeInTheDocument();
    expect(screen.getByText("x.ai/fs/read_file")).toBeInTheDocument();
    expect(screen.getByText("Inspect repo")).toBeInTheDocument();
    expect(screen.getByText("Request blocked")).toBeInTheDocument();
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();
    expect(screen.getByText("raw allowed")).toBeInTheDocument();
  });

  it("sends session load commands and records WebSocket close errors", () => {
    render(<App />);
    emitState(connectedState());

    fireEvent.change(screen.getByLabelText(/load session id/i), {
      target: { value: "existing-session" }
    });
    fireEvent.click(screen.getByRole("button", { name: /^load$/i }));

    expect(client.send).toHaveBeenCalledWith({
      type: "loadSession",
      sessionId: "existing-session"
    });

    act(() => client.handlers?.onClose?.());
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();
  });

  it("reconnects after WebSocket close and accepts the next snapshot", () => {
    vi.useFakeTimers();
    render(<App />);
    emitState(connectedState());

    act(() => client.handlers?.onClose?.());
    expect(connectAgentScope).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(connectAgentScope).toHaveBeenCalledTimes(2);

    emitState(connectedState({
      session: { sessionId: "reconnected-session", workspace: "/repo" }
    }));
    expect(screen.getByText("reconnected-session")).toBeInTheDocument();
    vi.useRealTimers();
  });
});

function emitState(state: AgentScopeState): void {
  act(() => client.handlers?.onState(state));
}

function emitEvent(event: AgentScopeEvent): void {
  act(() => client.handlers?.onEvent(event));
}

function connectedState(overrides: Partial<AgentScopeState> = {}): AgentScopeState {
  return {
    connection: "connected",
    promptStatus: "idle",
    session: {
      sessionId: "session-1",
      workspace: "/repo",
      createdAt: new Date().toISOString()
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: [],
    ...overrides
  };
}
