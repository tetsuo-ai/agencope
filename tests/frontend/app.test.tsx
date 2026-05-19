import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App, copySessionToClipboard } from "../../src/App";
import {
  AGENTSCOPE_BROWSER_STORAGE_KEY,
  AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION
} from "../../src/lib/browserStorage";
import { connectAgentScope, type AgentScopeClientHandlers } from "../../src/lib/client";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION, type AgentScopeEvent, type AgentScopeState } from "../../src/lib/events";
import { buildHeadlessCommand, defaultHeadlessOptions, summarizeHeadlessExit } from "../../src/lib/headlessLab";
import { createReplayBundle } from "../../src/lib/observability";
import type { DoctorReport } from "../../src/lib/setupDoctor";

const client = vi.hoisted(() => ({
  handlers: undefined as AgentScopeClientHandlers | undefined,
  send: vi.fn(),
  close: vi.fn()
}));

let testLocalStorage: ReturnType<typeof memoryLocalStorage>;

vi.mock("../../src/lib/client", () => ({
  connectAgentScope: vi.fn((handlers: AgentScopeClientHandlers) => {
    client.handlers = handlers;
    return {
      send: client.send,
      close: client.close
    };
  }),
  httpApiUrl: vi.fn((path: string) => path)
}));

describe("App", () => {
  beforeEach(() => {
    client.handlers = undefined;
    client.send.mockReset();
    client.close.mockReset();
    vi.mocked(connectAgentScope).mockClear();
    testLocalStorage = memoryLocalStorage();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: testLocalStorage
    });
    const fetchMock = vi.fn(() => new Promise<Response>(() => undefined));
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: fetchMock
    });
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock
    });
  });

  it("renders server snapshots and sends prompt text", () => {
    render(<App />);
    emitState(connectedState());

    expect(screen.getByRole("heading", { name: /Grok Build ACP cockpit/i })).toBeInTheDocument();
    expect(screen.getAllByText("connected")[0]).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "Say hello.\nSecond line." }
    });
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));

    expect(client.send).toHaveBeenCalledWith({
      type: "prompt",
      text: "Say hello.\nSecond line.",
      parts: [{ type: "text", text: "Say hello.\nSecond line." }]
    });
    expect(JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}")).toMatchObject({
      promptHistory: [{
        text: "Say hello.\nSecond line."
      }],
      recentWorkspaces: [{
        path: "/repo",
        lastSessionId: "session-1"
      }]
    });
    fireEvent.click(screen.getByRole("button", { name: /^retry$/i }));
    expect(client.send).toHaveBeenLastCalledWith({
      type: "prompt",
      text: "Say hello.\nSecond line.",
      parts: [{ type: "text", text: "Say hello.\nSecond line." }]
    });

    emitState(connectedState({ promptStatus: "running" }));
    fireEvent.click(screen.getByRole("button", { name: /^stop$/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "cancelPrompt" });
  });

  it("supports prompt keyboard shortcuts", () => {
    render(<App />);
    emitState(connectedState());

    const prompt = screen.getByLabelText(/prompt text/i);
    fireEvent.change(prompt, { target: { value: "" } });
    fireEvent.keyDown(window, { key: "/" });

    expect(prompt).toHaveFocus();
    expect(prompt).toHaveValue("/");
    expect(screen.getByRole("listbox", { name: /slash command suggestions/i })).toBeInTheDocument();

    fireEvent.change(prompt, { target: { value: "Keyboard shortcut prompt." } });
    fireEvent.keyDown(prompt, { key: "Enter", ctrlKey: true });

    expect(client.send).toHaveBeenCalledWith({
      type: "prompt",
      text: "Keyboard shortcut prompt.",
      parts: [{ type: "text", text: "Keyboard shortcut prompt." }]
    });
  });

  it("renders left rail primary navigation and launches prompt templates", () => {
    render(<App />);
    emitState(connectedState());

    expect(screen.getByRole("navigation", { name: /primary cockpit navigation/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Templates/i }));
    fireEvent.click(screen.getByRole("button", { name: /Repo architecture tour/i }));

    expect(client.send).toHaveBeenCalledWith({
      type: "prompt",
      text: expect.stringContaining("Explore this repository"),
      parts: [{ type: "text", text: expect.stringContaining("Explore this repository") }]
    });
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
      risk: "read",
      category: "filesystem"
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
    expect(screen.getAllByText("Visible thought").length).toBeGreaterThan(1);
    expect(screen.getAllByText("x.ai/fs/read_file").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Inspect repo").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Request blocked").length).toBeGreaterThan(0);
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();
    expect(screen.getByText("raw allowed")).toBeInTheDocument();
  });

  it("imports replay bundles into the app timeline", () => {
    const serverState = connectedState();
    const replayBundle = createReplayBundle([
      {
        id: "replay-message",
        type: "agent_message_chunk",
        timestamp: "2026-01-01T00:00:00.000Z",
        text: "Imported replay message"
      }
    ], serverState);

    render(<App />);
    emitState(serverState);

    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify(replayBundle) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));

    expect(screen.getAllByText(/Replay bundle imported: 1 events/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Imported replay message").length).toBeGreaterThan(0);
  });

  it("sends session load commands and records WebSocket errors", () => {
    render(<App />);
    emitState(connectedState());

    fireEvent.change(screen.getByLabelText(/load session id/i), {
      target: { value: "existing-session" }
    });
    fireEvent.click(screen.getByRole("button", { name: /^load existing session id$/i }));

    expect(client.send).toHaveBeenCalledWith({
      type: "loadSession",
      sessionId: "existing-session"
    });

    act(() => client.handlers?.onError?.("WebSocket connection failed."));
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();
    act(() => client.handlers?.onClose?.());
    expect(screen.getByText("Errors: 2")).toBeInTheDocument();
  });

  it("ignores WebSocket callbacks after unmount cleanup", () => {
    const { unmount } = render(<App />);
    const handlers = client.handlers;

    unmount();
    act(() => {
      handlers?.onError?.("WebSocket connection failed.");
      handlers?.onClose?.();
    });

    expect(client.close).toHaveBeenCalledOnce();
    expect(connectAgentScope).toHaveBeenCalledOnce();
  });

  it("routes prompt slash commands locally and blocks unsupported commands", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      return Promise.resolve(jsonResponse(localStateApiResponse()));
    });

    render(<App />);
    emitState(connectedState());

    submitComposerText("/new");
    expect(client.send).toHaveBeenCalledWith({ type: "resetSession" });
    submitComposerText("/load session-from-slash");
    expect(client.send).toHaveBeenCalledWith({
      type: "loadSession",
      sessionId: "session-from-slash"
    });
    submitComposerText("/doctor");
    expect(await screen.findByText("Node ok.")).toBeInTheDocument();
    submitComposerText("/copy-session");
    expect(writeText).toHaveBeenCalledWith("session-1");
    submitComposerText("/stop");
    expect(client.send).toHaveBeenCalledWith({ type: "cancelPrompt" });

    const sendCount = client.send.mock.calls.length;
    submitComposerText("/yolo");
    expect(client.send).toHaveBeenCalledTimes(sendCount);
    expect(screen.getAllByText("/yolo is not supported by AgentScope.").length).toBeGreaterThan(0);
  });

  it("handles WebSocket errors, new sessions, permission decisions, and copy feedback", () => {
    vi.useFakeTimers();
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    render(<App />);
    emitState(connectedState());

    act(() => client.handlers?.onError?.("socket failed"));
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^new$/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "resetSession" });

    fireEvent.click(screen.getByRole("button", { name: /copy session id/i }));
    expect(writeText).toHaveBeenCalledWith("session-1");
    expect(screen.getByRole("button", { name: /copy session id/i })).toBeEnabled();
    act(() => {
      vi.advanceTimersByTime(1200);
    });

    emitEvent({
      id: "perm-pending",
      type: "permission_requested",
      timestamp: new Date().toISOString(),
      requestId: "request-1",
      method: "permission/request",
      status: "pending",
      summary: "Review request",
      workspace: "/repo",
      risk: "read"
    });
    fireEvent.click(screen.getByRole("button", { name: /^approve$/i }));
    expect(client.send).toHaveBeenCalledWith({
      type: "permission",
      requestId: "request-1",
      decision: "approved"
    });
    fireEvent.click(screen.getByRole("button", { name: /^deny$/i }));
    expect(client.send).toHaveBeenCalledWith({
      type: "permission",
      requestId: "request-1",
      decision: "denied"
    });
    vi.useRealTimers();
  });

  it("selects timeline entries, copies inspector JSON, and runs app commands", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    vi.mocked(window.fetch).mockResolvedValue(jsonResponse(doctorReport()));

    render(<App />);
    emitState(connectedState());
    emitEvent({
      id: "copy-event",
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: "Copy this timeline entry"
    });

    fireEvent.click(screen.getByRole("button", { name: /Assistant message/i }));
    fireEvent.click(screen.getByRole("button", { name: /copy selected event json/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("copy-event"));
    fireEvent.click(screen.getByRole("button", { name: /copy markdown/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("# AgentScope Transcript"));

    fireEvent.change(screen.getByLabelText(/search timeline/i), {
      target: { value: "Copy" }
    });
    fireEvent.click(screen.getByLabelText("tools"));
    fireEvent.click(screen.getByRole("button", { name: /follow stream/i }));
    const list = document.querySelector(".run-timeline-list") as HTMLOListElement;
    Object.defineProperties(list, {
      scrollHeight: { configurable: true, value: 300 },
      clientHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, value: 0 }
    });
    fireEvent.scroll(list);
    const storedTimeline = JSON.parse(
      localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}"
    ).ui.timeline;
    expect(storedTimeline).toMatchObject({
      query: "Copy",
      followStream: false,
      selectedEventId: "copy-event",
      scrollAnchorId: "copy-event"
    });
    expect(storedTimeline.filters.tools).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    let palette = screen.getByRole("dialog", { name: /command palette/i });
    fireEvent.click(within(palette).getByRole("button", { name: /New session/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "resetSession" });

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    palette = screen.getByRole("dialog", { name: /command palette/i });
    fireEvent.change(within(palette).getByLabelText(/command search/i), {
      target: { value: "doctor" }
    });
    fireEvent.click(within(palette).getByRole("button", { name: /Refresh setup doctor/i }));
    expect(await screen.findByText("Node ok.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    palette = screen.getByRole("dialog", { name: /command palette/i });
    fireEvent.change(within(palette).getByLabelText(/command search/i), {
      target: { value: "copy" }
    });
    fireEvent.click(within(palette).getByRole("button", { name: /Copy session ID/i }));
    expect(writeText).toHaveBeenCalledWith("session-1");

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    palette = screen.getByRole("dialog", { name: /command palette/i });
    fireEvent.change(within(palette).getByLabelText(/command search/i), {
      target: { value: "memory" }
    });
    fireEvent.click(within(palette).getByRole("button", { name: /Open memory browser/i }));
    expect(document.activeElement).toHaveAttribute("data-panel-target", "memory");
    const storedAfterCommand = JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}");
    expect(storedAfterCommand.ui.selectedPanel).toBe("memory");
    expect(storedAfterCommand.commandHistory[0]).toMatchObject({
      id: "open-panel:memory",
      label: "Open memory browser"
    });

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "/mcps" }
    });
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));
    expect(document.activeElement).toHaveAttribute("data-panel-target", "mcps");
    expect(JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}").ui.selectedPanel).toBe("mcps");

    fireEvent.click(screen.getByRole("button", { name: /^clear run$/i }));
    expect(screen.getByText(/Clearing the run removes the current browser timeline/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^confirm clear run$/i }));
    expect(screen.queryByText("Copy this timeline entry")).not.toBeInTheDocument();
    expect(screen.getAllByText(/Cleared the browser run timeline/i).length).toBeGreaterThan(0);
  });

  it("does not copy when there is no active session", () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    render(<App />);
    emitState(connectedState({ session: { sessionId: null, workspace: "/repo" } }));

    const copyButton = screen.getByRole("button", { name: /copy session id/i }) as HTMLButtonElement;
    expect(copyButton).toBeDisabled();
    copyButton.disabled = false;
    fireEvent.click(copyButton);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies session IDs through the clipboard helper", () => {
    const clipboard = { writeText: vi.fn() };

    expect(copySessionToClipboard(null, clipboard)).toBe(false);
    expect(copySessionToClipboard("session-2", clipboard)).toBe(true);
    expect(copySessionToClipboard("session-3", undefined)).toBe(true);
    expect(clipboard.writeText).toHaveBeenCalledWith("session-2");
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
    expect(screen.getAllByText("reconnected-session").length).toBeGreaterThan(1);
    vi.useRealTimers();
  });

  it("restores the last browser session when reconnecting without an active server session", () => {
    vi.useFakeTimers();
    localStorage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, JSON.stringify({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptDraft: null,
      ui: {
        density: "comfortable",
        selectedPanel: "timeline",
        timeline: {
          query: "",
          filters: {},
          followStream: true,
          selectedEventId: null,
          scrollAnchorId: null
        }
      },
      recentSessions: ["last-session"],
      demoFixtures: false
    }));

    render(<App />);
    emitState(connectedState({
      session: { sessionId: null, workspace: "/repo" }
    }));
    expect(client.send).toHaveBeenCalledWith({ type: "loadSession", sessionId: "last-session" });

    client.send.mockClear();
    act(() => client.handlers?.onClose?.());
    act(() => {
      vi.advanceTimersByTime(500);
    });
    emitState(connectedState({
      session: { sessionId: null, workspace: "/repo" }
    }));
    expect(client.send).not.toHaveBeenCalledWith({ type: "loadSession", sessionId: "last-session" });
    vi.useRealTimers();
  });

  it("persists safe prompt drafts, recent sessions, and recent workspaces in browser storage", () => {
    const { unmount } = render(<App />);
    emitState(connectedState());

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "Persist this draft." }
    });

    const stored = JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}");
    expect(stored.promptDraft).toMatchObject({
      text: "Persist this draft."
    });
    expect(stored.recentSessions).toEqual(["session-1"]);
    expect(stored.recentWorkspaces[0]).toMatchObject({
      path: "/repo",
      lastSessionId: "session-1"
    });

    unmount();
    render(<App />);
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Persist this draft.");
    fireEvent.click(screen.getByRole("button", { name: /clear draft/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("");
    expect(JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}").promptDraft).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /restore draft/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Persist this draft.");
    expect(JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}").promptDraft).toMatchObject({
      text: "Persist this draft."
    });
  });

  it("refuses to persist secret-looking prompt drafts", () => {
    render(<App />);
    emitState(connectedState());

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "api_key=sk-secret" }
    });

    const stored = JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}");
    expect(stored.promptDraft).toBeNull();
    expect(screen.getAllByText(/looks sensitive/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));
    expect(JSON.parse(localStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY) ?? "{}").promptHistory).toEqual([]);
  });

  it("loads and refreshes setup doctor diagnostics", async () => {
    vi.mocked(window.fetch).mockResolvedValueOnce(jsonResponse(doctorReport({
      ok: false,
      checks: [
        {
          id: "grok-binary",
          ok: false,
          severity: "warning",
          message: "Grok missing.",
          remediation: {
            label: "Install Grok.",
            command: "curl -fsSL https://x.ai/cli/install.sh | bash"
          }
        }
      ]
    })));

    render(<App />);

    expect(await screen.findByText("Grok missing.")).toBeInTheDocument();
    expect(screen.getByText("needs attention")).toBeInTheDocument();

    vi.mocked(window.fetch).mockResolvedValueOnce(jsonResponse(doctorReport()));
    fireEvent.click(screen.getByRole("button", { name: /refresh setup doctor/i }));

    expect(await screen.findByText("Node ok.")).toBeInTheDocument();
    expect(window.fetch).toHaveBeenCalledWith("/api/doctor");
  });

  it("loads, deletes, and uses persisted local session state", async () => {
    let deleted = false;
    let historyCleared = false;
    vi.mocked(window.fetch).mockImplementation((input, init) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state/history" && init?.method === "DELETE") {
        historyCleared = true;
        const response = localStateApiResponse({ deleted: true });
        return Promise.resolve(jsonResponse({
          schemaVersion: 1,
          ok: true,
          state: response.state,
          warnings: []
        }));
      }
      if (String(input) === "/api/local-state" && init?.method === "DELETE") {
        deleted = true;
        return Promise.resolve(jsonResponse({ schemaVersion: 1, ok: true }));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse({ deleted: deleted || historyCleared })));
      }
      if (String(input) === "/api/grok-sessions") {
        return Promise.resolve(jsonResponse(grokSessionsApiResponse()));
      }
      if (String(input) === "/api/grok-sessions/replay") {
        return Promise.resolve(jsonResponse(grokSessionReplayApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);
    emitState(connectedState());

    const sessionList = await screen.findByLabelText("Recent persisted sessions");
    const grokSessionList = await screen.findByLabelText("Grok session summaries");
    const localStatePanel = sessionList.closest("section") as HTMLElement;
    expect(within(grokSessionList).getByText("Repo audit")).toBeInTheDocument();
    fireEvent.click(within(grokSessionList).getByRole("button", { name: /^load grok session grok-session-1$/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "loadSession", sessionId: "grok-session-1" });
    fireEvent.click(within(grokSessionList).getByRole("button", { name: /^replay grok session grok-session-1$/i }));
    expect((await screen.findAllByText("Replay from Grok session")).length).toBeGreaterThan(0);
    expect(window.fetch).toHaveBeenCalledWith("/api/grok-sessions/replay", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({ sessionKey: "11111111111111111111111111111111" })
    });
    expect(within(sessionList).getByText("session-2")).toBeInTheDocument();
    fireEvent.click(within(sessionList).getByRole("button", { name: /^load session session-1$/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "loadSession", sessionId: "session-1" });
    fireEvent.click(within(sessionList).getAllByRole("button", { name: /^share$/i })[0]);
    fireEvent.click(within(sessionList).getAllByRole("button", { name: /^rename$/i })[0]);
    expect(await screen.findAllByText(/Session share is unsupported for session-1/i)).not.toHaveLength(0);
    expect(await screen.findAllByText(/Session rename is unsupported for session-1/i)).not.toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: /^clear history$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm clear history$/i }));
    expect(await screen.findByText("No persisted sessions yet.")).toBeInTheDocument();
    expect(window.fetch).toHaveBeenCalledWith("/api/local-state/history", {
      method: "DELETE",
      headers: { accept: "application/json" }
    });

    fireEvent.click(within(localStatePanel).getByRole("button", { name: /^delete state$/i }));
    fireEvent.click(within(localStatePanel).getByRole("button", { name: /^confirm delete state$/i }));
    expect(window.fetch).toHaveBeenCalledWith("/api/local-state", {
      method: "DELETE",
      headers: { accept: "application/json" }
    });

    fireEvent.click(within(localStatePanel).getByRole("button", { name: /^refresh$/i }));
    expect(await screen.findByText("No persisted sessions yet.")).toBeInTheDocument();
  });

  it("loads and refreshes MCP server metadata", async () => {
    let refreshed = false;
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse(refreshed ? "refreshed-mcp" : "project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const mcpPanel = screen.getByRole("heading", { name: "MCP" }).closest("section") as HTMLElement;
    expect(await within(mcpPanel).findAllByText("project-mcp")).not.toHaveLength(0);
    fireEvent.click(within(mcpPanel).getByRole("button", { name: /^use tool$/i }));
    expect(await screen.findAllByText(/MCP use tool is unsupported for project-mcp\/read_repo/i)).not.toHaveLength(0);
    fireEvent.click(within(mcpPanel).getByRole("button", { name: /^enable$/i }));
    expect(await screen.findAllByText(/MCP enable is unsupported for project-mcp/i)).not.toHaveLength(0);
    refreshed = true;
    fireEvent.click(within(mcpPanel).getByRole("button", { name: /^refresh$/i }));
    expect(await within(mcpPanel).findAllByText("refreshed-mcp")).not.toHaveLength(0);
  });

  it("loads and refreshes config overview metadata and blocks live mutations", async () => {
    let refreshed = false;
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse(refreshed ? "Refreshed Grok Build" : "Grok Build")));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const configPanel = screen.getByRole("heading", { name: "Config" }).closest("section") as HTMLElement;
    expect(await within(configPanel).findByText("Grok Build")).toBeInTheDocument();
    expect(within(configPanel).getByText("AGENTS.md")).toBeInTheDocument();
    expect(within(configPanel).getByText("GrokNight")).toBeInTheDocument();
    fireEvent.click(within(configPanel).getByRole("button", { name: /switch model/i }));
    expect(await screen.findAllByText(/Config switch model is unsupported for Grok Build/i)).not.toHaveLength(0);
    fireEvent.click(within(configPanel).getByRole("button", { name: /switch theme/i }));
    expect(await screen.findAllByText(/Config switch theme is unsupported for GrokNight/i)).not.toHaveLength(0);

    refreshed = true;
    fireEvent.click(within(configPanel).getByRole("button", { name: /^refresh$/i }));
    expect(await within(configPanel).findByText("Refreshed Grok Build")).toBeInTheDocument();
  });

  it("maps Grok compact mode metadata onto cockpit density", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse("Grok Build", { compact: true, density: "compact" })));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const configPanel = screen.getByRole("heading", { name: "Config" }).closest("section") as HTMLElement;
    expect(await within(configPanel).findByText("Grok Build")).toBeInTheDocument();
    expect(document.querySelector(".app-frame")).toHaveClass("density-compact");
  });

  it("maps GrokDay theme metadata onto light cockpit theme", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse("Grok Build", {
          themeId: "grokday",
          themeLabel: "GrokDay"
        })));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const configPanel = screen.getByRole("heading", { name: "Config" }).closest("section") as HTMLElement;
    expect(await within(configPanel).findByText("GrokDay")).toBeInTheDocument();
    expect(document.querySelector(".app-frame")).toHaveClass("theme-light");
  });

  it("keeps the dark cockpit theme when optional Grok theme metadata is absent", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse("Grok Build", {
          omitThemeSetting: true
        })));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const configPanel = screen.getByRole("heading", { name: "Config" }).closest("section") as HTMLElement;
    expect(await within(configPanel).findByText("Grok Build")).toBeInTheDocument();
    expect(document.querySelector(".app-frame")).toHaveClass("theme-dark");
  });

  it("renders headless lab commands and blocks browser-started runs", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/headless/run")) {
        return Promise.resolve(jsonResponse(headlessRunApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const headlessPanel = screen.getByRole("heading", { name: "Headless Lab" }).closest("section") as HTMLElement;
    expect(within(headlessPanel).getByLabelText(/headless command preview/i)).toHaveTextContent("grok -p");
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /copy command/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("grok -p"));
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^run command$/i }));
    expect(await screen.findAllByText(/Headless run command is unsupported for copy-only/i)).not.toHaveLength(0);
    fireEvent.change(within(headlessPanel).getByLabelText(/run mode/i), {
      target: { value: "run-safe" }
    });
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^run command$/i }));
    expect(await within(headlessPanel).findByLabelText("Headless run result")).toHaveTextContent("safe run");
  });

  it("renders performance diagnostics and resets browser state", async () => {
    testLocalStorage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, JSON.stringify({
      schemaVersion: 2,
      promptDraft: { templateId: "repo", text: "draft", updatedAt: "now" },
      ui: {
        density: "compact",
        selectedPanel: "events",
        timeline: {
          query: "persisted",
          filters: {
            messages: true,
            thoughts: true,
            tools: true,
            plans: true,
            permissions: true,
            terminal: true,
            mcp: true,
            memory: true,
            hooks: true,
            plugins: true,
            sessions: true,
            background: true,
            raw: true,
            errors: true
          },
          followStream: false,
          selectedEventId: "old",
          scrollAnchorId: "old"
        }
      },
      recentSessions: ["old-session"],
      demoFixtures: true
    }));
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/diagnostics") {
        return Promise.resolve(jsonResponse(diagnosticsResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);
    expect(document.querySelector(".app-frame")).toHaveClass("density-compact");

    const performancePanel = screen.getByRole("heading", { name: "Performance" }).closest("section") as HTMLElement;
    expect(await within(performancePanel).findByText(/1 clients \/ 0 dropped sends/i)).toBeInTheDocument();
    const diagnosticsCalls = () => vi.mocked(window.fetch).mock.calls.filter(([input]) => String(input) === "/api/diagnostics").length;
    const localStateCalls = () => vi.mocked(window.fetch).mock.calls.filter(([input]) => String(input) === "/api/local-state").length;
    const beforeOnlineDiagnostics = diagnosticsCalls();
    const beforeOnlineLocalState = localStateCalls();
    act(() => window.dispatchEvent(new Event("online")));
    expect(diagnosticsCalls()).toBe(beforeOnlineDiagnostics + 1);
    expect(localStateCalls()).toBe(beforeOnlineLocalState + 1);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible"
    });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(diagnosticsCalls()).toBe(beforeOnlineDiagnostics + 2);
    expect(localStateCalls()).toBe(beforeOnlineLocalState + 2);
    act(() => {
      testLocalStorage.setItem(AGENTSCOPE_BROWSER_STORAGE_KEY, JSON.stringify({
        schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
        promptDraft: null,
        promptHistory: [],
        commandHistory: [],
        ui: {
          density: "comfortable",
          selectedPanel: "timeline",
          timeline: {
            query: "synced",
            filters: {
              messages: true,
              thoughts: true,
              tools: true,
              plans: true,
              permissions: true,
              terminal: true,
              mcp: true,
              memory: true,
              hooks: true,
              plugins: true,
              sessions: true,
              background: true,
              raw: true,
              errors: true
            },
            followStream: true,
            selectedEventId: null,
            scrollAnchorId: null
          }
        },
        recentSessions: ["tab-session"],
        recentWorkspaces: [{
          path: "/tab-repo",
          lastSessionId: "tab-session",
          updatedAt: "now"
        }],
        demoFixtures: false
      }));
      window.dispatchEvent(new StorageEvent("storage", { key: AGENTSCOPE_BROWSER_STORAGE_KEY }));
    });
    expect(document.querySelector(".app-frame")).toHaveClass("density-comfortable");
    expect(screen.getByPlaceholderText(/search timeline/i)).toHaveValue("synced");

    fireEvent.click(within(performancePanel).getByRole("button", { name: /refresh diagnostics/i }));
    expect(window.fetch).toHaveBeenCalledWith("/api/diagnostics", {
      headers: { accept: "application/json" }
    });
    fireEvent.click(within(performancePanel).getByRole("button", { name: /reset browser state/i }));
    expect(testLocalStorage.getItem(AGENTSCOPE_BROWSER_STORAGE_KEY)).toBeNull();
    expect(await within(performancePanel).findByText("Browser AgentScope state was reset.")).toBeInTheDocument();
    expect(await within(performancePanel).findByText(/0 clients \/ 0 dropped sends/i)).toBeInTheDocument();
  });

  it("loads memory metadata and blocks memory content actions", async () => {
    let refreshed = false;
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse(refreshed ? "refreshed session summaries" : "project session summaries")));
      }
      if (String(input) === "/api/memory/preview") {
        return Promise.resolve(jsonResponse(memoryPreviewApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const memoryPanel = screen.getByRole("heading", { name: "Memory" }).closest("section") as HTMLElement;
    expect(await within(memoryPanel).findByText("project session summaries")).toBeInTheDocument();
    expect(within(memoryPanel).getByText("Stale index rebuild")).toBeInTheDocument();
    expect(within(memoryPanel).getByText("metadata-json")).toBeInTheDocument();
    const globalMemoryItem = within(memoryPanel).getByText("Global MEMORY.md").closest("li") as HTMLElement;
    fireEvent.click(within(globalMemoryItem).getByRole("button", { name: /open redacted/i }));
    expect(await within(memoryPanel).findByText("[redacted memory preview]")).toBeInTheDocument();
    emitEvent({
      id: "memory-status",
      type: "memory_runtime",
      timestamp: new Date().toISOString(),
      kind: "status",
      status: "enabled",
      summary: "Memory runtime is enabled."
    });
    emitEvent({
      id: "memory-flush",
      type: "memory_runtime",
      timestamp: new Date().toISOString(),
      kind: "flush",
      status: "saved",
      summary: "Memory saved by /flush.",
      path: "~/.grok/memory/project/sessions/2026-05-18.md"
    });
    expect(await within(memoryPanel).findByText("runtime enabled")).toBeInTheDocument();
    expect(within(memoryPanel).getByText("/flush")).toBeInTheDocument();
    expect(within(memoryPanel).getByText("output ~/.grok/memory/project/sessions/2026-05-18.md")).toBeInTheDocument();
    const sessionMemoryItem = within(memoryPanel).getByText("project session summaries").closest("li") as HTMLElement;
    fireEvent.click(within(sessionMemoryItem).getByRole("button", { name: /open redacted/i }));
    expect(await screen.findAllByText(/Memory open is unsupported for project session summaries/i)).not.toHaveLength(0);
    fireEvent.click(within(sessionMemoryItem).getByRole("button", { name: /^edit$/i }));
    expect(within(sessionMemoryItem).getByText("Edit requires a redacted preview and confirmation.")).toBeInTheDocument();
    fireEvent.click(within(sessionMemoryItem).getByRole("button", { name: /^confirm edit$/i }));
    expect(await screen.findAllByText(/Memory edit is unsupported for project session summaries/i)).not.toHaveLength(0);
    fireEvent.click(within(sessionMemoryItem).getByRole("button", { name: /^delete$/i }));
    expect(within(sessionMemoryItem).getByText("Delete requires confirmation.")).toBeInTheDocument();
    fireEvent.click(within(sessionMemoryItem).getByRole("button", { name: /^confirm delete$/i }));
    expect(await screen.findAllByText(/Memory delete is unsupported for project session summaries/i)).not.toHaveLength(0);

    refreshed = true;
    fireEvent.click(within(memoryPanel).getByRole("button", { name: /^refresh$/i }));
    expect(await within(memoryPanel).findByText("refreshed session summaries")).toBeInTheDocument();
  });

  it("loads hook and plugin metadata and blocks live mutations", async () => {
    let refreshed = false;
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse(refreshed ? "Refreshed Guard" : "Project Guard")));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);

    const hookPanel = screen.getByRole("heading", { name: "Hooks & Plugins" }).closest("section") as HTMLElement;
    expect(await within(hookPanel).findByText("Project Guard")).toBeInTheDocument();
    fireEvent.click(within(hookPanel).getByRole("button", { name: /^trust$/i }));
    expect(await screen.findAllByText(/Hook\/plugin trust plugin is unsupported for Project Guard/i)).not.toHaveLength(0);
    fireEvent.click(within(hookPanel).getByRole("button", { name: /^remove hook$/i }));
    expect(within(hookPanel).getByText(/Removing a hook is irreversible from AgentScope/i)).toBeInTheDocument();
    fireEvent.click(within(hookPanel).getByRole("button", { name: /^confirm remove hook$/i }));
    expect(await screen.findAllByText(/Hook\/plugin remove hook is unsupported for PreToolUse/i)).not.toHaveLength(0);
    fireEvent.click(within(hookPanel).getByRole("button", { name: /^add hook$/i }));
    expect(await screen.findAllByText(/Hook\/plugin add hook is unsupported for global hook\/plugin controls/i)).not.toHaveLength(0);

    refreshed = true;
    fireEvent.click(within(hookPanel).getByRole("button", { name: /^refresh$/i }));
    expect(await within(hookPanel).findByText("Refreshed Guard")).toBeInTheDocument();
  });

  it("loads skills and subagent metadata, previews skills, and blocks unsafe actions", async () => {
    let refreshed = false;
    vi.mocked(window.fetch).mockImplementation((input, init) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents/skill-preview" && init?.method === "POST") {
        return Promise.resolve(jsonResponse(skillPreviewApiResponse()));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse(refreshed ? "Refreshed Review" : "Project Review")));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);
    emitState(connectedState());
    emitEvent({
      id: "task-1",
      type: "tool_call",
      timestamp: new Date().toISOString(),
      name: "x.ai/subagent/task",
      status: "completed",
      risk: "read",
      category: "task",
      taskId: "task-1",
      arguments: {
        description: "Review with subagent",
        persona: "reviewer",
        subagent_type: "explore",
        worktree: "../worktrees/review"
      },
      output: { sessionId: "child-session", summary: "done" }
    });

    const subagentPanel = screen.getByRole("heading", { name: "Skills & Subagents" }).closest("section") as HTMLElement;
    expect(await within(subagentPanel).findByText("Project Review")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    const palette = screen.getByRole("dialog", { name: /command palette/i });
    fireEvent.change(within(palette).getByLabelText(/command search/i), {
      target: { value: "Project Review" }
    });
    fireEvent.click(within(palette).getByRole("button", { name: /Skill: Project Review/i }));
    expect(await screen.findAllByText(/Skill\/subagent invoke skill is unsupported for Project Review/i)).not.toHaveLength(0);
    expect(within(subagentPanel).getByText("Review with subagent")).toBeInTheDocument();
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^preview$/i }));
    expect(await within(subagentPanel).findByText("redacted skill body")).toBeInTheDocument();
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^invoke$/i }));
    expect(await screen.findAllByText(/Skill\/subagent invoke skill is unsupported for Project Review/i)).not.toHaveLength(0);
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^\/skillify$/i }));
    expect(await screen.findAllByText(/Skill\/subagent skillify is unsupported for global skill\/subagent controls/i)).not.toHaveLength(0);
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /load child session/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "loadSession", sessionId: "child-session" });
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /apply worktree/i }));
    expect(within(subagentPanel).getByText(/Applying a worktree can overwrite local files/i)).toBeInTheDocument();
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^confirm apply worktree$/i }));
    expect(await screen.findAllByText(/Skill\/subagent apply worktree is unsupported for Review with subagent/i)).not.toHaveLength(0);

    refreshed = true;
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^refresh$/i }));
    expect(await within(subagentPanel).findByText("Refreshed Review")).toBeInTheDocument();
  });

  it("renders local state delete failures", async () => {
    let deleteMode: "http" | "string" = "http";
    vi.mocked(window.fetch).mockImplementation((input, init) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state" && init?.method === "DELETE") {
        return deleteMode === "http"
          ? Promise.resolve(new Response("failed", { status: 500 }))
          : Promise.reject("delete blocked");
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    render(<App />);
    await screen.findByLabelText("Recent persisted sessions");

    fireEvent.click(screen.getByRole("button", { name: /^delete state$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm delete state$/i }));
    expect(await screen.findByText(/Local state delete failed with HTTP 500/i)).toBeInTheDocument();

    deleteMode = "string";
    fireEvent.click(screen.getByRole("button", { name: /^delete state$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm delete state$/i }));
    expect(await screen.findByText("Local state could not be deleted.")).toBeInTheDocument();
  });

  it("renders local state load failures", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      return Promise.reject("local state unavailable");
    });

    render(<App />);

    expect(await screen.findByText("Local state could not be loaded.")).toBeInTheDocument();
  });

  it("renders MCP load failures", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      return Promise.resolve(new Response("failed", { status: 500 }));
    });

    render(<App />);

    expect(await screen.findByText(/MCP request failed with HTTP 500/i)).toBeInTheDocument();
  });

  it("renders memory load failures", async () => {
    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      return Promise.resolve(new Response("failed", { status: 500 }));
    });

    render(<App />);

    expect(await screen.findByText(/Memory request failed with HTTP 500/i)).toBeInTheDocument();
  });

  it("renders skills and subagent load and preview failures", async () => {
    let previewFails = false;
    vi.mocked(window.fetch).mockImplementation((input, init) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      if (String(input) === "/api/skills-agents/skill-preview" && init?.method === "POST") {
        return previewFails
          ? Promise.reject("preview blocked")
          : Promise.resolve(new Response("failed", { status: 500 }));
      }
      if (String(input) === "/api/skills-agents") {
        return Promise.resolve(jsonResponse(skillsAgentsApiResponse()));
      }
      return Promise.resolve(new Response("not found", { status: 404 }));
    });

    const { unmount } = render(<App />);
    const subagentPanel = screen.getByRole("heading", { name: "Skills & Subagents" }).closest("section") as HTMLElement;
    expect(await within(subagentPanel).findByText("Project Review")).toBeInTheDocument();
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^preview$/i }));
    expect(await within(subagentPanel).findByText(/Skill preview request failed with HTTP 500/i)).toBeInTheDocument();
    unmount();

    previewFails = true;
    const second = render(<App />);
    const nextPanel = screen.getByRole("heading", { name: "Skills & Subagents" }).closest("section") as HTMLElement;
    expect(await within(nextPanel).findByText("Project Review")).toBeInTheDocument();
    fireEvent.click(within(nextPanel).getByRole("button", { name: /^preview$/i }));
    expect(await within(nextPanel).findByText("Skill preview could not be loaded.")).toBeInTheDocument();
    second.unmount();

    vi.mocked(window.fetch).mockImplementation((input) => {
      if (String(input) === "/api/doctor") {
        return Promise.resolve(jsonResponse(doctorReport()));
      }
      if (String(input) === "/api/local-state") {
        return Promise.resolve(jsonResponse(localStateApiResponse()));
      }
      if (String(input) === "/api/mcp") {
        return Promise.resolve(jsonResponse(mcpApiResponse("project-mcp")));
      }
      if (String(input) === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configOverviewApiResponse()));
      }
      if (String(input) === "/api/memory") {
        return Promise.resolve(jsonResponse(memoryApiResponse()));
      }
      if (String(input) === "/api/hooks-plugins") {
        return Promise.resolve(jsonResponse(hookPluginApiResponse()));
      }
      return Promise.resolve(new Response("failed", { status: 500 }));
    });

    render(<App />);
    expect(await screen.findByText(/Skills\/agents request failed with HTTP 500/i)).toBeInTheDocument();
  });

  it("renders setup doctor HTTP and thrown failures", async () => {
    vi.mocked(window.fetch).mockResolvedValueOnce(new Response("failed", { status: 500 }));
    const { unmount } = render(<App />);

    expect(await screen.findByText(/HTTP 500/i)).toBeInTheDocument();
    unmount();

    vi.mocked(window.fetch).mockRejectedValueOnce("network down");
    render(<App />);

    expect(await screen.findByText("Setup doctor failed.")).toBeInTheDocument();
  });
});

function emitState(state: AgentScopeState): void {
  act(() => client.handlers?.onState(state));
}

function emitEvent(event: AgentScopeEvent): void {
  act(() => client.handlers?.onEvent(event));
}

function submitComposerText(text: string): void {
  fireEvent.change(screen.getByLabelText(/prompt text/i), {
    target: { value: text }
  });
  fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));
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
    release: {
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: "0.0.0",
      buildMode: "test",
      debugRaw: false,
      acpProtocolVersion: "1",
      grokVersion: "0.0.0"
    },
    debugRaw: false,
    localOnly: true,
    yoloWarning: false,
    errors: [],
    ...overrides
  };
}

function doctorReport(overrides: Partial<DoctorReport> = {}): DoctorReport {
  return {
    schemaVersion: 1,
    ok: true,
    generatedAt: "2026-05-18T00:00:00.000Z",
    checks: [
      {
        id: "node-version",
        ok: true,
        severity: "error",
        message: "Node ok."
      }
    ],
    ...overrides
  };
}

function localStateApiResponse({ deleted = false }: { deleted?: boolean } = {}) {
  const recentSessions = deleted
    ? []
    : [
        {
          sessionId: "session-1",
          workspace: "/repo",
          updatedAt: "2026-05-18T00:00:00.000Z",
          model: "grok-build"
        },
        {
          sessionId: "session-2",
          workspace: "/repo",
          updatedAt: "2026-05-18T00:00:01.000Z"
        }
      ];
  return {
    schemaVersion: 1,
    enabled: true,
    state: {
      schemaVersion: 2,
      updatedAt: "2026-05-18T00:00:00.000Z",
      retention: {
        maxRecentSessions: 50,
        maxReplayEvents: 500
      },
      sessionIndex: localStateSessionIndex(recentSessions),
      privacy: {
        scope: "workspace",
        stateDirectory: ".agentscope",
        rawPayloads: "disabled",
        clearHistory: "recent-sessions-and-replay-events"
      },
      recentSessions,
      replayEvents: deleted
        ? []
        : [
            {
              id: "event-1",
              type: "agent_message_chunk",
              timestamp: "2026-05-18T00:00:02.000Z",
              event: { text: "safe" }
            }
          ]
    },
    warnings: []
  };
}

function localStateSessionIndex(
  sessions: Array<{ sessionId: string; workspace: string; updatedAt: string }>
) {
  if (sessions.length === 0) {
    return {
      updatedAt: "2026-05-18T00:00:00.000Z",
      totalSessions: 0,
      workspaces: []
    };
  }
  return {
    updatedAt: "2026-05-18T00:00:00.000Z",
    totalSessions: sessions.length,
    workspaces: [
      {
        workspace: "/repo",
        sessionCount: sessions.length,
        latestUpdatedAt: "2026-05-18T00:00:01.000Z",
        sessionIds: sessions.map((session) => session.sessionId)
      }
    ]
  };
}

function grokSessionsApiResponse() {
  return {
    schemaVersion: 1,
    root: "~/.grok/sessions",
    sessions: [
      {
        sessionKey: "11111111111111111111111111111111",
        sessionId: "grok-session-1",
        workspace: "~/repo",
        encodedWorkspace: "%2Frepo",
        title: "Repo audit",
        model: "grok-build",
        createdAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:10:00.000Z",
        messageCount: 4,
        parentSessionId: "parent-1",
        turnCount: 2,
        tokenUsage: { input: 10, output: 20, total: 30 },
        diskBytes: 1024,
        status: "ready",
        warnings: []
      }
    ],
    warnings: []
  };
}

function grokSessionReplayApiResponse() {
  return {
    schemaVersion: 1,
    sessionKey: "11111111111111111111111111111111",
    sessionId: "grok-session-1",
    workspace: "~/repo",
    status: "ready",
    events: [
      {
        schemaVersion: 1,
        id: "replay-event-1",
        type: "agent_message_chunk",
        timestamp: "2026-05-18T00:00:00.000Z",
        text: "Replay from Grok session"
      }
    ],
    chatHistory: [],
    plan: {
      source: "none",
      entries: []
    },
    rewindPoints: [],
    progress: {
      bytesRead: 80,
      totalBytes: 80,
      entriesRead: 1,
      eventsRead: 1,
      truncated: false,
      limitBytes: 5_242_880,
      limitEntries: 5_000
    },
    quarantine: [],
    warnings: []
  };
}

function mcpApiResponse(name: string) {
  return {
    schemaVersion: 1,
    servers: [
      {
        name,
        source: "project-mcp",
        sourcePath: "/repo/.mcp.json",
        transport: "stdio",
        command: "node",
        args: ["server.js"],
        enabled: true,
        tools: [{ name: "read_repo" }],
        status: "unknown"
      }
    ]
  };
}

function configOverviewApiResponse(
  modelLabel = "Grok Build",
  options: {
    compact?: boolean;
    density?: string;
    themeId?: string;
    themeLabel?: string;
    omitThemeSetting?: boolean;
  } = {}
) {
  const compact = options.compact ?? false;
  const density = options.density ?? "normal";
  const themeId = options.themeId ?? "groknight";
  const themeLabel = options.themeLabel ?? "GrokNight";
  const syntaxStyle = themeId === "grokday" ? "grok-day.tmTheme" : "grok-night.tmTheme";
  return {
    schemaVersion: 1,
    sources: [
      {
        id: "defaults",
        label: "Defaults",
        kind: "default",
        path: null,
        status: "active",
        precedence: 0,
        redacted: true,
        message: "Built-in defaults"
      }
    ],
    effectiveSettings: [
      {
        id: "model.active",
        label: "Active model",
        category: "model",
        value: "grok-build",
        source: "default",
        precedence: 0,
        redacted: true,
        details: ["CLI, env, config, default"]
      },
      ...(options.omitThemeSetting
        ? []
        : [
            {
              id: "ui.theme",
              label: "Theme",
              category: "ui",
              value: themeId,
              source: "default",
              precedence: 0,
              redacted: true,
              details: ["Built-in and custom web themes are reported separately"]
            }
          ]),
      {
        id: "ui.compact",
        label: "Compact mode",
        category: "ui",
        value: compact,
        source: compact ? "CLI compact flag" : "default",
        precedence: compact ? 100 : 0,
        redacted: true,
        details: ["Grok compact mode is read-only from AgentScope"]
      },
      {
        id: "ui.density",
        label: "Browser density",
        category: "ui",
        value: density,
        source: compact ? "Grok compact mode" : "default",
        precedence: compact ? 100 : 0,
        redacted: true,
        details: ["Browser density follows Grok compact metadata"]
      }
    ],
    auth: {
      methods: [
        {
          id: "browser",
          label: "Browser login",
          status: "active",
          source: "~/.grok/auth.json",
          redacted: true,
          details: ["Credential file contents were not read."]
        }
      ],
      freshness: {
        authFilePath: "~/.grok/auth.json",
        exists: true,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        ageDays: 1,
        reauthNeeded: false,
        tokenContentsRead: false,
        sourcePrecedence: ["API key", "Browser login"]
      },
      providerMetadata: {
        providerLabel: "Acme",
        tokenTtlSeconds: 3600
      },
      failureStates: []
    },
    models: [
      {
        id: "grok-build",
        label: modelLabel,
        provider: "xAI",
        model: "grok-build",
        builtIn: true,
        active: true,
        source: "built-in",
        contextWindow: 256000,
        redacted: true,
        supportsSwitch: false,
        switchAction: "fail-closed",
        details: { baseUrl: null }
      }
    ],
    projectRules: [
      {
        id: "rule:global:~/.grok/AGENTS.md",
        filename: "AGENTS.md",
        path: "~/.grok/AGENTS.md",
        scope: "global",
        precedence: 10,
        exists: true,
        ignored: false,
        bytes: 120,
        tokenEstimate: 30,
        truncated: false,
        maxChars: 10000,
        redacted: true
      }
    ],
    projectFeatures: [
      {
        id: "config",
        label: "Grok config",
        path: "/repo/.grok/config.toml",
        exists: true,
        source: "project .grok",
        redacted: true,
        details: ["120 bytes"]
      }
    ],
    themes: [
      {
        id: themeId,
        label: themeLabel,
        builtIn: true,
        active: true,
        source: "built-in",
        compact,
        density,
        syntaxStyle,
        redacted: true
      }
    ],
    notifications: [
      {
        id: "terminal-notifications",
        label: "Terminal notifications",
        enabled: true,
        source: "config.toml",
        events: ["turn_complete"],
        redacted: true
      }
    ],
    terminal: [
      {
        id: "truecolor",
        label: "Truecolor",
        status: "supported",
        source: "COLORTERM",
        details: ["truecolor"]
      }
    ],
    browser: {
      density,
      theme: themeId,
      reducedMotion: "browser-managed",
      rawDebugVisible: false,
      defaultPanelLayout: "cockpit",
      localStateReset: "available",
      source: "AgentScope browser defaults",
      redacted: true
    },
    actions: {
      switchModel: "fail-closed",
      switchTheme: "fail-closed",
      resetLocalState: "local-api"
    },
    warnings: []
  };
}

function memoryApiResponse(title = "project session summaries") {
  return {
    schemaVersion: 1,
    enabled: true,
    status: "enabled",
    root: "~/.grok/memory",
    enabledReasons: ["GROK_MEMORY=1"],
    disabledReasons: [],
    warnings: [],
    settings: {
      env: "enabled",
      cli: "unset",
      configEnabled: true,
      watcherEnabled: true,
      initialInjectionEnabled: true,
      searchMaxResults: 6,
      retentionDays: 14,
      configSources: ["~/.grok/config.toml"]
    },
    states: {
      disabledByPolicy: false,
      disabledByPolicyReasons: [],
      retention: "configured",
      retentionDays: 14,
      staleIndex: "stale"
    },
    actions: {
      open: "redacted-preview",
      preview: "redacted-preview",
      edit: "fail-closed",
      delete: "fail-closed",
      search: "metadata-only",
      clear: "fail-closed",
      export: "metadata-json",
      import: "fail-closed",
      rebuildIndex: "fail-closed"
    },
    items: [
      {
        id: "global-memory",
        kind: "global",
        scope: "global",
        title: "Global MEMORY.md",
        path: "~/.grok/memory/MEMORY.md",
        exists: true,
        bytes: 120,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        entries: null,
        redacted: true,
        previewAvailable: true,
        stale: false,
        staleReason: null
      },
      {
        id: "sessions-project",
        kind: "sessions",
        scope: "project",
        title,
        path: "~/.grok/memory/project/sessions",
        exists: true,
        bytes: 80,
        modifiedAt: "2026-05-18T00:00:01.000Z",
        entries: 2,
        redacted: true,
        previewAvailable: false,
        stale: true,
        staleReason: "Memory metadata is older than 30 days."
      }
    ]
  };
}

function memoryPreviewApiResponse() {
  return {
    schemaVersion: 1,
    itemId: "global-memory",
    title: "Global MEMORY.md",
    sourcePath: "~/.grok/memory/MEMORY.md",
    content: "[redacted memory preview]",
    redacted: true,
    truncated: false,
    originalBytes: 24,
    maxBytes: 12288
  };
}

function headlessRunApiResponse() {
  return {
    schemaVersion: 1,
    ok: true,
    preview: buildHeadlessCommand({ ...defaultHeadlessOptions(), executionMode: "run-safe" }),
    exitCode: 0,
    stdoutBytes: 27,
    stderrBytes: 0,
    timedOut: false,
    summary: summarizeHeadlessExit(0, JSON.stringify({ text: "safe run", sessionId: "s1" }), "", "json")
  };
}

function hookPluginApiResponse(name = "Project Guard") {
  return {
    schemaVersion: 1,
    plugins: [
      {
        id: `project:guard:${name}`,
        name,
        version: "1.0.0",
        description: "Blocks unsafe commands.",
        scope: "project",
        path: "/repo/.grok/plugins/guard",
        enabled: true,
        trust: "untrusted",
        trustRequired: true,
        skills: ["safe-review"],
        agents: ["guard-agent"],
        hooks: ["PreToolUse"],
        mcpServers: [],
        lspServers: [],
        conflicts: [],
        source: "project .grok/plugins"
      }
    ],
    hooks: [
      {
        id: "/repo/.grok/hooks/pre-tool.json:PreToolUse:0:0",
        event: "PreToolUse",
        matcher: "Bash",
        transport: "command",
        command: "bin/safe-shell.sh",
        url: null,
        timeoutSec: 5,
        source: "project",
        sourcePath: "/repo/.grok/hooks/pre-tool.json",
        trusted: false,
        enabled: true,
        status: "enabled",
        lastResult: null,
        pluginName: null,
        redacted: false,
        failurePolicy: "fail-open-except-explicit-deny",
        stdinEnvelope: "full hook event JSON on stdin",
        stdoutDecision: "stdout JSON allow/deny decision is respected",
        exitCodeBehavior: "0 allows; 2 denies; other nonzero exits fail open",
        failOpenBehavior: "timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies",
        reloadState: "manual reload available; AgentScope reload control fails closed",
        trustState: "requires project trust"
      }
    ],
    marketplaceSources: [],
    marketplaceStates: [
      {
        id: "unsigned-or-untrusted:project:guard:Project Guard",
        state: "unsigned_or_untrusted",
        severity: "blocked",
        summary: "Project Guard has executable components and is not trusted.",
        pluginName: name,
        source: "project .grok/plugins"
      }
    ],
    settings: {
      pluginsUiEnabled: true,
      disabledPlugins: [],
      extraPluginPaths: [],
      cliPluginDirs: [],
      configSources: ["/repo/.grok/config.toml"]
    },
    actions: {
      reloadHooks: "fail-closed",
      addHook: "fail-closed",
      removeHook: "fail-closed",
      enablePlugin: "fail-closed",
      disablePlugin: "fail-closed",
      trustPlugin: "fail-closed",
      untrustPlugin: "fail-closed",
      installPlugin: "fail-closed",
      updatePlugin: "fail-closed",
      uninstallPlugin: "fail-closed",
      reloadPlugins: "fail-closed"
    },
    warnings: []
  };
}

function skillsAgentsApiResponse(name = "Project Review") {
  return {
    schemaVersion: 1,
    skills: [
      {
        id: "skill:local:review",
        name,
        description: "Review the current project.",
        path: "/repo/.grok/skills/review/SKILL.md",
        scope: "local",
        priority: 60,
        active: true,
        overriddenBy: null,
        conflicts: [],
        arguments: ["target"],
        allowedTools: ["read_file"],
        userInvocable: true,
        pluginName: null,
        source: "local .grok/skills",
        contentPreviewAvailable: true,
        redacted: true
      }
    ],
    agents: [
      {
        id: "agent:built-in:general-purpose",
        name: "general-purpose",
        description: "Default worker.",
        path: "~/.grok/bundled/agents/general-purpose.md",
        scope: "built-in",
        builtIn: true,
        enabled: true,
        capabilityMode: "all",
        model: "inherit",
        promptFile: null,
        permissionMode: "default",
        agentsMd: true,
        source: "bundled agents",
        redacted: true,
        conflicts: []
      }
    ],
    personas: [
      {
        id: "persona:built-in:reviewer",
        name: "reviewer",
        description: "Reviews code.",
        path: "built-in",
        scope: "built-in",
        enabled: true,
        instructionsSource: null,
        source: "built-in personas",
        redacted: true,
        conflicts: []
      }
    ],
    settings: {
      skills: {
        configSources: ["~/.grok/config.toml"],
        extraSkillPaths: [],
        ignoredSkillPaths: []
      },
      subagents: {
        enabled: true,
        env: "unset",
        configEnabled: true,
        defaultModel: "grok-build",
        depthLimit: 3,
        toggles: {},
        modelOverrides: {},
        configSources: ["~/.grok/config.toml"]
      }
    },
    actions: {
      previewSkill: "redacted-preview",
      invokeSkill: "fail-closed",
      skillify: "fail-closed",
      createSkill: "fail-closed",
      spawnSubagent: "fail-closed",
      resumeSubagent: "fail-closed",
      createWorktree: "fail-closed",
      applyWorktree: "fail-closed"
    },
    warnings: []
  };
}

function skillPreviewApiResponse() {
  return {
    schemaVersion: 1,
    skillId: "skill:local:review",
    title: "Project Review",
    sourcePath: "/repo/.grok/skills/review/SKILL.md",
    content: "redacted skill body",
    redacted: true,
    truncated: false,
    originalBytes: 19,
    maxBytes: 12288
  };
}

function diagnosticsResponse() {
  return {
    schemaVersion: 1,
    generatedAt: "2026-05-18T00:00:00.000Z",
    startedAt: "2026-05-18T00:00:00.000Z",
    process: {
      connection: "connected",
      promptStatus: "idle",
      sessionId: "session-1",
      eventSequence: 1,
      errorCount: 0,
      reconnectAttempts: 0
    },
    websocket: {
      activeClients: 1,
      listenerCount: 1,
      rejectedMessages: 0,
      droppedMessages: 0
    },
    http: {
      localOnly: true,
      debugRaw: false
    },
    localState: {
      enabled: false
    }
  };
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

function memoryLocalStorage() {
  const values = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    clear: vi.fn(() => values.clear())
  };
}
