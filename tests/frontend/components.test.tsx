import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DadPanel } from "../../src/components/DadPanel";
import { HookPluginInspector } from "../../src/components/HookPluginInspector";
import { McpExplorer } from "../../src/components/McpExplorer";
import { MemoryBrowser } from "../../src/components/MemoryBrowser";
import { MessageStream } from "../../src/components/MessageStream";
import { PermissionPanel } from "../../src/components/PermissionPanel";
import { PlanPanel } from "../../src/components/PlanPanel";
import { PromptComposer } from "../../src/components/PromptComposer";
import { SafetyBanner } from "../../src/components/SafetyBanner";
import { SessionControls } from "../../src/components/SessionControls";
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
    render(
      <PromptComposer templates={promptTemplates} disabled={false} onSubmit={onSubmit} />
    );

    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.stringContaining("Explore this repository"));
  });

  it("renders message and thought streams", () => {
    render(<MessageStream messages={[message("Hello "), message("world")]} />);
    expect(screen.getByText("Hello world")).toBeInTheDocument();

    render(<ThoughtPanel thoughts={[thought("checking files")]} />);
    expect(screen.getByText("checking files")).toBeInTheDocument();
  });

  it("renders tool timeline and plan entries", () => {
    render(<ToolCallTimeline tools={[tool("x.ai/fs/read_file")]} debugRaw={false} />);
    expect(screen.getByText("x.ai/fs/read_file")).toBeInTheDocument();
    expect(screen.getByText("read")).toBeInTheDocument();

    render(<PlanPanel entries={[{ id: "1", text: "Inspect repo", status: "done" }]} />);
    expect(screen.getByText("Inspect repo")).toBeInTheDocument();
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
