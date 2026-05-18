import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DadPanel } from "../../src/components/DadPanel";
import { EventLog } from "../../src/components/EventLog";
import { HookPluginInspector } from "../../src/components/HookPluginInspector";
import { McpExplorer } from "../../src/components/McpExplorer";
import { MemoryBrowser } from "../../src/components/MemoryBrowser";
import { MessageStream } from "../../src/components/MessageStream";
import { PermissionPanel } from "../../src/components/PermissionPanel";
import { PlanPanel } from "../../src/components/PlanPanel";
import { PromptComposer } from "../../src/components/PromptComposer";
import { SafetyBanner } from "../../src/components/SafetyBanner";
import { SessionControls } from "../../src/components/SessionControls";
import { SessionHeader } from "../../src/components/SessionHeader";
import { SetupDoctor } from "../../src/components/SetupDoctor";
import { ThoughtPanel } from "../../src/components/ThoughtPanel";
import { ToolCallTimeline } from "../../src/components/ToolCallTimeline";
import { initialServerState } from "../../src/lib/dashboardState";
import { dadUnavailable, memoryFixtures, pluginFixtures } from "../../src/lib/featureFixtures";
import { promptTemplates } from "../../src/lib/promptTemplates";
import type {
  AgentMessageChunkEvent,
  AgentThoughtChunkEvent,
  PermissionRequestedEvent,
  ToolCallEvent
} from "../../src/lib/events";

describe("dashboard components", () => {
  it("sends prompt text from composer", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <PromptComposer
        templates={promptTemplates}
        disabled={false}
        running={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.stringContaining("Explore this repository"));
    expect(screen.getByRole("button", { name: /^stop$/i })).toBeDisabled();
  });

  it("handles prompt template changes, empty templates, and disabled submits", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <PromptComposer
        templates={[
          { id: "write", label: "Write", body: "Write code", readOnly: false },
          { id: "read", label: "Read", body: "Read code", readOnly: true }
        ]}
        disabled={false}
        running={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    fireEvent.change(screen.getByLabelText(/prompt template/i), {
      target: { value: "read" }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Read code");
    fireEvent.change(screen.getByLabelText(/prompt template/i), {
      target: { value: "missing" }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("");
    expect(screen.getByRole("button", { name: /send prompt/i })).toBeDisabled();

    const { unmount } = render(
      <PromptComposer
        templates={[]}
        disabled={true}
        running={true}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );
    expect(screen.getAllByRole("button", { name: /send prompt/i }).at(-1)).toBeDisabled();
    const stopButtons = screen.getAllByRole("button", { name: /^stop$/i });
    fireEvent.click(stopButtons.at(-1) as HTMLElement);
    expect(onCancel).toHaveBeenCalledOnce();
    unmount();
  });

  it("renders message and thought streams", () => {
    render(<MessageStream messages={[message("Hello "), message("world")]} />);
    expect(screen.getByText("Hello world")).toBeInTheDocument();

    render(<ThoughtPanel thoughts={[thought("checking files")]} />);
    expect(screen.getByText("checking files")).toBeInTheDocument();
  });

  it("renders process lifecycle and error labels in the event log", () => {
    render(
      <EventLog
        debugRaw={false}
        events={[
          {
            id: "proc",
            type: "process_lifecycle",
            timestamp: new Date().toISOString(),
            phase: "stderr",
            summary: "stderr"
          },
          {
            id: "err",
            type: "error",
            timestamp: new Date().toISOString(),
            message: "boom",
            code: "E_TEST",
            recoverable: true
          },
          message("hello")
        ]}
      />
    );

    expect(screen.getByText("process_lifecycle:stderr")).toBeInTheDocument();
    expect(screen.getByText("error:E_TEST")).toBeInTheDocument();
    expect(screen.getByText("agent_message_chunk")).toBeInTheDocument();
  });

  it("renders empty streams and scrolls when the DOM supports it", () => {
    const scrollIntoView = vi.fn();
    const previous = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;

    const { rerender } = render(<MessageStream messages={[]} />);
    expect(screen.getByText(/Prompt Grok Build/i)).toBeInTheDocument();
    rerender(<MessageStream messages={[message("Scrolled")]} />);
    expect(scrollIntoView).toHaveBeenCalled();

    Element.prototype.scrollIntoView = previous;
  });

  it("renders tool timeline and plan entries", () => {
    render(<ToolCallTimeline tools={[tool("x.ai/fs/read_file")]} debugRaw={false} />);
    expect(screen.getByText("x.ai/fs/read_file")).toBeInTheDocument();
    expect(screen.getByText("read")).toBeInTheDocument();

    render(<PlanPanel entries={[{ id: "1", text: "Inspect repo", status: "done" }]} />);
    expect(screen.getByText("Inspect repo")).toBeInTheDocument();
  });

  it("renders detailed tool call branches", () => {
    render(
      <ToolCallTimeline
        debugRaw={true}
        tools={[
          {
            ...tool("x.ai/fs/write_file"),
            status: "completed",
            risk: "write",
            arguments: { path: "TODO.md" },
            raw: { safe: true }
          },
          {
            ...tool("x.ai/unknown"),
            status: "pending",
            risk: "unknown",
            arguments: undefined,
            raw: undefined
          }
        ]}
      />
    );

    expect(screen.getByText("x.ai/fs/write_file")).toBeInTheDocument();
    expect(screen.getByText(/TODO.md/)).toBeInTheDocument();
    expect(screen.getByText("Raw")).toBeInTheDocument();
    expect(screen.getByText("x.ai/unknown")).toBeInTheDocument();
  });

  it("renders permission states and blocks unsupported approval", () => {
    const onDecision = vi.fn();
    render(
      <PermissionPanel
        permissions={[permission("unsupported")]}
        debugRaw={false}
        onDecision={onDecision}
      />
    );

    expect(screen.getByText(/fails closed/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /approve/i })).toBeDisabled();
  });

  it("handles pending permission decisions and raw payloads", () => {
    const onDecision = vi.fn();
    render(
      <PermissionPanel
        permissions={[
          {
            ...permission("pending"),
            requestId: "req-1",
            raw: { command: "npm test" }
          },
          {
            ...permission("blocked"),
            id: "blocked",
            requestId: null
          }
        ]}
        debugRaw={true}
        onDecision={onDecision}
      />
    );

    fireEvent.click(screen.getAllByRole("button", { name: /approve/i })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /deny/i })[0]);

    expect(onDecision).toHaveBeenCalledWith("req-1", "approved");
    expect(onDecision).toHaveBeenCalledWith("req-1", "denied");
    expect(screen.getByText(/npm test/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /deny/i })[1]).toBeDisabled();
  });

  it("renders expanded feature panels", () => {
    render(<McpExplorer servers={[]} />);
    expect(screen.getByText(/No MCP servers configured/i)).toBeInTheDocument();

    render(
      <McpExplorer
        servers={[
          {
            name: "mock-mcp",
            command: "node",
            args: ["server.js"],
            enabled: true,
            status: "connected",
            tools: [{ name: "read_repo", risk: "read" }]
          }
        ]}
      />
    );
    expect(screen.getByText("mock-mcp")).toBeInTheDocument();
    expect(screen.getByText("read_repo")).toBeInTheDocument();

    render(<MemoryBrowser items={memoryFixtures} />);
    expect(screen.getByText("Architecture decision")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/search memory/i), {
      target: { value: "private" }
    });
    expect(screen.getByText("Private setup note")).toBeInTheDocument();

    render(<HookPluginInspector plugins={pluginFixtures} />);
    expect(screen.getByText("Core Grok Build plugins")).toBeInTheDocument();

    render(<DadPanel state={dadUnavailable} />);
    expect(screen.getByText(/DAD plugin not detected/i)).toBeInTheDocument();
  });

  it("renders empty and fallback states for roadmap panels", () => {
    render(
      <DadPanel
        state={{
          available: true,
          supervision: "Active supervision",
          loops: ["plan"],
          watchdogs: ["timeout"],
          evidenceGates: ["tests"]
        }}
      />
    );
    expect(screen.getByText("available")).toBeInTheDocument();
    expect(screen.getByText("plan")).toBeInTheDocument();

    render(<HookPluginInspector plugins={[]} />);
    expect(screen.getByText(/No plugin metadata loaded/i)).toBeInTheDocument();
    render(
      <HookPluginInspector
        plugins={[
          {
            id: "trusted",
            name: "Trusted",
            trust: "trusted",
            hooks: [],
            skills: []
          }
        ]}
      />
    );
    expect(screen.getByText("Trusted")).toBeInTheDocument();
    expect(screen.getAllByText(/none/i)).not.toHaveLength(0);

    render(<MemoryBrowser items={[]} />);
    expect(screen.getByText(/Memory APIs unavailable/i)).toBeInTheDocument();
  });

  it("renders MCP fallback metadata branches", () => {
    render(
      <McpExplorer
        servers={[
          { name: "unknown", enabled: true },
          { name: "disabled", enabled: false },
          { name: "remote", enabled: true, url: "http://127.0.0.1:3000/mcp" },
          {
            name: "tool-without-risk",
            enabled: true,
            tools: [{ name: "list_sessions" }]
          }
        ]}
      />
    );

    expect(screen.getAllByText("unknown").length).toBeGreaterThan(1);
    expect(screen.getAllByText("disabled").length).toBeGreaterThan(1);
    expect(screen.getByText("http://127.0.0.1:3000/mcp")).toBeInTheDocument();
    expect(screen.getAllByText("local MCP server")).not.toHaveLength(0);
    expect(screen.getByText("list_sessions")).toBeInTheDocument();
  });

  it("renders safety and session controls", () => {
    const onNew = vi.fn();
    const onLoad = vi.fn();
    const onCopy = vi.fn();
    const state = {
      ...initialServerState,
      connection: "connected" as const,
      session: { sessionId: "s1", workspace: "/repo" }
    };

    render(<SafetyBanner state={state} />);
    expect(screen.getByText(/Local-only bind active/i)).toBeInTheDocument();

    render(
      <SessionControls
        state={state}
        onNewSession={onNew}
        onLoadSession={onLoad}
        onCopySession={onCopy}
      />
    );
    fireEvent.change(screen.getByLabelText(/load session id/i), {
      target: { value: "existing" }
    });
    fireEvent.click(screen.getByRole("button", { name: /^load$/i }));
    expect(onLoad).toHaveBeenCalledWith("existing");
  });

  it("renders setup doctor pending, success, error, and remediation states", () => {
    const onRefresh = vi.fn();
    const { rerender } = render(
      <SetupDoctor
        report={null}
        loading={true}
        error=""
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByText("Setup Doctor")).toBeInTheDocument();
    expect(screen.getByText(/Checking local setup/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /refresh setup doctor/i })).toBeDisabled();

    rerender(
      <SetupDoctor
        report={{
          schemaVersion: 1,
          ok: true,
          generatedAt: "2026-05-18T00:00:00.000Z",
          checks: [{ id: "node-version", ok: true, severity: "error", message: "Node ok." }]
        }}
        loading={false}
        error=""
        onRefresh={onRefresh}
      />
    );
    expect(screen.getByText("ready")).toBeInTheDocument();
    expect(screen.getByText("node-version")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /refresh setup doctor/i }));
    expect(onRefresh).toHaveBeenCalledOnce();

    rerender(
      <SetupDoctor
        report={{
          schemaVersion: 1,
          ok: false,
          generatedAt: "2026-05-18T00:00:00.000Z",
          checks: [
            {
              id: "grok-binary",
              ok: false,
              severity: "warning",
              message: "Grok missing.",
              remediation: {
                label: "Install Grok.",
                command: "curl -fsSL https://x.ai/cli/install.sh | bash",
                docs: "~/.grok/README.md#installation"
              }
            },
            {
              id: "raw-debug",
              ok: false,
              severity: "error",
              message: "Raw debug enabled."
            },
            {
              id: "envrc",
              ok: false,
              severity: "warning",
              message: "Review envrc.",
              remediation: {
                label: "Review shell env.",
                docs: "docs/safety.md"
              }
            }
          ]
        }}
        loading={false}
        error="doctor failed"
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByText("needs attention")).toBeInTheDocument();
    expect(screen.getByText("doctor failed")).toBeInTheDocument();
    const command = screen.getByDisplayValue("curl -fsSL https://x.ai/cli/install.sh | bash");
    fireEvent.focus(command);
    expect(command).toBeInTheDocument();
    expect(screen.getByText("~/.grok/README.md#installation")).toBeInTheDocument();
    expect(screen.getByText("Raw debug enabled.")).toBeInTheDocument();
    expect(screen.getByText("docs/safety.md")).toBeInTheDocument();
  });

  it("renders warning safety states, session errors, and header actions", () => {
    const onNew = vi.fn();
    const onLoad = vi.fn();
    const onCopy = vi.fn();
    const riskyState = {
      ...initialServerState,
      connection: "error" as const,
      promptStatus: "running" as const,
      session: { sessionId: null, workspace: "/repo" },
      localOnly: false,
      debugRaw: true,
      yoloWarning: true,
      errors: ["load failed"]
    };

    render(<SafetyBanner state={riskyState} />);
    expect(screen.getByText(/Non-local bind detected/i)).toBeInTheDocument();
    expect(screen.getByText(/Raw ACP payloads enabled/i)).toBeInTheDocument();
    expect(screen.getByText(/--yolo.*configured/i)).toBeInTheDocument();

    render(
      <SessionControls
        state={riskyState}
        onNewSession={onNew}
        onLoadSession={onLoad}
        onCopySession={onCopy}
      />
    );
    expect(screen.getByText("load failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^new$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^copy$/i })).toBeDisabled();

    render(
      <SessionHeader
        state={{
          ...riskyState,
          connection: "connected",
          session: { sessionId: "s1", workspace: "/repo" }
        }}
        copied={true}
        onCopySession={onCopy}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /copy session id/i }));
    expect(onCopy).toHaveBeenCalled();
    expect(screen.getByText("prompt running")).toBeInTheDocument();
  });
});

function message(text: string): AgentMessageChunkEvent {
  return {
    id: text,
    type: "agent_message_chunk",
    timestamp: new Date().toISOString(),
    text
  };
}

function thought(text: string): AgentThoughtChunkEvent {
  return {
    id: text,
    type: "agent_thought_chunk",
    timestamp: new Date().toISOString(),
    text
  };
}

function tool(name: string): ToolCallEvent {
  return {
    id: name,
    type: "tool_call",
    timestamp: new Date().toISOString(),
    name,
    status: "started",
    risk: "read"
  };
}

function permission(status: PermissionRequestedEvent["status"]): PermissionRequestedEvent {
  return {
    id: "p1",
    type: "permission_requested",
    timestamp: new Date().toISOString(),
    requestId: "r1",
    method: "x.ai/terminal/create",
    status,
    summary: "Permission request fails closed until mapped.",
    workspace: "/repo",
    risk: "unknown"
  };
}
