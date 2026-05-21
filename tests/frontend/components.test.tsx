import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "../../src/components/AppShell";
import { BackgroundTasksPanel } from "../../src/components/BackgroundTasksPanel";
import { CommandPalette } from "../../src/components/CommandPalette";
import { ConnectionRecoveryPanel } from "../../src/components/ConnectionRecoveryPanel";
import { ConfigPanel } from "../../src/components/ConfigPanel";
import { DadPanel } from "../../src/components/DadPanel";
import { DiffViewer } from "../../src/components/DiffViewer";
import { ErrorBoundary } from "../../src/components/ErrorBoundary";
import { EventLog } from "../../src/components/EventLog";
import { EventInspector } from "../../src/components/EventInspector";
import { ExportDialog } from "../../src/components/ExportDialog";
import { ExtensionPanelHost } from "../../src/components/ExtensionPanelHost";
import { GrokSessionBrowser } from "../../src/components/GrokSessionBrowser";
import { HeadlessLab } from "../../src/components/HeadlessLab";
import { HookPluginInspector } from "../../src/components/HookPluginInspector";
import { InspectorRail } from "../../src/components/InspectorRail";
import { LeftRailNav } from "../../src/components/LeftRailNav";
import { LocalStateManager } from "../../src/components/LocalStateManager";
import { McpExplorer } from "../../src/components/McpExplorer";
import { MemoryBrowser } from "../../src/components/MemoryBrowser";
import { MessageStream } from "../../src/components/MessageStream";
import { PerformanceDiagnosticsPanel } from "../../src/components/PerformanceDiagnosticsPanel";
import { PermissionCockpit } from "../../src/components/PermissionCockpit";
import { PermissionPanel } from "../../src/components/PermissionPanel";
import { PlanPanel } from "../../src/components/PlanPanel";
import { PromptComposer } from "../../src/components/PromptComposer";
import { PromptDock } from "../../src/components/PromptDock";
import {
  RunTimeline,
  filterTimelineEntries,
  timelineEntriesFromEvents
} from "../../src/components/RunTimeline";
import { RulesInspector } from "../../src/components/RulesInspector";
import { SandboxPanel } from "../../src/components/SandboxPanel";
import { SafetyBanner } from "../../src/components/SafetyBanner";
import { SessionControls } from "../../src/components/SessionControls";
import { SessionBrowser } from "../../src/components/SessionBrowser";
import { SessionHeader } from "../../src/components/SessionHeader";
import { SessionsPanel } from "../../src/components/SessionsPanel";
import { SetupDoctor } from "../../src/components/SetupDoctor";
import { StatusBar } from "../../src/components/StatusBar";
import {
  SubagentsPanel,
  subagentTasksFromTools
} from "../../src/components/SubagentsPanel";
import { TerminalDiagnosticsPanel } from "../../src/components/TerminalDiagnosticsPanel";
import { ThemeSettings } from "../../src/components/ThemeSettings";
import { ThoughtPanel } from "../../src/components/ThoughtPanel";
import { TimelineItem, type TimelineEntry } from "../../src/components/TimelineItem";
import { ToolCallTimeline } from "../../src/components/ToolCallTimeline";
import { initialServerState } from "../../src/lib/dashboardState";
import {
  AGENCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
  PROMPT_DRAFT_MAX_CHARS
} from "../../src/lib/browserStorage";
import { dadUnavailable } from "../../src/lib/featureFixtures";
import {
  AGENCOPE_HEADLESS_LAB_SCHEMA_VERSION,
  buildHeadlessCommand,
  defaultHeadlessOptions
} from "../../src/lib/headlessLab";
import {
  clearExtensionRegistryForTests,
  registerPanel,
  registerTimelineRenderer
} from "../../src/lib/extensions";
import { createReplayBundle } from "../../src/lib/observability";
import { PERFORMANCE_LIMITS, createPerformanceSnapshot } from "../../src/lib/performance";
import { promptTemplates } from "../../src/lib/promptTemplates";
import { defaultTimelineControlsState } from "../../src/lib/timeline";
import type {
  AgentMessageChunkEvent,
  AgenCopeEvent,
  AgentThoughtChunkEvent,
  PermissionRequestedEvent,
  ToolCallEvent
} from "../../src/lib/events";

describe("dashboard components", () => {
  afterEach(() => {
    clearExtensionRegistryForTests();
  });

  it("renders the cockpit shell slots with landmarks", () => {
    const { container } = render(
      <AppShell
        header={<div>Header slot</div>}
        leftRail={<div>Left rail slot</div>}
        timeline={<div>Timeline slot</div>}
        inspector={<div>Inspector slot</div>}
        promptDock={<div>Prompt dock slot</div>}
        status={<div>Status slot</div>}
      />
    );

    expect(container.querySelector(".app-frame")).toHaveClass("density-comfortable");
    expect(container.querySelector(".app-frame")).toHaveClass("theme-dark");
    expect(screen.getByRole("banner")).toHaveTextContent("Header slot");
    expect(screen.getByRole("navigation", { name: "AgenCope navigation and setup" })).toHaveTextContent("Left rail slot");
    expect(screen.getByRole("main", { name: "Agent run timeline" })).toHaveTextContent("Timeline slot");
    expect(screen.getByRole("complementary", { name: "Selected event inspector" })).toHaveTextContent("Inspector slot");
    expect(container.querySelector(".inspector-drawer")).toHaveAttribute("open");
    expect(container.querySelector(".inspector-drawer-summary")).toHaveTextContent("Inspector");
    (container.querySelector(".inspector-drawer-summary") as HTMLElement).focus();
    expect(container.querySelector(".inspector-drawer-summary")).toHaveFocus();
    expect(screen.getByText("Prompt dock slot")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Status slot");
  });

  it("applies compact cockpit density", () => {
    const { container } = render(
      <AppShell
        density="compact"
        header={<div>Header slot</div>}
        leftRail={<div>Left rail slot</div>}
        timeline={<div>Timeline slot</div>}
        inspector={<div>Inspector slot</div>}
        promptDock={<div>Prompt dock slot</div>}
        status={<div>Status slot</div>}
      />
    );

    expect(container.querySelector(".app-frame")).toHaveClass("density-compact");
  });

  it("applies light cockpit theme", () => {
    const { container } = render(
      <AppShell
        theme="light"
        header={<div>Header slot</div>}
        leftRail={<div>Left rail slot</div>}
        timeline={<div>Timeline slot</div>}
        inspector={<div>Inspector slot</div>}
        promptDock={<div>Prompt dock slot</div>}
        status={<div>Status slot</div>}
      />
    );

    expect(container.querySelector(".app-frame")).toHaveClass("theme-light");
  });

  it("renders left rail navigation, workspace status, templates, and saved-run counts", () => {
    const onNavigate = vi.fn();
    const onRunTemplate = vi.fn();
    render(
      <LeftRailNav
        state={{
          ...initialServerState,
          connection: "connected",
          promptStatus: "idle",
          localOnly: true,
          session: {
            sessionId: "session-1",
            workspace: "/home/tetsuo/git/agencope"
          }
        }}
        templates={promptTemplates}
        recentSessionCount={3}
        recentWorkspaces={[{
          path: "/home/tetsuo/git/agencope",
          lastSessionId: "session-1",
          updatedAt: "2026-05-18T00:00:00.000Z"
        }]}
        savedRunCount={12}
        commandCount={9}
        doctorStatus="attention"
        onNavigate={onNavigate}
        onRunTemplate={onRunTemplate}
      />
    );

    expect(screen.getByRole("navigation", { name: /primary cockpit navigation/i })).toBeInTheDocument();
    expect(screen.getAllByText(".../tetsuo/git/agencope").length).toBeGreaterThan(1);
    expect(screen.getByLabelText(/recent workspaces/i)).toHaveTextContent("session-1");
    fireEvent.click(screen.getByRole("button", { name: /Sessions/i }));
    fireEvent.click(screen.getByRole("button", { name: /Saved runs/i }));
    fireEvent.click(screen.getByRole("button", { name: /Repo architecture tour/i }));

    expect(onNavigate).toHaveBeenNthCalledWith(1, "sessions");
    expect(onNavigate).toHaveBeenNthCalledWith(2, "events");
    expect(onRunTemplate).toHaveBeenCalledWith(promptTemplates[0]);
  });

  it("announces high-level status changes without streaming every token", () => {
    render(<StatusBar state={initialServerState} errors={["Recoverable"]} />);

    expect(screen.getByText("Connection: idle").closest(".status-bar")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("Connection: idle").closest(".status-bar")).toHaveAttribute("aria-atomic", "true");
    expect(screen.getByText("Errors: 1")).toBeInTheDocument();
  });

  it("renders run timeline states and selects entries", () => {
    const onSelect = vi.fn();
    const timelineProps = defaultTimelineProps(onSelect);
    const events = allTimelineEvents();
    render(<RunTimeline events={[]} selectedId={null} {...timelineProps} />);
    expect(screen.getByText(/No run activity yet/i)).toBeInTheDocument();

    render(<RunTimeline events={events} selectedId="tool" {...timelineProps} />);
    fireEvent.click(screen.getByRole("button", { name: /Assistant message/i }));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "msg" }));
    expect(screen.getByText(`${events.length} of ${events.length}`)).toBeInTheDocument();
    expect(screen.getByText("User prompt")).toBeInTheDocument();
    expect(screen.getByText("Summarize the current run")).toBeInTheDocument();
    expect(screen.getByText("Assistant message")).toBeInTheDocument();
    expect(screen.getByText("Thought")).toBeInTheDocument();
    expect(screen.getByText("x.ai/fs/read_file")).toBeInTheDocument();
    expect(screen.getByText("hook Safe Shell allowed stdout ok")).toBeInTheDocument();
    expect(screen.getByText("Hook failure")).toBeInTheDocument();
    expect(screen.getByText("Safe Shell failed open")).toBeInTheDocument();
    expect(screen.getByText("Diff")).toBeInTheDocument();
    expect(screen.getByText("Diff completed for src/App.tsx.")).toBeInTheDocument();
    expect(screen.getByText("File change")).toBeInTheDocument();
    expect(screen.getByText("Terminal task")).toBeInTheDocument();
    expect(screen.getByText("Background task")).toBeInTheDocument();
    expect(screen.getByText("MCP tool")).toBeInTheDocument();
    expect(screen.getByText("Memory")).toBeInTheDocument();
    expect(screen.getByText("Hook event")).toBeInTheDocument();
    expect(screen.getByText("Plugin event")).toBeInTheDocument();
    expect(screen.getByText("Plan update")).toBeInTheDocument();
    expect(screen.getByText("Permission request")).toBeInTheDocument();
    expect(screen.getByText("Unsupported request")).toBeInTheDocument();
    expect(screen.getByText("Extension audit")).toBeInTheDocument();
    expect(screen.getByText("Blocked terminal request")).toBeInTheDocument();
    expect(screen.getByText("Permission audit")).toBeInTheDocument();
    expect(screen.getByText("Session notification")).toBeInTheDocument();
    expect(screen.getByText("Turn completed")).toBeInTheDocument();
    expect(screen.getByText("Process lifecycle")).toBeInTheDocument();
    expect(screen.getByText("Session ready")).toBeInTheDocument();
    expect(screen.getByText("raw/method")).toBeInTheDocument();
    expect(screen.getByText("E_TEST")).toBeInTheDocument();
  });

  it("contains extension timeline renderer failures inline", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    function StableRenderer() {
      return <span>Extension renderer output</span>;
    }
    function BrokenRenderer() {
      throw new Error("extension renderer crashed");
      return <span />;
    }
    registerTimelineRenderer({
      id: "stable-renderer",
      eventType: "agent_message_chunk",
      component: StableRenderer,
      priority: 10
    });
    registerTimelineRenderer({
      id: "broken-renderer",
      eventType: "agent_message_chunk",
      component: BrokenRenderer,
      priority: 5
    });

    render(
      <RunTimeline
        events={[{
          id: "msg",
          type: "agent_message_chunk",
          timestamp: "2026-05-18T00:00:00.000Z",
          text: "hello from extension host"
        }]}
        selectedId="msg"
        debugRaw={true}
        {...defaultTimelineProps(vi.fn())}
      />
    );

    expect(screen.getByText("Extension renderer output")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Timeline extension broken-renderer failed: extension renderer crashed"
    );
    consoleError.mockRestore();
  });

  it("surfaces MCP search_tool and use_tool events in timeline, inspector, and tools panel", () => {
    const events = mcpToolEvents();
    const onSelect = vi.fn();
    const timeline = render(
      <RunTimeline
        events={events}
        selectedId="mcp-use"
        query=""
        filters={mcpOnlyFilters()}
        followStream={false}
        scrollAnchorId={null}
        onSelect={onSelect}
        onQueryChange={vi.fn()}
        onFilterChange={vi.fn()}
        onFollowStreamChange={vi.fn()}
        onScrollAnchorChange={vi.fn()}
      />
    );

    expect(within(timeline.container).getByText("2 of 2")).toBeInTheDocument();
    expect(within(timeline.container).getByText("x.ai/mcp/search_tool")).toBeInTheDocument();
    fireEvent.click(
      within(timeline.container)
        .getByText("x.ai/mcp/use_tool")
        .closest("button") as HTMLButtonElement
    );
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
      id: "mcp-use",
      title: "x.ai/mcp/use_tool",
      summary: "completed x.ai/mcp/use_tool"
    }));

    const entries = timelineEntriesFromEvents(events);
    const selected = entries.find((entry) => entry.id === "mcp-use") as TimelineEntry;
    const onCopy = vi.fn();
    const inspector = render(
      <InspectorRail entry={selected} entries={entries} debugRaw={false} onCopy={onCopy} />
    );

    expect(within(inspector.container).getByText("x.ai/mcp/use_tool")).toBeInTheDocument();
    expect(within(inspector.container).getByText("completed x.ai/mcp/use_tool")).toBeInTheDocument();
    fireEvent.click(within(inspector.container).getByRole("button", { name: /copy selected event json/i }));
    expect(onCopy).toHaveBeenCalledWith(expect.stringContaining('"category": "mcp"'));
    expect(onCopy).toHaveBeenCalledWith(expect.stringContaining('"name": "x.ai/mcp/use_tool"'));

    const toolsPanel = render(<ToolCallTimeline tools={events} debugRaw={false} />);
    expect(within(toolsPanel.container).getByText("x.ai/mcp/search_tool")).toBeInTheDocument();
    expect(within(toolsPanel.container).getByText("x.ai/mcp/use_tool")).toBeInTheDocument();
    expect(within(toolsPanel.container).getAllByText("mcp")).toHaveLength(2);
    expect(toolsPanel.container.textContent).toContain('"server": "docs"');
    expect(toolsPanel.container.textContent).toContain('"tool": "issues.get"');
  });

  it("filters, searches, follows, and anchors the run timeline", () => {
    const onSelect = vi.fn();
    const onQueryChange = vi.fn();
    const onFilterChange = vi.fn();
    const onFollowStreamChange = vi.fn();
    const onScrollAnchorChange = vi.fn();
    const scrollIntoView = vi.fn();
    const previousScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    const timelineState = defaultTimelineControlsState();
    const timelineEvents = allTimelineEvents();

    const { container, rerender } = render(
      <RunTimeline
        events={timelineEvents}
        selectedId={null}
        query="read_file"
        filters={timelineState.filters}
        followStream={true}
        scrollAnchorId={null}
        onSelect={onSelect}
        onQueryChange={onQueryChange}
        onFilterChange={onFilterChange}
        onFollowStreamChange={onFollowStreamChange}
        onScrollAnchorChange={onScrollAnchorChange}
      />
    );

    expect(screen.getByText(`1 of ${timelineEvents.length}`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/search timeline/i), {
      target: { value: "permission" }
    });
    expect(onQueryChange).toHaveBeenCalledWith("permission");
    fireEvent.click(screen.getByLabelText("tools"));
    expect(onFilterChange).toHaveBeenCalledWith("tools", false);
    fireEvent.click(screen.getByRole("button", { name: /follow stream/i }));
    expect(onFollowStreamChange).toHaveBeenCalledWith(false);
    expect(scrollIntoView).toHaveBeenCalled();

    const list = container.querySelector(".run-timeline-list") as HTMLOListElement;
    Object.defineProperties(list, {
      scrollHeight: { configurable: true, value: 300 },
      clientHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, value: 0 }
    });
    fireEvent.scroll(list);
    expect(onScrollAnchorChange).toHaveBeenCalledWith("tool");
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 2000 });
    Object.defineProperty(list, "scrollTop", { configurable: true, value: 1000 });
    fireEvent.scroll(list);
    expect(onScrollAnchorChange).toHaveBeenLastCalledWith(null);

    rerender(
      <RunTimeline
        events={allTimelineEvents()}
        selectedId={null}
        query="missing"
        filters={{ ...timelineState.filters, tools: false }}
        followStream={false}
        scrollAnchorId="tool"
        onSelect={onSelect}
        onQueryChange={onQueryChange}
        onFilterChange={onFilterChange}
        onFollowStreamChange={onFollowStreamChange}
        onScrollAnchorChange={onScrollAnchorChange}
      />
    );
    expect(screen.getByText(/No matching activity/i)).toBeInTheDocument();

    delete (Element.prototype as Partial<Element>).scrollIntoView;
    render(
      <RunTimeline
        events={allTimelineEvents()}
        selectedId={null}
        query=""
        filters={timelineState.filters}
        followStream={true}
        scrollAnchorId={null}
        onSelect={onSelect}
        onQueryChange={onQueryChange}
        onFilterChange={onFilterChange}
        onFollowStreamChange={onFollowStreamChange}
        onScrollAnchorChange={onScrollAnchorChange}
      />
    );
    Element.prototype.scrollIntoView = previousScrollIntoView;
    render(
      <RunTimeline
        events={allTimelineEvents()}
        selectedId={null}
        query=""
        filters={timelineState.filters}
        followStream={false}
        scrollAnchorId="tool"
        onSelect={onSelect}
        onQueryChange={onQueryChange}
        onFilterChange={onFilterChange}
        onFollowStreamChange={onFollowStreamChange}
        onScrollAnchorChange={onScrollAnchorChange}
      />
    );
    render(
      <RunTimeline
        events={allTimelineEvents()}
        selectedId={null}
        query=""
        filters={timelineState.filters}
        followStream={false}
        scrollAnchorId="missing-anchor"
        onSelect={onSelect}
        onQueryChange={onQueryChange}
        onFilterChange={onFilterChange}
        onFollowStreamChange={onFollowStreamChange}
        onScrollAnchorChange={onScrollAnchorChange}
      />
    );
  });

  it("maps timeline event metadata, truncates long text, and limits retained events", () => {
    const longMessage = "x".repeat(170);
    const manyEvents: AgenCopeEvent[] = Array.from({ length: 151 }, (_, index) => ({
      id: `event-${index}`,
      type: "agent_message_chunk",
      timestamp: new Date().toISOString(),
      text: index === 150 ? longMessage : `message ${index}`
    }));
    const entries = timelineEntriesFromEvents([
      ...manyEvents,
      {
        id: "raw-no-method",
        type: "raw_acp_event",
        timestamp: new Date().toISOString(),
        label: "Raw without method"
      }
    ]);

    expect(entries).toHaveLength(150);
    expect(entries[0].id).toBe("event-2");
    expect(entries.at(-2)?.summary).toHaveLength(160);
    expect(entries.at(-2)?.summary.endsWith("...")).toBe(true);
    expect(entries.at(-1)).toMatchObject({
      id: "raw-no-method",
      title: "Raw ACP event",
      summary: "Raw without method",
      status: undefined,
      risk: undefined
    });

    expect(timelineEntriesFromEvents([
      {
        id: "session-without-id",
        type: "session_ready",
        timestamp: new Date().toISOString(),
        session: { sessionId: null, workspace: "/repo" }
      }
    ])[0].summary).toBe("New session");
    expect(timelineEntriesFromEvents([
      {
        id: "prompt-complete",
        type: "prompt_result",
        timestamp: new Date().toISOString(),
        sessionId: "s1",
        requestId: 1,
        status: "complete",
        summary: "Prompt completed."
      }
    ])[0]).toMatchObject({
      title: "Prompt result",
      summary: "Prompt completed.",
      status: "complete"
    });

    const circularPayload: { self?: unknown } = {};
    circularPayload.self = circularPayload;
    expect(filterTimelineEntries([
      {
        id: "circular",
        type: "custom_event",
        title: "Circular",
        summary: "Circular payload",
        timestamp: new Date().toISOString(),
        payload: circularPayload
      }
    ], "missing", defaultTimelineControlsState().filters)).toEqual([]);
    expect(filterTimelineEntries([
      {
        id: "undefined-payload",
        type: "custom_event",
        title: "Undefined payload",
        summary: "No payload",
        timestamp: new Date().toISOString(),
        payload: undefined
      }
    ], "undefined-payload", defaultTimelineControlsState().filters)).toHaveLength(1);

    const timestamp = new Date().toISOString();
    const categoryTools = timelineEntriesFromEvents([
      {
        id: "terminal-tool",
        type: "tool_call",
        timestamp,
        name: "x.ai/terminal/create",
        status: "running",
        risk: "execute",
        category: "terminal"
      },
      {
        id: "mcp-tool",
        type: "tool_call",
        timestamp,
        name: "x.ai/mcp/list",
        status: "completed",
        risk: "read",
        category: "mcp"
      },
      {
        id: "memory-tool",
        type: "tool_call",
        timestamp,
        name: "x.ai/memory/search",
        status: "completed",
        risk: "read",
        category: "memory"
      },
      {
        id: "background-tool",
        type: "tool_call",
        timestamp,
        name: "x.ai/background/start",
        status: "running",
        risk: "execute",
        category: "background"
      },
      {
        id: "scheduler-runtime",
        type: "runtime_activity",
        timestamp,
        kind: "scheduler",
        status: "running",
        label: "Scheduler",
        summary: "Scheduler running",
        risk: "execute"
      },
      {
        id: "monitor-runtime",
        type: "runtime_activity",
        timestamp,
        kind: "monitor",
        status: "running",
        label: "Monitor",
        summary: "Monitor running",
        risk: "execute"
      },
      {
        id: "volume-runtime",
        type: "runtime_activity",
        timestamp,
        kind: "volume_stop",
        status: "blocked",
        label: "Volume stop",
        summary: "Volume stop",
        risk: "execute"
      },
      {
        id: "loop-runtime",
        type: "runtime_activity",
        timestamp,
        kind: "loop",
        status: "running",
        label: "/loop",
        summary: "/loop running",
        risk: "execute"
      },
      {
        id: "compaction-runtime",
        type: "runtime_activity",
        timestamp,
        kind: "compaction",
        status: "completed",
        label: "Compaction",
        summary: "Compaction completed",
        risk: "write"
      }
    ]);
    expect(filterTimelineEntries(
      categoryTools,
      "",
      { ...defaultTimelineControlsState().filters, tools: false, terminal: true }
    ).map((entry) => entry.id)).toContain("terminal-tool");
    expect(filterTimelineEntries(
      categoryTools,
      "",
      { ...defaultTimelineControlsState().filters, terminal: false }
    ).map((entry) => entry.id)).not.toContain("terminal-tool");
    expect(filterTimelineEntries(
      categoryTools,
      "",
      { ...defaultTimelineControlsState().filters, mcp: false, memory: false, background: false }
    ).map((entry) => entry.id)).toEqual(["terminal-tool"]);
    expect(filterTimelineEntries(
      categoryTools,
      "",
      { ...defaultTimelineControlsState().filters, background: false }
    ).map((entry) => entry.id)).not.toContain("scheduler-runtime");
    expect(filterTimelineEntries(
      categoryTools,
      "",
      { ...defaultTimelineControlsState().filters, memory: false }
    ).map((entry) => entry.id)).not.toContain("compaction-runtime");
  });

  it("renders timeline item icon branches and selection state", () => {
    const onSelect = vi.fn();
    const baseEntry: TimelineEntry = {
      id: "custom",
      type: "custom_event",
      title: "Custom event",
      summary: "Custom summary",
      timestamp: new Date().toISOString(),
      payload: { ok: true }
    };

    render(<TimelineItem entry={baseEntry} selected={true} onSelect={onSelect} />);
    const selectedButton = screen.getByRole("button", { name: /Custom event/i });
    expect(selectedButton).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(selectedButton);
    expect(onSelect).toHaveBeenCalledWith(baseEntry);

    for (const type of [
      "agent_thought_chunk",
      "tool_call",
      "permission_requested",
      "plan_updated",
      "process_lifecycle",
      "error",
      "unsupported_request",
      "agent_message_chunk"
    ]) {
      render(
        <TimelineItem
          entry={{ ...baseEntry, id: type, type, title: type }}
          selected={false}
          onSelect={onSelect}
        />
      );
      expect(screen.getByRole("button", { name: new RegExp(type) })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    }
  });

  it("renders inspector states and copies selected event JSON", () => {
    const onCopy = vi.fn();
    const entries = timelineEntriesFromEvents([
      {
        ...message("Inspect me"),
        correlationId: "corr-1",
        source: "acp",
        sequence: 7,
        raw: { authorization: "Bearer secret-token" }
      },
      {
        id: "audit-related",
        type: "safety_audit",
        timestamp: new Date().toISOString(),
        correlationId: "corr-1",
        action: "export",
        target: "JSON replay bundle",
        status: "copied",
        summary: "Copied replay export",
        risk: "read"
      }
    ]);
    const entry = entries[0];
    const { rerender } = render(
      <InspectorRail entry={null} debugRaw={false} onCopy={onCopy} />
    );

    expect(screen.getByText("No selection")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copy selected event json/i })).toBeDisabled();

    rerender(<InspectorRail entry={entry} entries={entries} debugRaw={false} onCopy={onCopy} />);
    expect(screen.getByText(/Raw ACP fields are hidden/i)).toBeInTheDocument();
    expect(screen.getByText("Correlation")).toBeInTheDocument();
    expect(screen.getByText("Safety audit")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /copy selected event json/i }));
    expect(onCopy).toHaveBeenCalledWith(expect.stringContaining("Inspect me"));
    expect(onCopy).not.toHaveBeenCalledWith(expect.stringContaining("Bearer secret-token"));

    rerender(<InspectorRail entry={entry} entries={entries} debugRaw={true} onCopy={onCopy} />);
    expect(screen.getAllByText(/Inspect me/).length).toBeGreaterThan(1);
    expect(screen.getByText(/\[redacted\]/)).toBeInTheDocument();

    rerender(
      <InspectorRail
        entry={{
          id: "no-refs",
          type: "custom_event",
          title: "No refs",
          summary: "No payload refs",
          timestamp: new Date().toISOString(),
          payload: undefined
        }}
        entries={entries}
        debugRaw={false}
        onCopy={onCopy}
      />
    );
    expect(screen.queryByText("Related events")).not.toBeInTheDocument();

    rerender(
      <InspectorRail
        entry={{
          id: "with-ref",
          type: "custom_event",
          title: "With ref",
          summary: "Has one request ref",
          timestamp: new Date().toISOString(),
          payload: { requestId: "request-3" }
        }}
        entries={[
          {
            id: "no-payload",
            type: "custom_event",
            title: "No payload",
            summary: "No payload",
            timestamp: new Date().toISOString(),
            payload: undefined
          }
        ]}
        debugRaw={false}
        onCopy={onCopy}
      />
    );
    expect(screen.queryByText("No payload")).not.toBeInTheDocument();
  });

  it("renders EventInspector directly without the rail wrapper", () => {
    const onCopy = vi.fn();
    const entries = timelineEntriesFromEvents([
      {
        id: "event-inspector-message",
        type: "agent_message_chunk",
        timestamp: new Date().toISOString(),
        text: "Inspector component message",
        correlationId: "event-inspector-correlation"
      },
      {
        id: "event-inspector-tool",
        type: "tool_call",
        timestamp: new Date().toISOString(),
        name: "x.ai/fs/read_file",
        status: "completed",
        risk: "read",
        category: "filesystem",
        correlationId: "event-inspector-correlation"
      }
    ]);

    const { rerender } = render(
      <EventInspector
        entry={entries[0]}
        entries={entries}
        debugRaw={false}
        onCopy={onCopy}
      />
    );

    expect(screen.getByRole("heading", { name: "Inspector" })).toBeInTheDocument();
    expect(screen.getByText("Inspector component message")).toBeInTheDocument();
    expect(screen.getByText("Related events")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /copy selected event json/i }));
    expect(onCopy).toHaveBeenCalledWith(expect.stringContaining("Inspector component message"));

    rerender(
      <EventInspector
        entry={{
          ...entries[0],
          payload: {
            ...(entries[0].payload as Record<string, unknown>),
            raw: { text: "x".repeat(PERFORMANCE_LIMITS.rawJsonPreviewChars + 64) }
          }
        }}
        entries={entries}
        debugRaw={true}
        onCopy={onCopy}
      />
    );
    expect(screen.getByText(/\[truncated\]/i)).toBeInTheDocument();
  });

  it("renders DiffViewer directly and from inspector payload metadata", () => {
    render(
      <DiffViewer
        files={[
          {
            path: "src/App.tsx",
            status: "modified",
            additions: 3,
            deletions: 1,
            diff: "@@ -1 +1 @@"
          }
        ]}
      />
    );
    expect(screen.getByLabelText("Diff viewer")).toBeInTheDocument();
    expect(screen.getByText("src/App.tsx")).toBeInTheDocument();
    expect(screen.getByText("+3 / -1")).toBeInTheDocument();

    render(<DiffViewer files={[]} />);
    expect(screen.getByText(/No file diff metadata/i)).toBeInTheDocument();

    const inspectorRender = render(
      <EventInspector
        entry={{
          id: "diff-entry",
          type: "custom_event",
          title: "Diff entry",
          summary: "Diff summary",
          timestamp: new Date().toISOString(),
          payload: {
            files: [
              {
                path: "README.md",
                status: "added",
                additions: 2,
                deletions: 0,
                diff: "+Hello"
              }
            ]
          }
        }}
        debugRaw={false}
        onCopy={vi.fn()}
      />
    );
    expect(within(inspectorRender.container).getByText("File changes")).toBeInTheDocument();
    expect(within(inspectorRender.container).getByText("README.md")).toBeInTheDocument();
  });

  it("runs command palette commands through click and keyboard paths", () => {
    const runNew = vi.fn();
    const runRefresh = vi.fn();
    const onCommandRun = vi.fn();
    render(
      <CommandPalette
        items={[
          {
            id: "new",
            label: "New session",
            description: "Start a clean run",
            shortcut: "/new",
            onRun: runNew
          },
          {
            id: "refresh",
            label: "Refresh setup",
            description: "Run diagnostics again",
            onRun: runRefresh
          }
        ]}
        commandHistory={[{
          id: "refresh",
          label: "Refresh setup",
          runAt: "2026-05-18T00:00:00.000Z"
        }]}
        onCommandRun={onCommandRun}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    const dialog = screen.getByRole("dialog", { name: /command palette/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-describedby", "command-palette-description");
    expect(screen.getByText("Recent commands")).toBeInTheDocument();
    expect(screen.getByText("New session")).toBeInTheDocument();
    const commandSearch = screen.getByLabelText(/command search/i);
    fireEvent.keyDown(commandSearch, { key: "ArrowDown" });
    expect(screen.getAllByRole("button", { name: /Refresh setup/i })[0]).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "End" });
    expect(screen.getAllByRole("button", { name: /Refresh setup/i }).at(-1)).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Tab" });
    expect(screen.getByRole("button", { name: /close command palette/i })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("button", { name: /close command palette/i }), { key: "Tab", shiftKey: true });
    expect(screen.getAllByRole("button", { name: /Refresh setup/i }).at(-1)).toHaveFocus();

    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "diagnostics" }
    });
    fireEvent.click(screen.getByRole("button", { name: /Refresh setup/i }));
    expect(runRefresh).toHaveBeenCalledOnce();
    expect(onCommandRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: "refresh" }));
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "missing" }
    });
    expect(screen.getByText(/No matching commands/i)).toBeInTheDocument();
    fireEvent.click(document.querySelector(".palette-scrim-dismiss") as HTMLElement);
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "K", metaKey: true });
    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "new" }
    });
    fireEvent.click(screen.getByRole("button", { name: /close command palette/i }));
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "K", metaKey: true });
    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "new" }
    });
    fireEvent.click(screen.getByRole("button", { name: /New session/i }));
    expect(runNew).toHaveBeenCalledOnce();
    expect(onCommandRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: "new" }));
  });

  it("renders prompt dock safety badges for guarded and risky states", () => {
    const { rerender } = render(
      <PromptDock state={initialServerState}>
        <div>Composer slot</div>
      </PromptDock>
    );

    expect(screen.getByText("local bridge")).toBeInTheDocument();
    expect(screen.getByText("raw off")).toBeInTheDocument();
    expect(screen.getByText("no yolo")).toBeInTheDocument();
    expect(screen.getByText("queue reject-while-running")).toBeInTheDocument();
    expect(screen.getByText("Composer slot")).toBeInTheDocument();

    rerender(
      <PromptDock
        state={{
          ...initialServerState,
          localOnly: false,
          debugRaw: true,
          yoloWarning: true,
          promptQueuePolicy: {
            mode: "reject-while-running",
            maxInFlight: 1,
            retry: "manual",
            reconnect: "restore-active-state"
          }
        }}
      >
        <div>Composer slot</div>
      </PromptDock>
    );
    expect(screen.getByText("review bind")).toBeInTheDocument();
    expect(screen.getByText("raw on")).toBeInTheDocument();
    expect(screen.getByText("--yolo configured")).toBeInTheDocument();
    expect(screen.getByText("queue reject-while-running")).toBeInTheDocument();
  });

  it("renders session persistence states and controls", () => {
    const onRefresh = vi.fn();
    const onClearHistory = vi.fn();
    const onDelete = vi.fn();
    const onLoadSession = vi.fn();
    const { rerender } = render(
      <SessionsPanel
        state={initialServerState}
        localState={null}
        loading={true}
        error=""
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("Loading local history.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete state/i })).toBeDisabled();

    rerender(
      <SessionsPanel
        state={initialServerState}
        localState={{
          schemaVersion: 1,
          enabled: false,
          state: localStatePayload({ recentSessions: [], replayEvents: [] }),
          warnings: []
        }}
        loading={false}
        error="Local state failed."
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText(/Local history disabled/i)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Local state failed.");

    rerender(
      <SessionsPanel
        state={{ ...initialServerState, connection: "connected" }}
        localState={{
          schemaVersion: 1,
          enabled: true,
          state: localStatePayload(),
          warnings: ["Recovered local state backup."]
        }}
        grokSessions={grokSessionsPayload()}
        grokSessionReplay={grokSessionReplayPayload()}
        loading={false}
        error=""
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText(/2 of 2 sessions shown/i)).toBeInTheDocument();
    expect(screen.getByText(/Workspace scoped in .agencope/i)).toBeInTheDocument();
    expect(screen.getByText(/2 sessions indexed across 1 workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/Recovered local state backup/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^refresh$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^clear history$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm clear history$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^delete state$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm delete state$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^load session session-1$/i }));
    fireEvent.click(within(screen.getByLabelText("Grok session summaries")).getByRole("button", { name: /^replay grok session session-1$/i }));
    fireEvent.click(within(screen.getByLabelText("Replay rewind points")).getByRole("button", { name: /^rewind$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm rewind$/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onClearHistory).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
    expect(onLoadSession).toHaveBeenCalledWith("session-1");

    rerender(
      <SessionsPanel
        state={{ ...initialServerState, connection: "connected" }}
        localState={{
          schemaVersion: 1,
          enabled: true,
          state: localStatePayload({ recentSessions: [] }),
          warnings: []
        }}
        loading={false}
        error=""
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("No persisted sessions yet.")).toBeInTheDocument();
  });

  it("renders LocalStateManager controls and summaries", () => {
    const onRefresh = vi.fn();
    const onClearHistory = vi.fn();
    const onDelete = vi.fn();
    const { rerender } = render(
      <LocalStateManager
        localState={null}
        loading={true}
        error=""
        visibleRecentSessionCount={0}
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText("Loading local history.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete state/i })).toBeDisabled();

    rerender(
      <LocalStateManager
        localState={{
          schemaVersion: 1,
          enabled: true,
          state: localStatePayload(),
          warnings: ["Recovered local state backup."]
        }}
        loading={false}
        error=""
        visibleRecentSessionCount={2}
        onRefresh={onRefresh}
        onClearHistory={onClearHistory}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText(/Enabled with retention/i)).toBeInTheDocument();
    expect(screen.getByText(/raw ACP payloads disabled/i)).toBeInTheDocument();
    expect(screen.getByText(/2 of 2 sessions shown/i)).toBeInTheDocument();
    expect(screen.getByText(/Recovered local state backup/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^refresh$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^clear history$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm clear history$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^delete state$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm delete state$/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onClearHistory).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("renders SessionBrowser rows and disabled load state", () => {
    const onLoadSession = vi.fn();
    const onUnsupportedAction = vi.fn();
    const { rerender } = render(
      <SessionBrowser
        sessions={localStatePayload().recentSessions}
        disabled={false}
        onLoadSession={onLoadSession}
        onUnsupportedAction={onUnsupportedAction}
      />
    );

    expect(screen.getByLabelText("Recent persisted sessions")).toBeInTheDocument();
    expect(screen.getByText("session-1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^load session session-1$/i }));
    expect(onLoadSession).toHaveBeenCalledWith("session-1");
    fireEvent.click(screen.getAllByRole("button", { name: /^share$/i })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /^rename$/i })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /^rewind$/i })[0]);
    expect(screen.getByText(/Rewinding a session can discard newer conversation state/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^confirm rewind$/i }));
    expect(onUnsupportedAction).toHaveBeenCalledWith("share", expect.objectContaining({ sessionId: "session-1" }));
    expect(onUnsupportedAction).toHaveBeenCalledWith("rename", expect.objectContaining({ sessionId: "session-1" }));
    expect(onUnsupportedAction).toHaveBeenCalledWith("rewind", expect.objectContaining({ sessionId: "session-1" }));

    rerender(
      <SessionBrowser
        sessions={localStatePayload().recentSessions}
        disabled={true}
        onLoadSession={onLoadSession}
        onUnsupportedAction={onUnsupportedAction}
      />
    );
    expect(screen.getByRole("button", { name: /^load session session-1$/i })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^share$/i })[0]).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^rename$/i })[0]).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^rewind$/i })[0]).toBeDisabled();

    rerender(<SessionBrowser sessions={[]} disabled={false} onLoadSession={onLoadSession} />);
    expect(screen.getByText(/No recent session rows/i)).toBeInTheDocument();
  });

  it("renders and filters Grok session summaries with full metadata", () => {
    const onRefresh = vi.fn();
    const onLoadSession = vi.fn();
    const onReplaySession = vi.fn();
    const onRewindPoint = vi.fn();
    const { rerender } = render(
      <GrokSessionBrowser
        snapshot={null}
        loading={true}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("Loading Grok session summaries.")).toBeInTheDocument();

    rerender(
      <GrokSessionBrowser
        snapshot={null}
        loading={false}
        error="Grok sessions failed."
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("Grok sessions failed.")).toBeInTheDocument();

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload({ sessions: [], warnings: ["No directory."] })}
        loading={false}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("No directory.")).toBeInTheDocument();

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload({ sessions: [], warnings: [] })}
        loading={false}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("No Grok sessions discovered.")).toBeInTheDocument();

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload()}
        loading={false}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
        onReplaySession={onReplaySession}
        onRewindPoint={onRewindPoint}
      />
    );
    const list = screen.getByLabelText("Grok session summaries");
    expect(within(list).getByText("Repo audit")).toBeInTheDocument();
    expect(within(list).getAllByText("grok-build")).toHaveLength(2);
    expect(within(list).getByText("parent-1")).toBeInTheDocument();
    expect(within(list).getByText("10 input, 20 output, 30 total")).toBeInTheDocument();
    expect(within(list).getByText("1.0 KB")).toBeInTheDocument();
    expect(within(list).getByText("2.0 MB")).toBeInTheDocument();
    expect(within(list).getByText("missing plan.json")).toBeInTheDocument();
    expect(screen.getByText("Root warning.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /refresh grok sessions/i }));
    fireEvent.click(within(list).getByRole("button", { name: /^load grok session session-1$/i }));
    fireEvent.click(within(list).getByRole("button", { name: /^replay grok session session-1$/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onLoadSession).toHaveBeenCalledWith("session-1");
    expect(onReplaySession).toHaveBeenCalledWith(expect.objectContaining({ sessionId: "session-1" }));

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload()}
        replay={grokSessionReplayPayload()}
        loading={false}
        replayLoadingKey="11111111111111111111111111111111"
        error=""
        replayError="Replay failed once."
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
        onReplaySession={onReplaySession}
        onRewindPoint={onRewindPoint}
      />
    );
    expect(screen.getByLabelText("Grok session replay details")).toBeInTheDocument();
    expect(screen.getByText("Replay failed once.")).toBeInTheDocument();
    expect(screen.getByText(/3 entries \/ 100 B of 100 B complete/i)).toBeInTheDocument();
    expect(screen.getByText(/updates.jsonl line 2: bad json/i)).toBeInTheDocument();
    expect(screen.getByText("Prompt")).toBeInTheDocument();
    expect(screen.getByText("Plan from replay")).toBeInTheDocument();
    expect(screen.getByText(/2 file snapshots/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^replay grok session session-1$/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /^rewind$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm rewind$/i }));
    expect(onRewindPoint).toHaveBeenCalledWith(
      expect.objectContaining({ id: "rewind-1" }),
      expect.objectContaining({ sessionId: "session-1" })
    );

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload()}
        replay={grokSessionReplayPayload({
          rewindPoints: [{
            id: "rewind-warning",
            line: 9,
            promptIndex: null,
            createdAt: null,
            fileSnapshotCount: 0,
            afterSnapshotCount: 0,
            status: "warning" as const,
            warnings: ["Timestamp could not be parsed."]
          }],
          progress: {
            bytesRead: 2048,
            totalBytes: 3 * 1024 * 1024,
            entriesRead: 3,
            eventsRead: 1,
            truncated: true,
            limitBytes: 5_242_880,
            limitEntries: 5_000
          },
          plan: {
            source: "plan.json" as const,
            entries: [{ id: "step-unknown", text: "Plan without status" }]
          },
          chatHistory: [{
            id: "chat-line",
            line: 4,
            role: "assistant",
            text: "",
            syntheticReason: null
          }],
          quarantine: [{
            file: "plan.json" as const,
            line: null,
            reason: "plan warning"
          }]
        })}
        loading={false}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText(/3 entries \/ 2.0 KB of 3.0 MB truncated/i)).toBeInTheDocument();
    expect(screen.getByText(/plan.json: plan warning/i)).toBeInTheDocument();
    expect(screen.getByText("Timestamp could not be parsed.")).toBeInTheDocument();
    expect(screen.getByText(/Prompt unknown/i)).toBeInTheDocument();
    expect(screen.getAllByText("unknown").length).toBeGreaterThan(0);
    expect(screen.getByText("No visible text.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^replay grok session session-1$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^rewind$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm rewind$/i }));

    fireEvent.change(screen.getByLabelText("Filter Grok sessions by workspace, title, model, date, status, or parent"), {
      target: { value: "nope" }
    });
    fireEvent.change(screen.getByLabelText("Filter Grok sessions by status"), {
      target: { value: "warning" }
    });
    expect(screen.getByText("No Grok sessions match current filters.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter Grok sessions by workspace, title, model, date, status, or parent"), {
      target: { value: "" }
    });
    fireEvent.change(screen.getByLabelText("Filter Grok sessions by status"), {
      target: { value: "all" }
    });

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload()}
        replay={grokSessionReplayPayload({
          chatHistory: Array.from({ length: PERFORMANCE_LIMITS.replayDetailRows + 2 }, (_entry, index) => ({
            id: `chat-${index}`,
            line: index + 1,
            role: "assistant" as const,
            text: `Replay chat ${index}`,
            syntheticReason: null
          })),
          plan: {
            source: "updates.jsonl" as const,
            entries: Array.from({ length: PERFORMANCE_LIMITS.replayDetailRows + 2 }, (_entry, index) => ({
              id: `plan-${index}`,
              text: `Replay plan ${index}`,
              status: "done" as const
            }))
          },
          rewindPoints: Array.from({ length: PERFORMANCE_LIMITS.replayDetailRows + 2 }, (_entry, index) => ({
            id: `rewind-${index}`,
            line: index + 1,
            promptIndex: index,
            createdAt: "2026-05-18T00:00:00.000Z",
            fileSnapshotCount: 1,
            afterSnapshotCount: 0,
            status: "available" as const,
            warnings: []
          })),
          quarantine: Array.from({ length: PERFORMANCE_LIMITS.replayDetailRows + 2 }, (_entry, index) => ({
            file: "updates.jsonl" as const,
            line: index + 1,
            reason: `quarantine ${index}`
          }))
        })}
        loading={false}
        error=""
        disabled={false}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText(`Showing ${PERFORMANCE_LIMITS.replayDetailRows} of ${PERFORMANCE_LIMITS.replayDetailRows + 2} replay chat entries.`)).toBeInTheDocument();
    expect(screen.getByText(`Showing ${PERFORMANCE_LIMITS.replayDetailRows} of ${PERFORMANCE_LIMITS.replayDetailRows + 2} replay plan entries.`)).toBeInTheDocument();
    expect(screen.getByText(`Showing ${PERFORMANCE_LIMITS.replayDetailRows} of ${PERFORMANCE_LIMITS.replayDetailRows + 2} replay rewind points.`)).toBeInTheDocument();
    expect(screen.getByText(`Showing ${PERFORMANCE_LIMITS.replayDetailRows} of ${PERFORMANCE_LIMITS.replayDetailRows + 2} quarantined replay entries.`)).toBeInTheDocument();
    expect(screen.queryByText(`Replay chat ${PERFORMANCE_LIMITS.replayDetailRows + 1}`)).not.toBeInTheDocument();

    rerender(
      <GrokSessionBrowser
        snapshot={grokSessionsPayload()}
        loading={false}
        error=""
        disabled={true}
        onRefresh={onRefresh}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByRole("button", { name: /^load grok session session-1$/i })).toBeDisabled();
  });

  it("contains render failures inside error boundaries", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ThrowingChild = () => {
      throw new Error("timeline crashed");
    };

    const { rerender } = render(
      <ErrorBoundary label="Timeline">
        <div>Stable child</div>
      </ErrorBoundary>
    );
    expect(screen.getByText("Stable child")).toBeInTheDocument();

    rerender(
      <ErrorBoundary label="Timeline">
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Timeline failed");
    expect(screen.getByText("timeline crashed")).toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("contains extension panel failures without hiding healthy panels", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    function HealthyPanel() {
      return <p>Healthy extension panel</p>;
    }
    function BrokenPanel() {
      throw new Error("extension panel crashed");
      return <p />;
    }
    registerPanel("healthy", "Healthy", HealthyPanel);
    registerPanel("broken", "Broken", BrokenPanel);

    render(<ExtensionPanelHost />);

    expect(screen.getByText("Healthy extension panel")).toBeInTheDocument();
    expect(screen.getByText("Broken extension failed")).toBeInTheDocument();
    expect(screen.getByText("extension panel crashed")).toBeInTheDocument();
    consoleError.mockRestore();
  });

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

    expect(screen.getByRole("option", { name: /Test repair plan/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Docs update plan/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.stringContaining("Explore this repository"),
      { templateId: promptTemplates[0].id }
    );
    expect(screen.getByRole("button", { name: /^stop$/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "/lo" }
    });
    expect(screen.getByRole("listbox", { name: /slash command suggestions/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /\/load <session-id>/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("/load <session-id>");
  });

  it("supports prompt composer keyboard shortcuts", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <PromptComposer
        templates={[{ id: "blank", label: "Blank", body: "", readOnly: true }]}
        disabled={false}
        running={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    const prompt = screen.getByLabelText(/prompt text/i);
    fireEvent.keyDown(window, { key: "/" });
    expect(prompt).toHaveFocus();
    expect(prompt).toHaveValue("/");
    expect(screen.getByRole("listbox", { name: /slash command suggestions/i })).toBeInTheDocument();

    fireEvent.change(prompt, { target: { value: "Send from keyboard" } });
    fireEvent.keyDown(prompt, { key: "Enter", ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledWith("Send from keyboard", { templateId: "blank" });
  });

  it("handles prompt template changes, empty templates, and disabled submits", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const onRetry = vi.fn();
    const onDraftChange = vi.fn();
    const onDraftClear = vi.fn();
    render(
      <PromptComposer
        templates={[
          { id: "write", label: "Write", body: "Write code", readOnly: false },
          { id: "read", label: "Read", body: "Read code", readOnly: true },
          { id: "migration-plan", label: "Migration plan", body: "Plan migration", readOnly: true }
        ]}
        disabled={false}
        running={false}
        safetyContext={{
          workspace: "/repo",
          localOnly: false,
          debugRaw: true,
          yoloWarning: true
        }}
        initialText="Saved draft"
        promptHistory={[{
          templateId: "read",
          text: "Historical prompt",
          submittedAt: "2026-05-18T00:00:00.000Z"
        }]}
        lastPrompt="Previous prompt"
        onDraftChange={onDraftChange}
        onDraftClear={onDraftClear}
        onSubmit={onSubmit}
        onCancel={onCancel}
        onRetry={onRetry}
      />
    );

    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Saved draft");
    const safetyPreview = screen.getByLabelText(/prompt safety preview/i);
    expect(within(safetyPreview).getByText("Workspace: /repo")).toBeInTheDocument();
    expect(within(safetyPreview).getByText("Mode: review bind")).toBeInTheDocument();
    expect(within(safetyPreview).getByText("Raw debug: on")).toBeInTheDocument();
    expect(within(safetyPreview).getByText("Yolo: configured")).toBeInTheDocument();
    expect(within(safetyPreview).getByText("Policy: guarded local default, not enforced")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/file reference path/i), {
      target: { value: "src/App.tsx" }
    });
    fireEvent.click(screen.getByRole("button", { name: /add @file/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Saved draft\n@src/App.tsx");
    expect(screen.getByText(/text-only @file reference/i)).toBeInTheDocument();
    expect(onDraftChange).toHaveBeenLastCalledWith({
      templateId: "write",
      text: "Saved draft\n@src/App.tsx"
    });
    fireEvent.change(screen.getByLabelText(/file reference path/i), {
      target: { value: "../secret" }
    });
    fireEvent.click(screen.getByRole("button", { name: /add @file/i }));
    expect(screen.getByText(/Enter a relative file reference/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/prompt template/i), {
      target: { value: "read" }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Read code");
    expect(within(safetyPreview).getByText("Likely risk: read")).toBeInTheDocument();
    expect(within(safetyPreview).getByText("Policy: read-only guidance, not enforced")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "Changed draft" }
    });
    fireEvent.click(screen.getByRole("button", { name: /clear draft/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("");
    expect(onDraftClear).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /restore draft/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Changed draft");
    expect(onDraftChange).toHaveBeenLastCalledWith({ templateId: "read", text: "Changed draft" });
    fireEvent.change(screen.getByLabelText(/prompt history/i), {
      target: { value: "0" }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Historical prompt");
    expect(onDraftChange).toHaveBeenLastCalledWith({ templateId: "read", text: "Historical prompt" });
    const largePaste = "x".repeat(PROMPT_DRAFT_MAX_CHARS + 12);
    fireEvent.change(screen.getByLabelText(/prompt text/i), { target: { value: "" } });
    fireEvent.paste(screen.getByLabelText(/prompt text/i), {
      clipboardData: { getData: () => largePaste }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("x".repeat(PROMPT_DRAFT_MAX_CHARS));
    expect(screen.getByText(/Large paste truncated/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/prompt template/i), {
      target: { value: "missing" }
    });
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("");
    expect(screen.getByRole("button", { name: /send prompt/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /read-only profile/i }));
    expect(within(safetyPreview).getByText("Policy: guarded local default, not enforced")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /read-only profile/i }));
    fireEvent.click(screen.getByRole("button", { name: /plan first/i }));
    fireEvent.click(screen.getByRole("button", { name: /plan first/i }));
    fireEvent.click(screen.getByRole("button", { name: /load plan/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("Plan migration");
    fireEvent.click(screen.getByRole("button", { name: /send prompt/i }));
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.stringContaining("Plan first:"),
      { templateId: "migration-plan" }
    );
    fireEvent.click(screen.getByRole("button", { name: /^retry$/i }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(within(safetyPreview).getByText("Policy: read-only guidance, not enforced")).toBeInTheDocument();

    const { unmount: unmountFallback } = render(
      <PromptComposer
        templates={[{ id: "write", label: "Write", body: "Write code", readOnly: false }]}
        disabled={false}
        running={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getAllByRole("button", { name: /load plan/i }).at(-1) as HTMLElement);
    expect(screen.getAllByLabelText(/prompt text/i).at(-1)).toHaveValue("Write code");
    unmountFallback();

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

  it("renders searchable event log metadata, raw details, exports, and replay import states", () => {
    const onCopyExport = vi.fn();
    const onReplayImport = vi.fn();
    const onClearRun = vi.fn();
    const onAudit = vi.fn();
    const first = "2026-01-01T00:00:00.000Z";
    const second = "2026-01-01T00:00:00.010Z";
    const { rerender } = render(
      <EventLog
        debugRaw={true}
        state={initialServerState}
        onCopyExport={onCopyExport}
        onReplayImport={onReplayImport}
        onClearRun={onClearRun}
        onAudit={onAudit}
        events={[
          {
            id: "proc",
            type: "process_lifecycle",
            timestamp: first,
            sequence: 1,
            source: "runtime",
            correlationId: "turn-1",
            phase: "stderr",
            summary: "stderr",
            raw: { stderr: "x".repeat(PERFORMANCE_LIMITS.rawJsonPreviewChars + 64) }
          },
          {
            id: "err",
            type: "error",
            timestamp: second,
            sequence: 2,
            source: "runtime",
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
    expect(screen.getByText("seq 1")).toBeInTheDocument();
    expect(screen.getByText("10ms")).toBeInTheDocument();
    expect(screen.getAllByText("runtime").length).toBeGreaterThan(0);
    expect(screen.getByText("turn-1")).toBeInTheDocument();
    expect(screen.getByText("Raw")).toBeInTheDocument();
    expect(screen.getByText(/\[truncated\]/i)).toBeInTheDocument();
    const eventLogRows = Array.from(screen.getByLabelText("Event log entries").querySelectorAll("li"));
    expect(eventLogRows).toHaveLength(3);
    (eventLogRows[0] as HTMLElement).focus();
    fireEvent.keyDown(eventLogRows[0], { key: "ArrowDown" });
    expect(eventLogRows[1]).toHaveFocus();
    fireEvent.keyDown(eventLogRows[1], { key: "End" });
    expect(eventLogRows[2]).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: /copy event process_lifecycle:stderr json/i }));
    expect(onCopyExport).toHaveBeenCalledWith("event proc JSON", expect.stringContaining("process_lifecycle"));

    fireEvent.click(screen.getByRole("button", { name: /copy markdown/i }));
    fireEvent.click(screen.getByRole("button", { name: /copy replay json/i }));
    fireEvent.click(screen.getByRole("button", { name: /copy static replay/i }));
    expect(onCopyExport).toHaveBeenCalledWith("markdown transcript", expect.stringContaining("# AgenCope Transcript"));
    expect(onCopyExport).toHaveBeenCalledWith("markdown transcript", expect.stringContaining("- Transcript schema: 1"));
    expect(onCopyExport).toHaveBeenCalledWith("markdown transcript", expect.stringContaining("- Event schema: 1"));
    expect(onCopyExport).toHaveBeenCalledWith("JSON replay bundle", expect.stringContaining("\"schemaVersion\""));
    expect(onCopyExport).toHaveBeenCalledWith("static replay HTML", expect.stringContaining("markdown-transcript"));
    expect(onAudit).toHaveBeenCalledWith("export", "markdown transcript", "copied", "Copied Markdown transcript export.", "read");
    expect(onAudit).toHaveBeenCalledWith("export", "JSON replay bundle", "copied", "Copied JSON replay bundle export.", "read");
    expect(onAudit).toHaveBeenCalledWith("export", "static replay HTML", "copied", "Copied static replay HTML export.", "read");
    fireEvent.click(screen.getByRole("button", { name: /^clear run$/i }));
    expect(screen.getByText(/Clearing the run removes the current browser timeline/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^confirm clear run$/i }));
    expect(onClearRun).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByPlaceholderText(/search events/i), { target: { value: "missing" } });
    expect(screen.getByText(/No events match/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/search events/i), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText(/severity/i), { target: { value: "warning" } });
    expect(screen.queryByText("agent_message_chunk")).not.toBeInTheDocument();
    expect(screen.getByText("process_lifecycle:stderr")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/severity/i), { target: { value: "error" } });
    expect(screen.queryByText("process_lifecycle:stderr")).not.toBeInTheDocument();
    expect(screen.getByText("error:E_TEST")).toBeInTheDocument();

    const replay = createReplayBundle([message("hello")], initialServerState);
    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify(replay) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));
    expect(screen.getByText(/Replay bundle imported: 1 events$/i)).toBeInTheDocument();
    expect(onReplayImport).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ type: "agent_message_chunk", text: "hello" })
    ]));
    expect(onAudit).toHaveBeenCalledWith(
      "replay_import",
      "JSON replay bundle",
      "validated",
      "Replay bundle imported: 1 events",
      "read"
    );
    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify({ ...replay, warnings: ["Imported with warnings."] }) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));
    expect(screen.getByText(/Replay bundle imported: 1 events \/ Imported with warnings/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify({ ...replay, schemaVersion: 2 }) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));
    expect(screen.getByText(/Unsupported replay bundle schema version/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: "{bad" }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));
    expect(screen.getByText(/Replay bundle JSON is malformed/i)).toBeInTheDocument();
    expect(onAudit).toHaveBeenCalledWith(
      "replay_import",
      "JSON replay bundle",
      "blocked",
      "Replay bundle JSON is malformed.",
      "read"
    );
    fireEvent.click(screen.getByRole("button", { name: /discard import draft/i }));
    expect(screen.getByText(/Discarding this replay import draft clears only the browser textarea/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /confirm discard import draft/i }));
    expect(screen.getByLabelText(/import replay bundle/i)).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: /restore import draft/i }));
    expect(screen.getByLabelText(/import replay bundle/i)).toHaveValue("{bad");

    rerender(<EventLog debugRaw={false} state={initialServerState} events={[]} />);
    expect(screen.getByText(/Normalized events appear here/i)).toBeInTheDocument();
  });

  it("renders ExportDialog copy and import controls directly", () => {
    const onCopyExport = vi.fn();
    const onReplayImport = vi.fn();
    const onAudit = vi.fn();
    const replay = createReplayBundle([message("dialog replay")], initialServerState);
    render(
      <ExportDialog
        events={[message("dialog export")]}
        debugRaw={false}
        state={initialServerState}
        onCopyExport={onCopyExport}
        onReplayImport={onReplayImport}
        onAudit={onAudit}
      />
    );

    expect(screen.getByLabelText("Export dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /copy markdown/i }));
    expect(onCopyExport).toHaveBeenCalledWith("markdown transcript", expect.stringContaining("dialog export"));
    expect(onCopyExport).toHaveBeenCalledWith("markdown transcript", expect.stringContaining("- Transcript schema: 1"));
    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify(replay) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));
    expect(onReplayImport).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ text: "dialog replay" })
    ]));
    expect(onAudit).toHaveBeenCalledWith(
      "replay_import",
      "JSON replay bundle",
      "validated",
      "Replay bundle imported: 1 events",
      "read"
    );
  });

  it("validates replay imports without a replay callback", () => {
    const onAudit = vi.fn();
    const replay = createReplayBundle([message("dialog replay")], initialServerState);
    render(
      <ExportDialog
        events={[message("dialog export")]}
        debugRaw={false}
        state={initialServerState}
        onAudit={onAudit}
      />
    );

    fireEvent.change(screen.getByLabelText(/import replay bundle/i), {
      target: { value: JSON.stringify(replay) }
    });
    fireEvent.click(screen.getByRole("button", { name: /import replay/i }));

    expect(screen.getByText(/Replay bundle valid: 1 events$/i)).toBeInTheDocument();
    expect(onAudit).toHaveBeenCalledWith(
      "replay_import",
      "JSON replay bundle",
      "validated",
      "Replay bundle valid: 1 events",
      "read"
    );
  });

  it("renders performance diagnostics and reset controls", () => {
    const onRefresh = vi.fn();
    const onReset = vi.fn();
    const snapshot = createPerformanceSnapshot({
      events: allTimelineEvents(),
      localState: localStateSnapshot(),
      browserStorage: {
        schemaVersion: AGENCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
        promptDraft: { templateId: "repo", text: "draft", updatedAt: "now" },
        promptHistory: [{
          templateId: "repo",
          text: "Prompt history",
          submittedAt: "now"
        }],
        commandHistory: [{
          id: "new-session",
          label: "New session",
          runAt: "now"
        }],
        ui: defaultBrowserStorageUi(),
        recentSessions: ["s1", "s2"],
        recentWorkspaces: [{
          path: "/repo",
          lastSessionId: "s1",
          updatedAt: "now"
        }],
        demoFixtures: true
      },
      diagnostics: {
        schemaVersion: 1,
        generatedAt: "2026-05-18T00:00:00.000Z",
        startedAt: "2026-05-18T00:00:00.000Z",
        process: {
          connection: "connected",
          promptStatus: "idle",
          sessionId: "s1",
          eventSequence: 7,
          errorCount: 0,
          reconnectAttempts: 1
        },
        websocket: {
          activeClients: 1,
          listenerCount: 1,
          rejectedMessages: 2,
          droppedMessages: 3
        },
        http: {
          localOnly: true,
          debugRaw: false
        },
        localState: {
          enabled: true
        }
      },
      storageWarning: "Browser storage warning.",
      now: "2026-05-18T00:00:00.000Z"
    });

    render(
      <PerformanceDiagnosticsPanel
        snapshot={snapshot}
        loading={false}
        error="Diagnostics stale."
        onRefresh={onRefresh}
        onResetBrowserState={onReset}
      />
    );

    expect(screen.getByText("Performance")).toBeInTheDocument();
    expect(screen.getByText(`${allTimelineEvents().length} retained / ${allTimelineEvents().length} observed`)).toBeInTheDocument();
    expect(screen.getByText(/2 sessions \/ 1 workspaces \/ 1 prompts \/ 1 commands \/ 5 draft chars/i)).toBeInTheDocument();
    expect(screen.getByText(/1 clients \/ 3 dropped sends/i)).toBeInTheDocument();
    expect(screen.getByText("Browser storage warning.")).toBeInTheDocument();
    expect(screen.getByText("Diagnostics stale.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /refresh diagnostics/i }));
    fireEvent.click(screen.getByRole("button", { name: /reset browser state/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("renders connection recovery diagnostics", () => {
    const onRefresh = vi.fn();
    const diagnostics = {
      schemaVersion: 1 as const,
      generatedAt: "2026-05-18T00:00:00.000Z",
      startedAt: "2026-05-18T00:00:00.000Z",
      process: {
        connection: "error" as const,
        promptStatus: "error" as const,
        sessionId: "session-1",
        eventSequence: 4,
        errorCount: 1,
        reconnectAttempts: 3
      },
      websocket: {
        activeClients: 2,
        listenerCount: 2,
        rejectedMessages: 5,
        droppedMessages: 1
      },
      http: {
        localOnly: true,
        debugRaw: false
      },
      localState: {
        enabled: true
      }
    };
    const { rerender } = render(
      <ConnectionRecoveryPanel
        state={{ ...initialServerState, connection: "error", promptStatus: "error", errors: ["socket failed"] }}
        diagnostics={diagnostics}
        loading={false}
        error=""
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByText("Connection recovery")).toBeInTheDocument();
    const connectionPanel = screen.getByText("Connection recovery").closest("section") as HTMLElement;
    expect(within(connectionPanel).getByText(/reject-while-running \/restore-active-state/i)).toBeInTheDocument();
    expect(within(connectionPanel).getByText("3")).toBeInTheDocument();
    expect(within(connectionPanel).getByText("socket failed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^refresh$/i }));
    expect(onRefresh).toHaveBeenCalledOnce();

    rerender(
      <ConnectionRecoveryPanel
        state={{
          ...initialServerState,
          promptQueuePolicy: {
            mode: "reject-while-running",
            maxInFlight: 1,
            retry: "manual",
            reconnect: "restore-active-state"
          }
        }}
        diagnostics={diagnostics}
        loading={false}
        error=""
        onRefresh={onRefresh}
      />
    );
    expect(screen.getByText(/reject-while-running \/restore-active-state/i)).toBeInTheDocument();

    rerender(
      <ConnectionRecoveryPanel
        state={initialServerState}
        diagnostics={null}
        loading={true}
        error=""
        onRefresh={onRefresh}
      />
    );
    expect(screen.getByText(/Loading connection diagnostics/i)).toBeInTheDocument();

    rerender(
      <ConnectionRecoveryPanel
        state={initialServerState}
        diagnostics={null}
        loading={false}
        error="Diagnostics failed."
        onRefresh={onRefresh}
      />
    );
    expect(screen.getByText("Diagnostics failed.")).toBeInTheDocument();
  });

  it("renders sandbox metadata from config overview and doctor checks", () => {
    const onRefresh = vi.fn();
    const config = configOverviewResponse({
      effectiveSettings: [
        ...configOverviewResponse().effectiveSettings,
        {
          id: "tools.sandbox",
          label: "Sandbox profile",
          category: "tools" as const,
          value: "workspace",
          source: "CLI flags",
          precedence: 100,
          redacted: true as const,
          details: []
        }
      ],
      projectFeatures: [
        ...configOverviewResponse().projectFeatures,
        {
          id: "sandbox",
          label: "Sandbox",
          path: "/repo/.grok/sandbox.toml",
          exists: true,
          source: "project .grok",
          redacted: true as const,
          details: [
            "44 bytes",
            "profile strict: 3 fields, network none, 1 sensitive path fields",
            "network profiles.strict.network: none",
            "sensitive path profiles.strict.sensitive_paths: ~/.ssh, /tmp/[redacted]",
            "field profiles.strict.writable_roots: ./tmp",
            "event log ~/.grok/sandbox-events.jsonl: 2 entries, 1 violations last 2026-05-18T00:01:00.000Z"
          ]
        }
      ]
    });
    const doctor = {
      schemaVersion: 1 as const,
      ok: true,
      generatedAt: "2026-05-18T00:00:00.000Z",
      checks: [
        {
          id: "platform",
          ok: true,
          severity: "warning" as const,
          message: "Platform linux is supported for local development."
        },
        {
          id: "sandbox-availability",
          ok: true,
          severity: "warning" as const,
          message: "Sandbox diagnostics are supported on linux; events file is present."
        }
      ]
    };
    const { rerender } = render(
      <SandboxPanel
        config={config}
        doctor={doctor}
        loading={false}
        error=""
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByText("Sandbox")).toBeInTheDocument();
    expect(screen.getByText(/workspace \(CLI flags\)/)).toBeInTheDocument();
    expect(screen.getByText(/profile strict/)).toBeInTheDocument();
    expect(screen.getByText("network profiles.strict.network: none")).toBeInTheDocument();
    expect(screen.getByText(/sensitive path profiles.strict.sensitive_paths/)).toBeInTheDocument();
    expect(screen.getByText(/2 entries, 1 violations/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^refresh$/i }));
    expect(onRefresh).toHaveBeenCalledOnce();

    rerender(<SandboxPanel config={null} doctor={null} loading={true} onRefresh={onRefresh} />);
    expect(screen.getByText(/Loading sandbox metadata/i)).toBeInTheDocument();
    rerender(<SandboxPanel config={null} doctor={null} error="Sandbox metadata failed." />);
    expect(screen.getByText("Sandbox metadata failed.")).toBeInTheDocument();
    rerender(<SandboxPanel config={null} doctor={null} />);
    expect(screen.getByText(/Sandbox metadata has not loaded yet/i)).toBeInTheDocument();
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
    expect(screen.getAllByText("read").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("read risk label")).toHaveClass("read");
    expect(document.querySelector("[data-icon-role='risk-read']")).toBeTruthy();
    expect(screen.getByText("filesystem")).toBeInTheDocument();

    render(<PlanPanel entries={[{ id: "1", text: "Inspect repo", status: "done" }]} />);
    expect(screen.getByText("Inspect repo")).toBeInTheDocument();
  });

  it("renders detailed tool call branches", () => {
    const onCopyToolValue = vi.fn();
    render(
      <ToolCallTimeline
        debugRaw={true}
        onCopyToolValue={onCopyToolValue}
        tools={[
          {
            ...tool("x.ai/fs/write_file"),
            status: "completed",
            risk: "write",
            category: "filesystem",
            arguments: { path: "TODO.md" },
            output: { truncated: true, preview: "wrote TODO.md" },
            raw: { safe: true, token: "sk-secret" }
          },
          {
            ...tool("x.ai/unknown"),
            status: "pending",
            risk: "unknown",
            arguments: ["safe", "Bearer secret-token"],
            raw: undefined
          }
        ]}
      />
    );

    expect(screen.getByText("x.ai/fs/write_file")).toBeInTheDocument();
    expect(screen.getByLabelText("write risk label")).toHaveTextContent("write");
    expect(document.querySelector("[data-icon-role='risk-write']")).toBeTruthy();
    expect(screen.getAllByText(/TODO.md/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("wrote TODO.md").length).toBeGreaterThan(0);
    expect(screen.getByRole("tab", { name: "preview" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "inspector" }));
    expect(screen.getByText(/"truncated": true/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "expanded" }));
    expect(screen.getByText("Expand command output")).toBeInTheDocument();
    expect(screen.getByText("Raw")).toBeInTheDocument();
    expect(screen.getByText("x.ai/unknown")).toBeInTheDocument();
    expect(screen.getByLabelText("unknown risk label")).toHaveTextContent("unknown");

    const copyArgButtons = screen.getAllByRole("button", { name: /copy tool args/i });
    fireEvent.click(copyArgButtons[0]);
    fireEvent.click(copyArgButtons[1]);
    fireEvent.click(screen.getByRole("button", { name: /copy tool result/i }));
    fireEvent.click(screen.getByRole("button", { name: /copy redacted raw payload/i }));

    expect(onCopyToolValue).toHaveBeenCalledWith("tool arguments", expect.stringContaining("TODO.md"));
    expect(onCopyToolValue).toHaveBeenCalledWith("tool arguments", expect.stringContaining("[redacted]"));
    expect(onCopyToolValue).toHaveBeenCalledWith("tool result", "wrote TODO.md");
    expect(onCopyToolValue).toHaveBeenCalledWith(
      "redacted raw payload",
      expect.stringContaining("[redacted]")
    );
    expect(onCopyToolValue).not.toHaveBeenCalledWith(
      "redacted raw payload",
      expect.stringContaining("sk-secret")
    );
  });

  it("renders terminal task ids and string output", () => {
    const { container } = render(
      <ToolCallTimeline
        debugRaw={false}
        tools={[
          {
            ...tool("x.ai/terminal/run"),
            category: "terminal",
            taskId: "task-1",
            output: "npm test passed"
          },
          {
            ...tool("x.ai/terminal/symbol"),
            category: "terminal",
            output: Symbol("non-json")
          }
        ]}
      />
    );

    expect(screen.getAllByText("terminal").length).toBeGreaterThan(0);
    expect(screen.getByText("task task-1")).toBeInTheDocument();
    expect(screen.getAllByText("npm test passed").length).toBeGreaterThan(0);
    expect(Array.from(container.querySelectorAll(".tool-output")).map((entry) => entry.textContent)).toContain("");
  });

  it("renders background task queue summaries", () => {
    render(<BackgroundTasksPanel tools={[]} />);
    expect(screen.getByText(/task activity appears here/i)).toBeInTheDocument();

    const onTaskAction = vi.fn();
    render(
      <BackgroundTasksPanel
        onUnsupportedAction={onTaskAction}
        tools={[
          {
            ...tool("x.ai/background/run"),
            id: "task-start",
            category: "background",
            status: "running",
            taskId: "bg-1",
            output: "watching tests"
          },
          {
            ...tool("x.ai/background/output"),
            id: "task-output",
            category: "background",
            status: "running",
            taskId: "bg-1",
            output: "watching tests again"
          },
          {
            ...tool("x.ai/scheduler/create"),
            id: "task-schedule",
            category: "scheduler",
            status: "scheduled",
            taskId: "schedule-1",
            arguments: { nextFireAt: "2026-05-18T02:00:00.000Z" }
          },
          {
            ...tool("x.ai/terminal/run"),
            id: "task-done",
            category: "terminal",
            status: "completed",
            taskId: "term-1"
          }
        ]}
      />
    );

    expect(screen.getByText("x.ai/background/output")).toBeInTheDocument();
    expect(screen.getAllByText("watching tests again").length).toBeGreaterThan(0);
    expect(screen.getByText("2 output polls")).toBeInTheDocument();
    expect(screen.getByText("Polled background output")).toBeInTheDocument();
    expect(screen.getByText("task bg-1")).toBeInTheDocument();
    expect(screen.getByText("next 2026-05-18T02:00:00.000Z")).toBeInTheDocument();
    expect(screen.getByText("completed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^list schedules$/i }));
    expect(onTaskAction).toHaveBeenCalledWith("scheduler-list", expect.objectContaining({ taskId: "schedule-1" }));
    fireEvent.click(screen.getByRole("button", { name: /^delete schedule$/i }));
    expect(screen.getByText(/Deleting a schedule can stop future Grok-created work/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^confirm delete schedule$/i }));
    expect(onTaskAction).toHaveBeenCalledWith("scheduler-delete", expect.objectContaining({ taskId: "schedule-1" }));
    const backgroundTask = screen.getByText("x.ai/background/output").closest("li") as HTMLElement;
    fireEvent.click(within(backgroundTask).getByRole("button", { name: /^kill task$/i }));
    expect(screen.getByText(/Killing a task can interrupt command output/i)).toBeInTheDocument();
    fireEvent.click(within(backgroundTask).getByRole("button", { name: /^confirm kill task$/i }));
    expect(onTaskAction).toHaveBeenCalledWith("kill-task", expect.objectContaining({ taskId: "bg-1" }));
  });

  it("derives subagent task trees from task tool events", () => {
    const circularOutput: { self?: unknown } = {};
    circularOutput.self = circularOutput;
    const tasks = subagentTasksFromTools([
      {
        ...tool("x.ai/task/create"),
        id: "root-event",
        category: "task",
        status: "running",
        arguments: {
          task_id: "root",
          prompt: "Root prompt",
          subagentType: "general-purpose",
          persona: "reviewer",
          forkContext: false,
          sessionId: "arg-session"
        },
        output: circularOutput
      },
      {
        ...tool("x.ai/agent/run"),
        id: "child-event",
        category: "unknown",
        status: "completed",
        arguments: {
          parent_task_id: "root",
          taskId: "child",
          description: "Child prompt"
        },
        output: { session_id: "output-session", worktree: "../wt" }
      },
      {
        ...tool("x.ai/fs/read_file"),
        id: "ignored-tool",
        category: "filesystem"
      }
    ], new Set(["reviewer"]), 1);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      id: "root",
      description: "Root prompt",
      subagentType: "general-purpose",
      persona: "reviewer",
      forkContext: false,
      childSessionId: "arg-session",
      outputPreview: null,
      depthWarning: false
    });
    expect(tasks[0].children[0]).toMatchObject({
      id: "child",
      parentId: "root",
      description: "Child prompt",
      childSessionId: "output-session",
      worktree: "../wt",
      depth: 1,
      depthWarning: true
    });
  });

  it("renders permission states and blocks unsupported approval", () => {
    const onDecision = vi.fn();
    render(
      <PermissionPanel
        permissions={[permission("unsupported")]}
        debugRaw={false}
        rules={{
          allow: ["Read(**)", "Authorization: Bearer secret"],
          deny: ["Bash(sudo *)"],
          source: "CLI flags"
        }}
        onDecision={onDecision}
      />
    );

    const permissionRules = screen.getByLabelText(/configured permission rules/i);
    expect(within(permissionRules).getByText("Read(**)")).toBeInTheDocument();
    expect(within(permissionRules).getByText(/\[redacted]/)).toBeInTheDocument();
    expect(within(permissionRules).getByText("Bash(sudo *)")).toBeInTheDocument();
    expect(within(permissionRules).getByText(/Deny rules take precedence/i)).toBeInTheDocument();
    expect(within(permissionRules).getByText("Source: CLI flags")).toBeInTheDocument();
    expect(screen.getByLabelText(/permission policy editor/i)).toHaveTextContent(/Policy editing is blocked/i);
    expect(screen.getByRole("button", { name: /add deny rule/i })).toBeDisabled();
    expect(screen.getByText(/fails closed/i)).toBeInTheDocument();
    expect(screen.getByLabelText("unknown risk label")).toHaveTextContent("unknown");
    expect(screen.getByText("terminal")).toBeInTheDocument();
    expect(screen.getByText(/session: blocked/i)).toBeInTheDocument();
    expect(document.querySelector("[data-icon-role='risk-unknown']")).toBeTruthy();
    expect(screen.getByText(/Blocked by AgenCope fail-closed policy/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^approve$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^deny$/i })).toBeDisabled();
  });

  it("renders PermissionCockpit around the permission panel surface", () => {
    const onDecision = vi.fn();
    render(
      <PermissionCockpit
        permissions={[permission("pending")]}
        debugRaw={false}
        rules={{ allow: ["Read(**)"], deny: ["Bash(rm *)"], source: "CLI flags" }}
        onDecision={onDecision}
      />
    );

    expect(screen.getByText("Permissions")).toBeInTheDocument();
    expect(screen.getByLabelText(/configured permission rules/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^approve$/i }));
    expect(onDecision).toHaveBeenCalledWith("r1", "approved");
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

    fireEvent.click(screen.getAllByRole("button", { name: /^approve$/i })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /^deny$/i })[0]);

    expect(onDecision).toHaveBeenCalledWith("req-1", "approved");
    expect(onDecision).toHaveBeenCalledWith("req-1", "denied");
    expect(screen.getByText(/npm test/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^deny$/i })[1]).toBeDisabled();
  });

  it("renders expanded feature panels", () => {
    const onMcpAction = vi.fn();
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
            transport: "stdio",
            source: "env",
            sourcePath: "AGENCOPE_MCP_SERVERS_JSON",
            env: { API_KEY: "[redacted]" },
            envExpansion: "references",
            headers: { Authorization: "[redacted]" },
            status: "running",
            startupTimeoutSec: 10,
            toolTimeoutSec: 60,
            toolTimeouts: { slow_analysis: 120 },
            oauthStatus: "required",
            capabilities: { tools: true, resources: true, prompts: false, sampling: false },
            tools: [
              {
                name: "read_repo",
                description: "Read repository",
                risk: "read",
                inputSchema: { type: "object", required: ["path"], properties: ["path"] },
                outputSchema: { type: "object", properties: ["contents"] }
              }
            ],
            resources: [{ uri: "file:///repo", name: "Repo", mimeType: "text/plain" }],
            prompts: [{ name: "review", description: "Review prompt", arguments: ["path"] }]
          }
        ]}
        onUnsupportedAction={onMcpAction}
      />
    );
    const mcpItem = screen.getByText("mock-mcp").closest("li") as HTMLElement;
    expect(screen.getByText("mock-mcp")).toBeInTheDocument();
    expect(screen.getByText("read_repo")).toBeInTheDocument();
    expect(screen.getByText("stdio")).toBeInTheDocument();
    expect(screen.getByText("source AGENCOPE_MCP_SERVERS_JSON")).toBeInTheDocument();
    expect(screen.getByText("1 env values / 1 headers")).toBeInTheDocument();
    expect(screen.getByText("env expansion references")).toBeInTheDocument();
    expect(screen.getByText("running")).toBeInTheDocument();
    expect(screen.getByText("oauth required")).toBeInTheDocument();
    expect(screen.getByText("startup 10s / tool 60s")).toBeInTheDocument();
    expect(screen.getByText("per-tool timeouts slow_analysis 120s")).toBeInTheDocument();
    expect(screen.getByText("capabilities tools on, resources on, prompts off, sampling off")).toBeInTheDocument();
    expect(screen.getByText("Read repository")).toBeInTheDocument();
    expect(screen.getByText(/input object; props path; required path/i)).toBeInTheDocument();
    expect(screen.getByText(/output object; props contents/i)).toBeInTheDocument();
    expect(screen.getByText("resource Repo")).toBeInTheDocument();
    expect(screen.getByText("prompt review")).toBeInTheDocument();
    expect(screen.getByText(/args path/i)).toBeInTheDocument();
    expect(screen.getByText(/Live MCP actions are fail-closed/i)).toBeInTheDocument();
    fireEvent.click(within(mcpItem).getByRole("button", { name: /^enable$/i }));
    fireEvent.click(within(mcpItem).getByRole("button", { name: /^disable$/i }));
    fireEvent.click(within(mcpItem).getByRole("button", { name: /^refresh status$/i }));
    fireEvent.click(within(mcpItem).getByRole("button", { name: /^use tool$/i }));
    expect(onMcpAction).toHaveBeenCalledWith("mock-mcp", "enable");
    expect(onMcpAction).toHaveBeenCalledWith("mock-mcp", "disable");
    expect(onMcpAction).toHaveBeenCalledWith("mock-mcp", "refresh-status");
    expect(onMcpAction).toHaveBeenCalledWith("mock-mcp", "use-tool", "read_repo");

    const onConfigAction = vi.fn();
    const configRender = render(
      <ConfigPanel
        snapshot={configOverviewResponse()}
        onUnsupportedAction={onConfigAction}
      />
    );
    const configPanel = configRender.container.querySelector("section") as HTMLElement;
    expect(within(configPanel).getByText("Active model")).toBeInTheDocument();
    expect(within(configPanel).getByText("Browser login")).toBeInTheDocument();
    expect(within(configPanel).getByText(/auth metadata present/i)).toBeInTheDocument();
    expect(within(configPanel).getByText(/providerLabel: Acme/i)).toBeInTheDocument();
    expect(within(configPanel).getByText("Grok Build")).toBeInTheDocument();
    expect(within(configPanel).getByText("AGENTS.md")).toBeInTheDocument();
    expect(within(configPanel).getByText("Grok config")).toBeInTheDocument();
    expect(within(configPanel).getByText("GrokNight")).toBeInTheDocument();
    expect(within(configPanel).getByText(/notifications enabled/i)).toBeInTheDocument();
    expect(within(configPanel).getAllByText(/Truecolor/i)).not.toHaveLength(0);
    expect(within(configPanel).getByText("Config warning.")).toBeInTheDocument();
    expect(within(configPanel).getByText("No auth source detected.")).toBeInTheDocument();
    fireEvent.click(within(configPanel).getByRole("button", { name: /switch model/i }));
    fireEvent.click(within(configPanel).getByRole("button", { name: /switch theme/i }));
    expect(onConfigAction).toHaveBeenCalledWith("switch-model", expect.objectContaining({ label: "Grok Build" }));
    expect(onConfigAction).toHaveBeenCalledWith("switch-theme", expect.objectContaining({ label: "GrokNight" }));
    fireEvent.change(within(configPanel).getByLabelText(/search config metadata/i), {
      target: { value: "AGENTS" }
    });
    expect(within(configPanel).getByText("AGENTS.md")).toBeInTheDocument();

    const onHeadlessCopy = vi.fn();
    const onHeadlessAction = vi.fn();
    const onHeadlessRun = vi.fn();
    const headlessRender = render(
      <HeadlessLab
        onCopyCommand={onHeadlessCopy}
        onUnsupportedAction={onHeadlessAction}
      />
    );
    const headlessPanel = headlessRender.container.querySelector("section") as HTMLElement;
    expect(within(headlessPanel).getByText("Headless Lab")).toBeInTheDocument();
    expect(within(headlessPanel).getByLabelText(/headless command preview/i)).toHaveTextContent("grok -p");
    expect(within(headlessPanel).getByText(/json session abc123/i)).toBeInTheDocument();
    fireEvent.change(within(headlessPanel).getByLabelText(/^prompt$/i), {
      target: { value: "Summarize staged changes." }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/^model$/i), {
      target: { value: "grok-4" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/^workspace$/i), {
      target: { value: "/repo" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/^output$/i), {
      target: { value: "streaming-json" }
    });
    expect(within(headlessPanel).getByText(/stream 4 events/i)).toBeInTheDocument();
    fireEvent.change(within(headlessPanel).getByLabelText(/^session$/i), {
      target: { value: "resume" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/session id/i), {
      target: { value: "resume-session" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/max turns/i), {
      target: { value: "2" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/^effort$/i), {
      target: { value: "high" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/permission mode/i), {
      target: { value: "confirm" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/run mode/i), {
      target: { value: "dry-run" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/tool allowlist/i), {
      target: { value: "read_file" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/tool denylist/i), {
      target: { value: "" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/allow rules/i), {
      target: { value: "Bash(npm*)" }
    });
    fireEvent.change(within(headlessPanel).getByLabelText(/deny rules/i), {
      target: { value: "Write(**)" }
    });
    fireEvent.click(within(headlessPanel).getByLabelText(/yolo/i));
    expect(within(headlessPanel).getByText(/auto-approves file writes/i)).toBeInTheDocument();
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /copy command/i }));
    expect(onHeadlessCopy).toHaveBeenCalledWith(expect.stringContaining("--yolo"));
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^dry run$/i }));
    expect(within(headlessPanel).getByText(/Dry run:/i)).toBeInTheDocument();
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^run command$/i }));
    expect(onHeadlessAction).toHaveBeenCalledWith("run-command", expect.objectContaining({ riskLevel: "yolo" }));
    const runSafeRender = render(
      <HeadlessLab
        initialOptions={{
          ...defaultHeadlessOptions(),
          outputFormat: "plain",
          sessionMode: "continue",
          executionMode: "run-safe"
        }}
        onRunCommand={onHeadlessRun}
        runError="Run blocked"
        runResult={{
          schemaVersion: AGENCOPE_HEADLESS_LAB_SCHEMA_VERSION,
          ok: true,
          preview: buildHeadlessCommand({ ...defaultHeadlessOptions(), executionMode: "run-safe" }),
          exitCode: 0,
          stdoutBytes: 36,
          stderrBytes: 0,
          timedOut: true,
          summary: {
            ok: false,
            message: "Headless output could not be parsed.",
            output: {
              ok: true,
              events: [{ type: "text", data: "stream chunk", sessionId: "s1" }],
              text: "",
              thoughts: [],
              sessionId: "s1",
              malformedLines: []
            }
          }
        }}
      />
    );
    const runSafePanel = runSafeRender.container.querySelector("section") as HTMLElement;
    expect(within(runSafePanel).getByText(/plain 21 chars/i)).toBeInTheDocument();
    expect(within(runSafePanel).getByText("Run blocked")).toBeInTheDocument();
    expect(within(runSafePanel).getByLabelText("Headless run result")).toHaveTextContent("text: stream chunk");
    expect(within(runSafePanel).getByLabelText("Headless run result")).toHaveTextContent("timed out");
    fireEvent.click(within(runSafePanel).getByRole("button", { name: /^run command$/i }));
    expect(onHeadlessRun).toHaveBeenCalledWith(expect.objectContaining({ executionMode: "run-safe" }));

    const onMemoryAction = vi.fn();
    const onMemoryPreview = vi.fn();
    render(
      <MemoryBrowser
        snapshot={memoryApiResponse()}
        runtimeEvents={memoryRuntimeEvents()}
        previews={{
          "global-memory": memoryPreview()
        }}
        onPreview={onMemoryPreview}
        onUnsupportedAction={onMemoryAction}
      />
    );
    expect(screen.getByText("Global MEMORY.md")).toBeInTheDocument();
    const globalMemoryItem = screen.getByText("Global MEMORY.md").closest("li") as HTMLElement;
    fireEvent.click(within(globalMemoryItem).getByRole("button", { name: /open redacted/i }));
    expect(onMemoryPreview).toHaveBeenCalledWith(expect.objectContaining({ id: "global-memory" }));
    expect(screen.getByText("Redacted preview from ~/.grok/memory/MEMORY.md")).toBeInTheDocument();
    expect(screen.getByText("[redacted memory preview]")).toBeInTheDocument();
    expect(screen.getByText("watcher enabled")).toBeInTheDocument();
    expect(screen.getByText("env enabled")).toBeInTheDocument();
    expect(screen.getByText("cli enabled")).toBeInTheDocument();
    expect(screen.getByText("config enabled")).toBeInTheDocument();
    expect(screen.getByText("runtime enabled")).toBeInTheDocument();
    expect(screen.getByText("Malformed session log metadata in project: broken.tmp")).toBeInTheDocument();
    const memoryOperations = screen.getByLabelText("Memory operation states");
    expect(within(memoryOperations).getByText("Retention")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("configured")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("14 days")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Disabled by policy")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("no")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Stale index rebuild")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("stale")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Open")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("redacted-preview")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Edit")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Delete")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Clear")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Export")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("metadata-json")).toBeInTheDocument();
    expect(within(memoryOperations).getByText("Import")).toBeInTheDocument();
    expect(within(memoryOperations).getAllByText("fail-closed")).toHaveLength(5);
    expect(screen.getByText("Runtime Events")).toBeInTheDocument();
    expect(screen.getByText("Runtime status")).toBeInTheDocument();
    expect(screen.getByText("First-turn injection")).toBeInTheDocument();
    expect(screen.getByText("Post-compaction search")).toBeInTheDocument();
    expect(screen.getByText("/flush")).toBeInTheDocument();
    expect(screen.getByText("/dream")).toBeInTheDocument();
    expect(screen.getByText("output ~/.grok/memory/project/sessions/2026-05-18.md")).toBeInTheDocument();
    expect(screen.getByText("output ~/.grok/memory/project/MEMORY.md")).toBeInTheDocument();
    expect(screen.getAllByText("stale").length).toBeGreaterThan(1);
    expect(screen.getByText("Memory metadata is older than 30 days.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/search memory metadata/i), {
      target: { value: "sessions" }
    });
    expect(screen.getAllByText("project session summaries")).toHaveLength(2);
    expect(screen.getByText("Search Results")).toBeInTheDocument();
    const memorySearchResults = screen.getByLabelText("Memory search results");
    expect(
      within(memorySearchResults).getByText(
        (_, element) =>
          element?.tagName === "SPAN" &&
          element.textContent?.includes("source sessions:project / score 0.50 / recency") === true
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/Metadata match for project session summaries/)).toBeInTheDocument();
    const memoryItem = screen
      .getAllByText("project session summaries")
      .map((node) => node.closest("li") as HTMLElement)
      .find((item) => within(item).queryByRole("button", { name: /open redacted/i })) as HTMLElement;
    fireEvent.click(within(memoryItem).getByRole("button", { name: /open redacted/i }));
    fireEvent.click(within(memoryItem).getByRole("button", { name: /^edit$/i }));
    expect(within(memoryItem).getByText("Edit requires a redacted preview and confirmation.")).toBeInTheDocument();
    fireEvent.click(within(memoryItem).getByRole("button", { name: /^confirm edit$/i }));
    fireEvent.click(within(memoryItem).getByRole("button", { name: /^delete$/i }));
    expect(within(memoryItem).getByText("Delete requires confirmation.")).toBeInTheDocument();
    fireEvent.click(within(memoryItem).getByRole("button", { name: /^confirm delete$/i }));
    expect(onMemoryAction).toHaveBeenCalledWith(
      expect.objectContaining({ title: "project session summaries" }),
      "open"
    );
    expect(onMemoryAction).toHaveBeenCalledWith(
      expect.objectContaining({ title: "project session summaries" }),
      "edit"
    );
    expect(onMemoryAction).toHaveBeenCalledWith(
      expect.objectContaining({ title: "project session summaries" }),
      "delete"
    );

    const onHookPluginAction = vi.fn();
    render(
      <HookPluginInspector
        snapshot={hookPluginApiResponse()}
        onUnsupportedAction={onHookPluginAction}
      />
    );
    expect(screen.getByText("Project Guard")).toBeInTheDocument();
    expect(screen.getByText("PreToolUse")).toBeInTheDocument();
    expect(screen.getByText("Conflicts: none")).toBeInTheDocument();
    expect(screen.getByText("Marketplace source: project .grok/plugins")).toBeInTheDocument();
    expect(screen.getByText("status enabled")).toBeInTheDocument();
    expect(screen.getByText("Last result: not reported")).toBeInTheDocument();
    expect(screen.getByText("Stdin envelope: full hook event JSON on stdin")).toBeInTheDocument();
    expect(screen.getByText("Stdout decision: stdout JSON allow/deny decision is respected")).toBeInTheDocument();
    expect(screen.getByText("Exit codes: 0 allows; 2 denies; other nonzero exits fail open")).toBeInTheDocument();
    expect(screen.getByText("Fail-open errors: timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies")).toBeInTheDocument();
    expect(screen.getByText("Reload state: manual reload available; AgenCope reload control fails closed")).toBeInTheDocument();
    expect(screen.getByText("Trust state: requires project trust")).toBeInTheDocument();
    expect(screen.getByText("unsigned_or_untrusted")).toBeInTheDocument();
    expect(screen.getByText(/Project Guard has executable components and is not trusted/)).toBeInTheDocument();
    const pluginItem = screen.getByText("Project Guard").closest("li") as HTMLElement;
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^trust$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^uninstall$/i }));
    expect(within(pluginItem).getByText(/Uninstall is irreversible from AgenCope/i)).toBeInTheDocument();
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^confirm uninstall$/i }));
    fireEvent.change(screen.getByLabelText(/search hooks and plugins/i), {
      target: { value: "safe-shell" }
    });
    expect(screen.getByText("bin/safe-shell.sh")).toBeInTheDocument();
    const hookItem = screen.getByText("PreToolUse").closest("li") as HTMLElement;
    fireEvent.click(within(hookItem).getByRole("button", { name: /^remove hook$/i }));
    expect(within(hookItem).getByText(/Removing a hook is irreversible from AgenCope/i)).toBeInTheDocument();
    fireEvent.click(within(hookItem).getByRole("button", { name: /^confirm remove hook$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^reload hooks$/i }));
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "trust-plugin",
      expect.objectContaining({ name: "Project Guard" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "uninstall-plugin",
      expect.objectContaining({ name: "Project Guard" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "remove-hook",
      expect.objectContaining({ event: "PreToolUse" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith("reload-hooks", null);

    const onSkillsAction = vi.fn();
    const onPreviewSkill = vi.fn();
    const onLoadSession = vi.fn();
    const subagentRender = render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse()}
        tools={[
          {
            ...tool("x.ai/subagent/task"),
            id: "parent-task",
            category: "task",
            status: "completed",
            taskId: "task-parent",
            arguments: {
              description: "Review the diff",
              subagent_type: "explore",
              persona: "reviewer",
              capability_mode: "read-only",
              model: "grok-build",
              fork_context: true,
              worktree: "../worktrees/review"
            },
            output: { sessionId: "child-session", summary: "Done" }
          },
          {
            ...tool("x.ai/subagent/task"),
            id: "child-task",
            category: "task",
            status: "failed",
            taskId: "task-child",
            arguments: {
              parentTaskId: "task-parent",
              description: "Nested audit",
              persona: "missing-persona",
              capabilityMode: "all",
              resumeFrom: "child-session"
            },
            output: "failed"
          },
          {
            ...tool("x.ai/agent/run"),
            id: "fallback-task",
            category: "task",
            status: "running",
            arguments: {
              forkContext: false
            },
            output: null
          }
        ]}
        previews={{
          "skill:local:review": {
            schemaVersion: 1,
            skillId: "skill:local:review",
            title: "review",
            sourcePath: "/repo/.grok/skills/review/SKILL.md",
            content: "redacted preview",
            redacted: true,
            truncated: false,
            originalBytes: 16,
            maxBytes: 12288
          }
        }}
        previewLoadingId={null}
        previewErrors={{ "skill:local:review": "Preview warning." }}
        onPreviewSkill={onPreviewSkill}
        onUnsupportedAction={onSkillsAction}
        onLoadSession={onLoadSession}
      />
    );
    const subagentPanel = subagentRender.container.querySelector("section") as HTMLElement;
    expect(within(subagentPanel).getAllByText("Project Review")).not.toHaveLength(0);
    expect(within(subagentPanel).getByText("redacted preview")).toBeInTheDocument();
    expect(within(subagentPanel).getAllByText("general-purpose")).not.toHaveLength(0);
    expect(within(subagentPanel).getAllByText("reviewer")).not.toHaveLength(0);
    expect(within(subagentPanel).getByText("Review the diff")).toBeInTheDocument();
    expect(within(subagentPanel).getByText("Nested audit")).toBeInTheDocument();
    expect(within(subagentPanel).getByText("x.ai/agent/run")).toBeInTheDocument();
    expect(within(subagentPanel).getByText("fresh context")).toBeInTheDocument();
    expect(within(subagentPanel).getByText(/default capability/)).toBeInTheDocument();
    expect(within(subagentPanel).getAllByText(/conflicts:/i).length).toBeGreaterThan(1);
    expect(within(subagentPanel).getByText(/Requested persona is missing/i)).toBeInTheDocument();
    expect(within(subagentPanel).getByText(/at or beyond the configured limit/i)).toBeInTheDocument();
    const skillItem = within(subagentPanel).getAllByText("Project Review")[0].closest("li") as HTMLElement;
    fireEvent.click(within(skillItem).getByRole("button", { name: /^preview$/i }));
    fireEvent.click(within(skillItem).getByRole("button", { name: /^invoke$/i }));
    const taskItem = within(subagentPanel).getByText("Review the diff").closest("li") as HTMLElement;
    fireEvent.click(within(taskItem).getByRole("button", { name: /load child session/i }));
    fireEvent.click(within(taskItem).getAllByRole("button", { name: /^resume$/i })[0]);
    fireEvent.click(within(taskItem).getByRole("button", { name: /apply worktree/i }));
    expect(within(taskItem).getByText(/Applying a worktree can overwrite local files/i)).toBeInTheDocument();
    fireEvent.click(within(taskItem).getByRole("button", { name: /^confirm apply worktree$/i }));
    fireEvent.click(within(taskItem).getByRole("button", { name: /remove worktree/i }));
    expect(within(taskItem).getByText(/Removing a worktree can discard files/i)).toBeInTheDocument();
    fireEvent.click(within(taskItem).getByRole("button", { name: /^confirm remove worktree$/i }));
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^\/skillify$/i }));
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^\/create-skill$/i }));
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^spawn$/i }));
    fireEvent.click(within(subagentPanel).getByRole("button", { name: /^worktree$/i }));
    expect(onPreviewSkill).toHaveBeenCalledWith(expect.objectContaining({ name: "Project Review" }));
    expect(onSkillsAction).toHaveBeenCalledWith("invoke-skill", expect.objectContaining({ name: "Project Review" }));
    expect(onSkillsAction).toHaveBeenCalledWith("resume-subagent", expect.objectContaining({ description: "Review the diff" }));
    expect(onSkillsAction).toHaveBeenCalledWith("apply-worktree", expect.objectContaining({ worktree: "../worktrees/review" }));
    expect(onSkillsAction).toHaveBeenCalledWith("remove-worktree", expect.objectContaining({ worktree: "../worktrees/review" }));
    expect(onSkillsAction).toHaveBeenCalledWith("skillify", null);
    expect(onSkillsAction).toHaveBeenCalledWith("create-skill", null);
    expect(onSkillsAction).toHaveBeenCalledWith("spawn-subagent", null);
    expect(onSkillsAction).toHaveBeenCalledWith("create-worktree", null);
    expect(onLoadSession).toHaveBeenCalledWith("child-session");
    fireEvent.change(within(subagentPanel).getByLabelText(/search skills/i), {
      target: { value: "Nested" }
    });
    expect(within(subagentPanel).getByText("Nested audit")).toBeInTheDocument();

    render(<DadPanel state={dadUnavailable} />);
    expect(screen.getAllByText(/DAD plugin not detected/i).length).toBeGreaterThan(1);
    expect(screen.getByText("not installed")).toBeInTheDocument();
    expect(screen.getByText(/pause: fail-closed/)).toBeInTheDocument();
  });

  it("renders empty and fallback states for roadmap panels", () => {
    render(
      <DadPanel
        state={{
          available: true,
          installStatus: "installed v0.1.0",
          supervision: "Active supervision",
          doctorChecks: [{ id: "dad-runtime", status: "pass", summary: "Runtime files present." }],
          commands: ["/dad", "/dad doctor", "/dad pause", "/dad resume", "/dad repair", "/dad stop"],
          modes: ["monitor", "repair"],
          runtimeData: [{ label: "trace dir", value: ".grok/dad/traces" }],
          eventTraces: ["plan-loop started"],
          loops: ["plan"],
          watchdogs: ["timeout"],
          evidenceGates: ["tests"],
          controls: {
            pause: "fail-closed",
            resume: "fail-closed",
            repair: "fail-closed",
            stop: "fail-closed"
          },
          safetyBoundaries: ["manual approval required"],
          validation: ["run /dad doctor"]
        }}
      />
    );
    expect(screen.getByText("available")).toBeInTheDocument();
    expect(screen.getByText("plan")).toBeInTheDocument();
    expect(screen.getByText("installed v0.1.0")).toBeInTheDocument();
    expect(screen.getByText("/dad, /dad doctor, /dad pause, /dad resume, /dad repair, /dad stop")).toBeInTheDocument();
    expect(screen.getByText("dad-runtime")).toBeInTheDocument();
    expect(screen.getByText("plan-loop started")).toBeInTheDocument();
    expect(screen.getByText("manual approval required")).toBeInTheDocument();
    expect(screen.getByText("run /dad doctor")).toBeInTheDocument();

    render(<HookPluginInspector snapshot={hookPluginApiResponse({ plugins: [], hooks: [] })} />);
    expect(screen.getByText(/No hook or plugin metadata discovered/i)).toBeInTheDocument();
    render(
      <HookPluginInspector
        snapshot={hookPluginApiResponse({
          plugins: [
            {
              ...hookPluginApiResponse().plugins[0],
              id: "trusted",
              name: "Trusted",
              trust: "trusted",
              hooks: [],
              skills: []
            }
          ],
          hooks: []
        })}
      />
    );
    expect(screen.getByText("Trusted")).toBeInTheDocument();
    expect(screen.getAllByText(/none/i)).not.toHaveLength(0);
    render(<HookPluginInspector snapshot={null} />);
    expect(screen.getByText(/Hook and plugin metadata has not loaded yet/i)).toBeInTheDocument();
    render(<HookPluginInspector snapshot={hookPluginApiResponse()} loading={true} />);
    expect(screen.getByText(/Loading hook and plugin metadata/i)).toBeInTheDocument();
    render(<HookPluginInspector snapshot={hookPluginApiResponse()} error="Hook scan failed." />);
    expect(screen.getByText("Hook scan failed.")).toBeInTheDocument();
    const noMatchRender = render(<HookPluginInspector snapshot={hookPluginApiResponse()} />);
    const noMatchPanel = noMatchRender.container.querySelector("section") as HTMLElement;
    fireEvent.change(within(noMatchPanel).getByLabelText(/search hooks and plugins/i), {
      target: { value: "no-match" }
    });
    expect(within(noMatchPanel).getByText(/No hook or plugin metadata matches this search/i)).toBeInTheDocument();

    render(<ConfigPanel snapshot={null} />);
    expect(screen.getByText(/Configuration metadata has not loaded yet/i)).toBeInTheDocument();
    render(<ConfigPanel snapshot={configOverviewResponse()} loading={true} />);
    expect(screen.getByText(/Loading configuration metadata/i)).toBeInTheDocument();
    render(<ConfigPanel snapshot={configOverviewResponse()} error="Config scan failed." />);
    expect(screen.getByText("Config scan failed.")).toBeInTheDocument();
    const configVariant = render(
      <ConfigPanel
        snapshot={{
          ...configOverviewResponse(),
          sources: [
            ...configOverviewResponse().sources,
            {
              id: "project-config",
              label: "Project config",
              kind: "project-config" as const,
              path: "/repo/.grok/config.toml",
              status: "active" as const,
              precedence: 80,
              redacted: true as const,
              message: "Project config loaded"
            }
          ],
          warnings: [],
          auth: {
            ...configOverviewResponse().auth,
            methods: [
              ...configOverviewResponse().auth.methods,
              {
                ...configOverviewResponse().auth.methods[0],
                id: "configured-api-key",
                label: "API key",
                status: "configured" as const
              },
              {
                ...configOverviewResponse().auth.methods[0],
                id: "missing-oidc",
                label: "OIDC",
                status: "missing" as const
              },
              {
                ...configOverviewResponse().auth.methods[0],
                id: "stale-device",
                label: "Device code",
                status: "stale" as const
              },
              {
                ...configOverviewResponse().auth.methods[0],
                id: "available-external",
                label: "External provider",
                status: "available" as const
              }
            ],
            failureStates: [],
            providerMetadata: {},
            freshness: {
              ...configOverviewResponse().auth.freshness,
              authFilePath: null,
              exists: false,
              modifiedAt: null,
              ageDays: null,
              reauthNeeded: true
            }
          },
          effectiveSettings: [
            {
              ...configOverviewResponse().effectiveSettings[0],
              id: "unset",
              value: null,
              details: []
            }
          ],
          models: [
            {
              ...configOverviewResponse().models[0],
              active: false,
              builtIn: false,
              provider: "custom",
              contextWindow: null
            }
          ],
          projectRules: [
            {
              ...configOverviewResponse().projectRules[0],
              tokenEstimate: null,
              ignored: true,
              truncated: true
            }
          ],
          projectFeatures: [
            {
              ...configOverviewResponse().projectFeatures[0],
              exists: false,
              details: ["not configured"]
            }
          ],
          themes: [
            {
              ...configOverviewResponse().themes[0],
              active: false,
              builtIn: false
            },
            {
              ...configOverviewResponse().themes[0],
              id: "tokyo-night",
              label: "TokyoNight",
              active: false,
              builtIn: true
            }
          ],
          notifications: [
            {
              ...configOverviewResponse().notifications[0],
              enabled: null,
              events: []
            },
            {
              ...configOverviewResponse().notifications[0],
              id: "disabled-notifications",
              enabled: false
            }
          ],
          browser: {
            ...configOverviewResponse().browser,
            rawDebugVisible: true,
            localStateReset: "disabled" as const
          }
        }}
      />
    );
    expect(screen.getAllByText("not configured")).not.toHaveLength(0);
    expect(screen.getAllByText("ignored")).not.toHaveLength(0);
    expect(screen.getAllByText("truncated")).not.toHaveLength(0);
    expect(screen.getAllByText("custom")).not.toHaveLength(0);
    expect(screen.getByText(/notifications unknown/i)).toBeInTheDocument();
    expect(screen.getByText(/notifications disabled/i)).toBeInTheDocument();
    const configVariantPanel = configVariant.container.querySelector("section") as HTMLElement;
    fireEvent.change(within(configVariantPanel).getByLabelText(/search config metadata/i), {
      target: { value: "not configured" }
    });
    expect(within(configVariantPanel).getByText("Grok config")).toBeInTheDocument();
    const configNoMatch = render(
      <ConfigPanel
        snapshot={{
          ...configOverviewResponse(),
          effectiveSettings: [],
          models: [],
          projectRules: [],
          projectFeatures: [],
          themes: []
        }}
      />
    );
    const configNoMatchPanel = configNoMatch.container.querySelector("section") as HTMLElement;
    fireEvent.change(within(configNoMatchPanel).getByLabelText(/search config metadata/i), {
      target: { value: "no-match" }
    });
    expect(within(configNoMatchPanel).getByText(/No configuration metadata matches this search/i)).toBeInTheDocument();

    render(
      <TerminalDiagnosticsPanel
        diagnostics={[
          {
            id: "truecolor",
            label: "Truecolor",
            status: "supported",
            source: "COLORTERM",
            details: ["truecolor"]
          },
          {
            id: "osc52",
            label: "OSC 52 clipboard",
            status: "unknown",
            source: "terminal",
            details: ["SSH OSC 52 support depends on the outer terminal"]
          },
          {
            id: "zellij",
            label: "Zellij",
            status: "unavailable",
            source: "ZELLIJ",
            details: ["not detected"]
          }
        ]}
      />
    );
    expect(screen.getByText("Terminal diagnostics")).toBeInTheDocument();
    expect(screen.getByText("1 supported")).toBeInTheDocument();
    expect(screen.getByText("1 unknown")).toBeInTheDocument();
    expect(screen.getByText("1 unavailable")).toBeInTheDocument();
    expect(screen.getByText("OSC 52 clipboard")).toBeInTheDocument();
    expect(screen.getByText(/outer terminal/i)).toBeInTheDocument();

    render(<TerminalDiagnosticsPanel diagnostics={[]} loading={true} />);
    expect(screen.getByText(/Loading terminal diagnostics/i)).toBeInTheDocument();
    render(<TerminalDiagnosticsPanel diagnostics={[]} error="Terminal scan failed." />);
    expect(screen.getByText("Terminal scan failed.")).toBeInTheDocument();
    render(<TerminalDiagnosticsPanel diagnostics={[]} />);
    expect(screen.getByText(/No terminal diagnostics have been reported/i)).toBeInTheDocument();

    const onSwitchTheme = vi.fn();
    render(
      <ThemeSettings
        snapshot={{
          ...configOverviewResponse(),
          themes: [
            {
              ...configOverviewResponse().themes[0],
              active: true,
              compact: true
            },
            {
              ...configOverviewResponse().themes[0],
              id: "grokday",
              label: "GrokDay",
              active: false,
              syntaxStyle: "grok-day.tmTheme"
            }
          ]
        }}
        onSwitchTheme={onSwitchTheme}
      />
    );
    const themePanel = screen.getByRole("heading", { name: "Theme settings" }).closest("section") as HTMLElement;
    expect(within(themePanel).getByText("active GrokNight")).toBeInTheDocument();
    expect(within(themePanel).getByText("density normal")).toBeInTheDocument();
    expect(within(themePanel).getByText("grok-day.tmTheme")).toBeInTheDocument();
    fireEvent.click(within(themePanel).getAllByRole("button", { name: /switch theme/i })[1]);
    expect(onSwitchTheme).toHaveBeenCalledWith(expect.objectContaining({ label: "GrokDay" }));
    expect(within(themePanel).getAllByRole("button", { name: /switch theme/i })[0]).toBeDisabled();

    render(<ThemeSettings snapshot={null} />);
    expect(screen.getByText(/Theme settings have not loaded yet/i)).toBeInTheDocument();
    render(<ThemeSettings snapshot={configOverviewResponse()} loading={true} />);
    expect(screen.getByText(/Loading theme settings/i)).toBeInTheDocument();
    render(<ThemeSettings snapshot={configOverviewResponse()} error="Theme scan failed." />);
    expect(screen.getByText("Theme scan failed.")).toBeInTheDocument();

    const rulesRender = render(<RulesInspector rules={configOverviewResponse().projectRules} />);
    const rulesPanel = rulesRender.container.querySelector("section") as HTMLElement;
    expect(within(rulesPanel).getByText("Rules inspector")).toBeInTheDocument();
    expect(within(rulesPanel).getByText("AGENTS.md")).toBeInTheDocument();
    expect(within(rulesPanel).getByText(/30 tokens/)).toBeInTheDocument();
    const rulesVariant = render(
      <RulesInspector
        rules={[{
          ...configOverviewResponse().projectRules[0],
          id: "truncated-rule",
          tokenEstimate: null,
          bytes: null,
          ignored: true,
          truncated: true
        }]}
      />
    );
    const rulesVariantPanel = rulesVariant.container.querySelector("section") as HTMLElement;
    expect(within(rulesVariantPanel).getByText(/unknown tokens/)).toBeInTheDocument();
    expect(within(rulesVariantPanel).getByText("ignored")).toBeInTheDocument();
    expect(within(rulesVariantPanel).getByText(/truncated at/i)).toBeInTheDocument();
    render(<RulesInspector rules={[]} loading={true} />);
    expect(screen.getByText(/Loading rule metadata/i)).toBeInTheDocument();
    render(<RulesInspector rules={[]} error="Rules scan failed." />);
    expect(screen.getByText("Rules scan failed.")).toBeInTheDocument();
    render(<RulesInspector rules={[]} />);
    expect(screen.getByText(/No project rule metadata/i)).toBeInTheDocument();

    render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse({ skills: [], agents: [], personas: [] })}
        tools={[]}
        previews={{}}
        previewLoadingId={null}
        previewErrors={{}}
      />
    );
    expect(screen.getByText(/No subagent task activity matches this view/i)).toBeInTheDocument();
    render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse({
          skills: [],
          agents: [],
          personas: [],
          settings: {
            ...skillsAgentsApiResponse().settings,
            subagents: {
              ...skillsAgentsApiResponse().settings.subagents,
              enabled: false,
              depthLimit: null,
              defaultModel: null
            }
          }
        })}
        tools={[]}
        previews={{}}
        previewLoadingId={null}
        previewErrors={{}}
      />
    );
    expect(screen.getByText("subagents disabled")).toBeInTheDocument();
    expect(screen.getByText("depth default")).toBeInTheDocument();
    expect(screen.getByText("model inherit")).toBeInTheDocument();
    render(
      <SubagentsPanel
        snapshot={null}
        tools={[]}
        previews={{}}
        previewLoadingId={null}
        previewErrors={{}}
      />
    );
    expect(screen.getByText(/Skill and subagent metadata has not loaded yet/i)).toBeInTheDocument();
    render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse()}
        tools={[]}
        previews={{}}
        previewLoadingId="skill:local:review"
        previewErrors={{}}
        loading={true}
      />
    );
    expect(screen.getByText(/Loading skill and subagent metadata/i)).toBeInTheDocument();
    render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse()}
        tools={[]}
        previews={{}}
        previewLoadingId={null}
        previewErrors={{}}
        error="Skill scan failed."
      />
    );
    expect(screen.getByText("Skill scan failed.")).toBeInTheDocument();
    const subagentSearch = render(
      <SubagentsPanel
        snapshot={skillsAgentsApiResponse()}
        tools={[]}
        previews={{}}
        previewLoadingId={null}
        previewErrors={{}}
      />
    );
    const subagentPanel = subagentSearch.container.querySelector("section") as HTMLElement;
    fireEvent.change(within(subagentPanel).getByLabelText(/search skills/i), {
      target: { value: "no-match" }
    });
    expect(within(subagentPanel).getByText(/No skill, persona, role, or subagent metadata matches this search/i)).toBeInTheDocument();

    render(<MemoryBrowser snapshot={null} />);
    expect(screen.getByText(/Memory metadata has not loaded yet/i)).toBeInTheDocument();
    render(<MemoryBrowser snapshot={{ ...memoryApiResponse(), items: [], warnings: ["Memory missing."] }} />);
    expect(screen.getByText("Memory missing.")).toBeInTheDocument();
    render(<MemoryBrowser snapshot={{ ...memoryApiResponse(), root: null, items: [], warnings: [] }} />);
    expect(screen.getByText("No Grok memory metadata discovered.")).toBeInTheDocument();
    render(<MemoryBrowser snapshot={{ ...memoryApiResponse(), status: "disabled", disabledReasons: ["--no-memory"] }} />);
    expect(screen.getByText("Memory disabled by --no-memory.")).toBeInTheDocument();
    render(
      <MemoryBrowser
        snapshot={{
          ...memoryApiResponse(),
          root: null,
          items: [
            {
              ...memoryApiResponse().items[0],
              id: "missing-memory",
              title: "Missing MEMORY.md",
              exists: false,
              bytes: null,
              modifiedAt: null,
              entries: null
            }
          ]
        }}
      />
    );
    expect(screen.getAllByText("no memory root").length).toBeGreaterThan(0);
    expect(screen.getAllByText("missing").length).toBeGreaterThan(0);
    expect(screen.getAllByText("unknown").length).toBeGreaterThan(1);
    expect(screen.getAllByText("n/a").length).toBeGreaterThan(0);
    render(<MemoryBrowser snapshot={memoryApiResponse()} loading={true} />);
    expect(screen.getByText(/Loading memory metadata/i)).toBeInTheDocument();
    render(<MemoryBrowser snapshot={memoryApiResponse()} error="Memory failed." />);
    expect(screen.getByText("Memory failed.")).toBeInTheDocument();
  });

  it("renders hook/plugin fallback metadata branches and all fail-closed controls", () => {
    const onHookPluginAction = vi.fn();
    render(
      <HookPluginInspector
        snapshot={hookPluginApiResponse({
          plugins: [
            {
              ...hookPluginApiResponse().plugins[0],
              id: "cli:experimental",
              name: "Experimental Plugin",
              version: null,
              description: null,
              scope: "cli",
              enabled: false,
              trust: "unknown",
              trustRequired: false,
              skills: [],
              agents: [],
              hooks: [],
              mcpServers: [],
              lspServers: [],
              conflicts: ["Project Guard"],
              source: "cli --plugin-dir"
            }
          ],
          hooks: [
            {
              ...hookPluginApiResponse().hooks[0],
              id: "trusted-http-hook",
              event: "PostToolUse",
              matcher: null,
              transport: "http",
              command: null,
              url: "https://hooks.example/post",
              timeoutSec: null,
              source: "plugin",
              trusted: true,
              enabled: false,
              status: "disabled",
              lastResult: null,
              stdinEnvelope: "full hook event JSON POST body",
              stdoutDecision: "stdout is ignored for passive hooks",
              exitCodeBehavior: "0 records success; nonzero exits fail open",
              trustState: "trusted",
              pluginName: "Experimental Plugin",
              redacted: true
            },
            {
              ...hookPluginApiResponse().hooks[0],
              id: "unknown-hook",
              event: "SessionStart",
              matcher: null,
              transport: "unknown",
              command: null,
              url: null,
              timeoutSec: null,
              source: "config",
              enabled: true,
              status: "enabled",
              lastResult: "session hook skipped",
              stdoutDecision: "stdout is ignored for passive hooks",
              exitCodeBehavior: "0 records success; nonzero exits fail open"
            }
          ],
          marketplaceSources: [
            {
              name: "Unconfigured",
              type: "unknown",
              location: "",
              sourcePath: "~/.grok/settings.json",
              autoUpdate: false
            }
          ],
          marketplaceStates: [
            {
              id: "marketplace-unavailable:Unconfigured",
              state: "unavailable",
              severity: "warning",
              summary: "Marketplace source Unconfigured is unavailable or incomplete.",
              pluginName: null,
              source: "Unconfigured"
            },
            {
              id: "duplicate-plugin:Experimental Plugin",
              state: "duplicate_plugin",
              severity: "warning",
              summary: "Experimental Plugin is discovered from multiple plugin sources.",
              pluginName: "Experimental Plugin",
              source: "cli --plugin-dir, project .grok/plugins"
            },
            {
              id: "version-mismatch:Experimental Plugin",
              state: "version_mismatch",
              severity: "warning",
              summary: "Experimental Plugin has conflicting versions.",
              pluginName: "Experimental Plugin",
              source: "cli --plugin-dir, project .grok/plugins"
            },
            {
              id: "update-conflict:Experimental Plugin",
              state: "update_conflict",
              severity: "blocked",
              summary: "Experimental Plugin has multiple installed candidates; update actions stay fail-closed.",
              pluginName: "Experimental Plugin",
              source: "cli --plugin-dir, project .grok/plugins"
            }
          ],
          settings: {
            pluginsUiEnabled: false,
            disabledPlugins: ["Experimental Plugin"],
            extraPluginPaths: ["/opt/plugins"],
            cliPluginDirs: ["/tmp/plugins"],
            configSources: ["~/.grok/config.toml"]
          },
          warnings: ["Hook config warning."]
        })}
        onUnsupportedAction={onHookPluginAction}
      />
    );

    const panel = screen.getByRole("heading", { name: "Hooks & Plugins" }).closest("section") as HTMLElement;
    expect(within(panel).getByText("plugins UI disabled")).toBeInTheDocument();
    expect(within(panel).getByText("1 disabled")).toBeInTheDocument();
    expect(within(panel).getByText("Hook config warning.")).toBeInTheDocument();
    expect(within(panel).getAllByText("unknown").length).toBeGreaterThan(1);
    expect(within(panel).getAllByText(/none/i).length).toBeGreaterThan(0);
    expect(within(panel).getByText("Conflicts: Project Guard")).toBeInTheDocument();
    expect(within(panel).getByText("Marketplace source: cli --plugin-dir")).toBeInTheDocument();
    expect(within(panel).getByText("status disabled")).toBeInTheDocument();
    expect(within(panel).getByText("Last result: not reported")).toBeInTheDocument();
    expect(within(panel).getByText("Last result: session hook skipped")).toBeInTheDocument();
    expect(within(panel).getByText("Stdin envelope: full hook event JSON POST body")).toBeInTheDocument();
    expect(within(panel).getAllByText("Stdout decision: stdout is ignored for passive hooks").length).toBeGreaterThan(0);
    expect(within(panel).getAllByText("Exit codes: 0 records success; nonzero exits fail open").length).toBeGreaterThan(0);
    expect(within(panel).getByText("Trust state: trusted")).toBeInTheDocument();
    expect(within(panel).getByText("https://hooks.example/post")).toBeInTheDocument();
    expect(within(panel).getByText("Hook target unavailable")).toBeInTheDocument();
    expect(within(panel).getAllByText(/Timeout defaults/i).length).toBeGreaterThan(0);
    expect(within(panel).getByText(/plugin Experimental Plugin/i)).toBeInTheDocument();
    expect(within(panel).getByText(/unknown unconfigured/i)).toBeInTheDocument();
    expect(within(panel).getByText("unavailable")).toBeInTheDocument();
    expect(within(panel).getByText("duplicate_plugin")).toBeInTheDocument();
    expect(within(panel).getByText("version_mismatch")).toBeInTheDocument();
    expect(within(panel).getByText("update_conflict")).toBeInTheDocument();

    fireEvent.click(within(panel).getByRole("button", { name: /^add hook$/i }));
    fireEvent.click(within(panel).getByRole("button", { name: /^install plugin$/i }));
    fireEvent.click(within(panel).getByRole("button", { name: /^reload plugins$/i }));

    const pluginItem = within(panel).getByText("Experimental Plugin").closest("li") as HTMLElement;
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^enable$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^disable$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^trust$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^untrust$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^update$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^uninstall$/i }));
    expect(
      within(pluginItem).getByText(/Uninstall is irreversible from AgenCope/i)
    ).toBeInTheDocument();
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^confirm uninstall$/i }));

    const httpHookItem = within(panel).getByText("PostToolUse").closest("li") as HTMLElement;
    fireEvent.click(within(httpHookItem).getByRole("button", { name: /^remove hook$/i }));
    expect(
      within(httpHookItem).getByText(/Removing a hook is irreversible from AgenCope/i)
    ).toBeInTheDocument();
    fireEvent.click(within(httpHookItem).getByRole("button", { name: /^confirm remove hook$/i }));

    fireEvent.change(within(panel).getByLabelText(/search hooks and plugins/i), {
      target: { value: "cli" }
    });
    expect(within(panel).getByText("Experimental Plugin")).toBeInTheDocument();
    fireEvent.change(within(panel).getByLabelText(/search hooks and plugins/i), {
      target: { value: "https" }
    });
    expect(within(panel).getByText("PostToolUse")).toBeInTheDocument();
    fireEvent.change(within(panel).getByLabelText(/search hooks and plugins/i), {
      target: { value: "session" }
    });
    expect(within(panel).getByText("SessionStart")).toBeInTheDocument();

    expect(onHookPluginAction).toHaveBeenCalledWith("add-hook", null);
    expect(onHookPluginAction).toHaveBeenCalledWith("install-plugin", null);
    expect(onHookPluginAction).toHaveBeenCalledWith("reload-plugins", null);
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "enable-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "disable-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "trust-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "untrust-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "update-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "uninstall-plugin",
      expect.objectContaining({ name: "Experimental Plugin" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "remove-hook",
      expect.objectContaining({ event: "PostToolUse" })
    );
  });

  it("renders MCP fallback metadata branches", () => {
    const onRefresh = vi.fn();
    render(<McpExplorer servers={[]} loading={true} onRefresh={onRefresh} />);
    expect(screen.getByText(/Loading MCP server config/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /refresh/i })).toBeDisabled();

    render(<McpExplorer servers={[]} error="MCP failed" onRefresh={onRefresh} />);
    expect(screen.getByText("MCP failed")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /refresh/i })[1]);
    expect(onRefresh).toHaveBeenCalled();

    render(
      <McpExplorer
        servers={[
          { name: "unknown", enabled: true },
          { name: "disabled", enabled: false },
          { name: "stopped", enabled: true, status: "stopped" },
          { name: "auth", enabled: true, status: "auth_error" },
          { name: "crashed", enabled: true, status: "crashed" },
          {
            name: "remote",
            enabled: true,
            transport: "http",
            url: "http://127.0.0.1:3000/mcp",
            env: { SAFE: "1" }
          },
          {
            name: "tool-without-risk",
            enabled: true,
            tools: [{ name: "list_sessions" }]
          },
          {
            name: "headers-only",
            enabled: true,
            headers: { Authorization: "[redacted]" }
          },
          {
            name: "startup-only",
            enabled: true,
            startupTimeoutSec: 5
          },
          {
            name: "tool-only",
            enabled: true,
            toolTimeoutSec: 15
          },
          {
            name: "schema-fallbacks",
            enabled: true,
            tools: [{ name: "lookup", inputSchema: { required: ["id"] } }],
            resources: [{ uri: "file:///fallback" }],
            prompts: [{ name: "plain" }],
            capabilities: { tools: true }
          }
        ]}
      />
    );

    expect(screen.getAllByText("unknown").length).toBeGreaterThan(1);
    expect(screen.getAllByText("disabled").length).toBeGreaterThan(1);
    expect(screen.getAllByText("stopped").length).toBeGreaterThan(1);
    expect(screen.getByText("auth error")).toBeInTheDocument();
    expect(screen.getAllByText("crashed").length).toBeGreaterThan(1);
    expect(screen.getByText("http://127.0.0.1:3000/mcp")).toBeInTheDocument();
    expect(screen.getAllByText("local MCP server")).not.toHaveLength(0);
    expect(screen.getByText("list_sessions")).toBeInTheDocument();
    expect(screen.getByText("0 env values / 1 headers")).toBeInTheDocument();
    expect(screen.getByText("startup 5s / tool defaults")).toBeInTheDocument();
    expect(screen.getByText("startup defaults / tool 15s")).toBeInTheDocument();
    expect(screen.getByText(/input unknown; required id/i)).toBeInTheDocument();
    expect(screen.getByText(/resource file:\/\/\/fallback/i)).toBeInTheDocument();
    expect(screen.getByText("prompt plain")).toBeInTheDocument();
    expect(screen.getByText("capabilities tools on")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /^enable$/i }).at(-1) as HTMLElement);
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
    fireEvent.click(screen.getByRole("button", { name: /^load existing session id$/i }));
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

    const onPaletteTrigger = vi.fn();
    render(
      <>
        <button type="button" className="palette-trigger" onClick={onPaletteTrigger}>
          Palette target
        </button>
        <SessionHeader
          state={{
            ...riskyState,
            connection: "connected",
            session: { sessionId: "s1", workspace: "/repo", model: "grok-build" }
          }}
          copied={true}
          onCopySession={onCopy}
        />
      </>
    );
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    expect(onPaletteTrigger).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /copy session id/i }));
    expect(onCopy).toHaveBeenCalled();
    expect(screen.getByText("prompt running")).toBeInTheDocument();
    expect(screen.getByText("AgenCope v0.0.0")).toBeInTheDocument();
    expect(screen.getByText("build test")).toBeInTheDocument();
    expect(screen.getByText("model grok-build")).toBeInTheDocument();
    expect(screen.getByText("ACP unknown")).toBeInTheDocument();
    expect(screen.getByText("Grok unknown")).toBeInTheDocument();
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
    risk: "read",
    category: "filesystem"
  };
}

function mcpToolEvents(): ToolCallEvent[] {
  const timestamp = new Date().toISOString();
  return [
    {
      id: "mcp-search",
      type: "tool_call",
      timestamp,
      name: "x.ai/mcp/search_tool",
      status: "completed",
      risk: "read",
      category: "mcp",
      arguments: { server: "docs", query: "session/update" },
      output: { matches: 2 }
    },
    {
      id: "mcp-use",
      type: "tool_call",
      timestamp,
      name: "x.ai/mcp/use_tool",
      status: "completed",
      risk: "unknown",
      category: "mcp",
      arguments: { server: "github", tool: "issues.get", input: { id: 123 } },
      output: { status: "ok" }
    }
  ];
}

function mcpOnlyFilters() {
  const filters = defaultTimelineControlsState().filters;
  for (const key of Object.keys(filters) as Array<keyof typeof filters>) {
    filters[key] = key === "mcp";
  }
  return filters;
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
    risk: "unknown",
    operation: "terminal",
    scopeSupport: [
      { scope: "one-time", supported: status === "pending" },
      { scope: "session", supported: false, reason: "Current ACP permission bridge only supports one-time approve or deny decisions." },
      { scope: "workspace", supported: false, reason: "Current ACP permission bridge only supports one-time approve or deny decisions." },
      { scope: "time-bounded", supported: false, reason: "Current ACP permission bridge only supports one-time approve or deny decisions." }
    ],
    reason: status === "unsupported" ? "Blocked by AgenCope fail-closed policy." : undefined
  };
}

function localStatePayload(overrides: Record<string, unknown> = {}) {
  const recentSessions = Array.isArray(overrides.recentSessions)
    ? overrides.recentSessions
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
    schemaVersion: 2 as const,
    updatedAt: "2026-05-18T00:00:00.000Z",
    retention: {
      maxRecentSessions: 50,
      maxReplayEvents: 500
    },
    sessionIndex: localSessionIndex(recentSessions),
    privacy: {
      scope: "workspace" as const,
      stateDirectory: ".agencope",
      rawPayloads: "disabled" as const,
      clearHistory: "recent-sessions-and-replay-events" as const
    },
    recentSessions,
    replayEvents: [
      {
        id: "event-1",
        type: "agent_message_chunk",
        timestamp: "2026-05-18T00:00:02.000Z",
        event: { text: "safe" }
      }
    ],
    ...overrides
  };
}

function localSessionIndex(recentSessions: unknown[]) {
  const sessions = recentSessions.filter((session): session is { sessionId: string; workspace: string; updatedAt: string } =>
    session !== null &&
    typeof session === "object" &&
    "sessionId" in session &&
    "workspace" in session &&
    "updatedAt" in session &&
    typeof session.sessionId === "string" &&
    typeof session.workspace === "string" &&
    typeof session.updatedAt === "string"
  );
  const workspaces = new Map<string, { workspace: string; sessionCount: number; latestUpdatedAt: string; sessionIds: string[] }>();
  for (const session of sessions) {
    const entry = workspaces.get(session.workspace) ?? {
      workspace: session.workspace,
      sessionCount: 0,
      latestUpdatedAt: session.updatedAt,
      sessionIds: []
    };
    entry.sessionCount += 1;
    entry.latestUpdatedAt = entry.latestUpdatedAt < session.updatedAt
      ? session.updatedAt
      : entry.latestUpdatedAt;
    entry.sessionIds.push(session.sessionId);
    workspaces.set(session.workspace, entry);
  }
  return {
    updatedAt: "2026-05-18T00:00:00.000Z",
    totalSessions: sessions.length,
    workspaces: [...workspaces.values()]
  };
}

function grokSessionsPayload(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1 as const,
    root: "~/.grok/sessions",
    sessions: [
      {
        sessionKey: "11111111111111111111111111111111",
        sessionId: "session-1",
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
        status: "ready" as const,
        warnings: ["missing plan.json"]
      },
      {
        sessionKey: "22222222222222222222222222222222",
        sessionId: "session-2",
        workspace: "~/other",
        encodedWorkspace: "%2Fother",
        title: "Other session",
        model: "unknown",
        createdAt: "not-a-date",
        updatedAt: "not-a-date",
        messageCount: null,
        parentSessionId: null,
        turnCount: null,
        tokenUsage: null,
        diskBytes: 32,
        status: "warning" as const,
        warnings: []
      },
      {
        sessionKey: "33333333333333333333333333333333",
        sessionId: "session-3",
        workspace: "~/archive",
        encodedWorkspace: "%2Farchive",
        title: "Archived session",
        model: "grok-build",
        createdAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:20:00.000Z",
        messageCount: 1,
        parentSessionId: null,
        turnCount: 1,
        tokenUsage: {},
        diskBytes: 2 * 1024 * 1024,
        status: "ready" as const,
        warnings: []
      }
    ],
    warnings: ["Root warning."],
    ...overrides
  };
}

function grokSessionReplayPayload(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1 as const,
    sessionKey: "11111111111111111111111111111111",
    sessionId: "session-1",
    workspace: "~/repo",
    status: "warning" as const,
    events: [
      {
        schemaVersion: 1,
        id: "event-1",
        type: "agent_message_chunk" as const,
        timestamp: "2026-05-18T00:00:00.000Z",
        text: "Replay text"
      }
    ],
    chatHistory: [
      {
        id: "chat-1",
        line: 1,
        role: "user",
        text: "Prompt",
        syntheticReason: null
      }
    ],
    plan: {
      source: "updates.jsonl" as const,
      entries: [{ id: "step-1", text: "Plan from replay", status: "done" }]
    },
    rewindPoints: [
      {
        id: "rewind-1",
        line: 3,
        promptIndex: 1,
        createdAt: "2026-05-18T00:00:00.000Z",
        fileSnapshotCount: 2,
        afterSnapshotCount: 1,
        status: "available" as const,
        warnings: []
      }
    ],
    progress: {
      bytesRead: 100,
      totalBytes: 100,
      entriesRead: 3,
      eventsRead: 1,
      truncated: false,
      limitBytes: 5_242_880,
      limitEntries: 5_000
    },
    quarantine: [
      {
        file: "updates.jsonl" as const,
        line: 2,
        reason: "bad json"
      }
    ],
    warnings: ["Replay warning."],
    ...overrides
  };
}

function memoryApiResponse() {
  return {
    schemaVersion: 1,
    enabled: true,
    status: "enabled" as const,
    root: "~/.grok/memory",
    enabledReasons: ["--experimental-memory", "GROK_MEMORY=1"],
    disabledReasons: [],
    warnings: ["Malformed session log metadata in project: broken.tmp"],
    settings: {
      env: "enabled" as const,
      cli: "enabled" as const,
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
      retention: "configured" as const,
      retentionDays: 14,
      staleIndex: "stale" as const
    },
    actions: {
      open: "redacted-preview" as const,
      preview: "redacted-preview" as const,
      edit: "fail-closed" as const,
      delete: "fail-closed" as const,
      search: "metadata-only" as const,
      clear: "fail-closed" as const,
      export: "metadata-json" as const,
      import: "fail-closed" as const,
      rebuildIndex: "fail-closed" as const
    },
    items: [
      {
        id: "global-memory",
        kind: "global" as const,
        scope: "global",
        title: "Global MEMORY.md",
        path: "~/.grok/memory/MEMORY.md",
        exists: true,
        bytes: 120,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        entries: null,
        redacted: true as const,
        previewAvailable: true,
        stale: false,
        staleReason: null
      },
      {
        id: "sessions-project",
        kind: "sessions" as const,
        scope: "project",
        title: "project session summaries",
        path: "~/.grok/memory/project/sessions",
        exists: true,
        bytes: 80,
        modifiedAt: "2026-05-18T00:00:01.000Z",
        entries: 2,
        redacted: true as const,
        previewAvailable: false as const,
        stale: true,
        staleReason: "Memory metadata is older than 30 days."
      }
    ]
  };
}

function memoryPreview() {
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

function memoryRuntimeEvents() {
  return [
    {
      id: "memory-status",
      type: "memory_runtime" as const,
      timestamp: "2026-05-18T00:00:02.000Z",
      sessionId: "s1",
      kind: "status" as const,
      status: "enabled" as const,
      summary: "Memory runtime is enabled."
    },
    {
      id: "memory-first-turn",
      type: "memory_runtime" as const,
      timestamp: "2026-05-18T00:00:03.000Z",
      sessionId: "s1",
      kind: "first_turn_injection" as const,
      status: "completed" as const,
      summary: "First-turn memory injection completed.",
      resultCount: 2
    },
    {
      id: "memory-compaction",
      type: "memory_runtime" as const,
      timestamp: "2026-05-18T00:00:04.000Z",
      sessionId: "s1",
      kind: "post_compaction_search" as const,
      status: "completed" as const,
      summary: "Post-compaction memory search completed.",
      resultCount: 1
    },
    {
      id: "memory-flush",
      type: "memory_runtime" as const,
      timestamp: "2026-05-18T00:00:05.000Z",
      sessionId: "s1",
      kind: "flush" as const,
      status: "saved" as const,
      summary: "Memory saved by /flush.",
      path: "~/.grok/memory/project/sessions/2026-05-18.md"
    },
    {
      id: "memory-dream",
      type: "memory_runtime" as const,
      timestamp: "2026-05-18T00:00:06.000Z",
      sessionId: "s1",
      kind: "dream" as const,
      status: "saved" as const,
      summary: "Memory consolidated by /dream.",
      path: "~/.grok/memory/project/MEMORY.md"
    }
  ];
}

function hookPluginApiResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    plugins: [
      {
        id: "project:guard:Project Guard",
        name: "Project Guard",
        version: "1.0.0",
        description: "Blocks unsafe commands.",
        scope: "project" as const,
        path: "/repo/.grok/plugins/guard",
        enabled: true,
        trust: "untrusted" as const,
        trustRequired: true,
        skills: ["safe-review"],
        agents: ["guard-agent"],
        hooks: ["PreToolUse"],
        mcpServers: ["guard-mcp"],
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
        transport: "command" as const,
        command: "bin/safe-shell.sh",
        url: null,
        timeoutSec: 5,
        source: "project" as const,
        sourcePath: "/repo/.grok/hooks/pre-tool.json",
        trusted: false,
        enabled: true,
        status: "enabled" as const,
        lastResult: null,
        pluginName: null,
        redacted: false,
        failurePolicy: "fail-open-except-explicit-deny" as const,
        stdinEnvelope: "full hook event JSON on stdin",
        stdoutDecision: "stdout JSON allow/deny decision is respected",
        exitCodeBehavior: "0 allows; 2 denies; other nonzero exits fail open",
        failOpenBehavior: "timeouts, crashes, malformed output, and missing env fail open unless stdout explicitly denies",
        reloadState: "manual reload available; AgenCope reload control fails closed",
        trustState: "requires project trust"
      }
    ],
    marketplaceSources: [
      {
        name: "Local Dev",
        type: "path" as const,
        location: "/repo/plugins",
        sourcePath: "/repo/.grok/config.toml",
        autoUpdate: null
      }
    ],
    marketplaceStates: [
      {
        id: "unsigned-or-untrusted:project:guard:Project Guard",
        state: "unsigned_or_untrusted" as const,
        severity: "blocked" as const,
        summary: "Project Guard has executable components and is not trusted.",
        pluginName: "Project Guard",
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
      reloadHooks: "fail-closed" as const,
      addHook: "fail-closed" as const,
      removeHook: "fail-closed" as const,
      enablePlugin: "fail-closed" as const,
      disablePlugin: "fail-closed" as const,
      trustPlugin: "fail-closed" as const,
      untrustPlugin: "fail-closed" as const,
      installPlugin: "fail-closed" as const,
      updatePlugin: "fail-closed" as const,
      uninstallPlugin: "fail-closed" as const,
      reloadPlugins: "fail-closed" as const
    },
    warnings: [],
    ...overrides
  };
}

function skillsAgentsApiResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    skills: [
      {
        id: "skill:local:review",
        name: "Project Review",
        description: "Review the current project.",
        path: "/repo/.grok/skills/review/SKILL.md",
        scope: "local" as const,
        priority: 60,
        active: true,
        overriddenBy: null,
        conflicts: ["user:/home/dev/.grok/skills/review/SKILL.md"],
        arguments: ["target"],
        allowedTools: ["read_file"],
        userInvocable: true,
        pluginName: null,
        source: "local .grok/skills",
        contentPreviewAvailable: true,
        redacted: true
      },
      {
        id: "skill:user:review",
        name: "Project Review",
        description: "User fallback.",
        path: "~/.grok/skills/review/SKILL.md",
        scope: "user" as const,
        priority: 30,
        active: false,
        overriddenBy: "skill:local:review",
        conflicts: ["local:/repo/.grok/skills/review/SKILL.md"],
        arguments: [],
        allowedTools: [],
        userInvocable: false,
        pluginName: null,
        source: "user .grok/skills",
        contentPreviewAvailable: true,
        redacted: true
      },
      {
        id: "skill:plugin:guard",
        name: "Guard Skill",
        description: "Plugin skill.",
        path: "/repo/.grok/plugins/guard/skills/guard/SKILL.md",
        scope: "plugin" as const,
        priority: 40,
        active: true,
        overriddenBy: null,
        conflicts: [],
        arguments: [],
        allowedTools: ["grep"],
        userInvocable: true,
        pluginName: "Guard",
        source: "plugin Guard",
        contentPreviewAvailable: false,
        redacted: true
      }
    ],
    agents: [
      {
        id: "agent:built-in:general-purpose",
        name: "general-purpose",
        description: "Default worker.",
        path: "~/.grok/bundled/agents/general-purpose.md",
        scope: "built-in" as const,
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
      },
      {
        id: "agent:config:reviewer",
        name: "config-reviewer",
        description: "Config reviewer.",
        path: "~/.grok/config.toml",
        scope: "config" as const,
        builtIn: false,
        enabled: true,
        capabilityMode: null,
        model: null,
        promptFile: null,
        permissionMode: null,
        agentsMd: null,
        source: "[subagents.roles]",
        redacted: true,
        conflicts: ["general-purpose"]
      }
    ],
    personas: [
      {
        id: "persona:built-in:reviewer",
        name: "reviewer",
        description: "Reviews code.",
        path: "built-in",
        scope: "built-in" as const,
        enabled: true,
        instructionsSource: null,
        source: "built-in personas",
        redacted: true,
        conflicts: []
      },
      {
        id: "persona:config:concise",
        name: "concise",
        description: "Brief output.",
        path: "~/.grok/config.toml",
        scope: "config" as const,
        enabled: true,
        instructionsSource: ".grok/personas/concise.md",
        source: "[subagents.personas]",
        redacted: true,
        conflicts: ["reviewer"]
      }
    ],
    settings: {
      skills: {
        configSources: ["~/.grok/config.toml"],
        extraSkillPaths: ["~/skills"],
        ignoredSkillPaths: ["~/skills/wip"]
      },
      subagents: {
        enabled: true,
        env: "unset" as const,
        configEnabled: true,
        defaultModel: "grok-build",
        depthLimit: 1,
        toggles: { explore: true },
        modelOverrides: { explore: "grok-mini" },
        configSources: ["~/.grok/config.toml"]
      }
    },
    actions: {
      previewSkill: "redacted-preview" as const,
      invokeSkill: "fail-closed" as const,
      skillify: "fail-closed" as const,
      createSkill: "fail-closed" as const,
      spawnSubagent: "fail-closed" as const,
      resumeSubagent: "fail-closed" as const,
      createWorktree: "fail-closed" as const,
      applyWorktree: "fail-closed" as const
    },
    warnings: ["Skill warning."],
    ...overrides
  };
}

function configOverviewResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    sources: [
      {
        id: "defaults",
        label: "Defaults",
        kind: "default" as const,
        path: null,
        status: "active" as const,
        precedence: 0,
        redacted: true as const,
        message: "Built-in defaults"
      }
    ],
    effectiveSettings: [
      {
        id: "model.active",
        label: "Active model",
        category: "model" as const,
        value: "grok-build",
        source: "default",
        precedence: 0,
        redacted: true as const,
        details: ["CLI, env, config, default"]
      }
    ],
    auth: {
      methods: [
        {
          id: "browser",
          label: "Browser login",
          status: "active" as const,
          source: "~/.grok/auth.json",
          redacted: true as const,
          details: ["Credential file contents were not read."]
        }
      ],
      freshness: {
        authFilePath: "~/.grok/auth.json",
        exists: true,
        modifiedAt: "2026-05-18T00:00:00.000Z",
        ageDays: 1,
        reauthNeeded: false,
        tokenContentsRead: false as const,
        sourcePrecedence: ["API key", "Browser login"]
      },
      providerMetadata: {
        providerLabel: "Acme",
        tokenTtlSeconds: 3600,
        hotReload: true,
        empty: null
      },
      failureStates: ["No auth source detected."]
    },
    models: [
      {
        id: "grok-build",
        label: "Grok Build",
        provider: "xAI",
        model: "grok-build",
        builtIn: true,
        active: true,
        source: "built-in",
        contextWindow: 256000,
        redacted: true as const,
        supportsSwitch: false,
        switchAction: "fail-closed" as const,
        details: { baseUrl: null }
      }
    ],
    projectRules: [
      {
        id: "rule:global:~/.grok/AGENTS.md",
        filename: "AGENTS.md",
        path: "~/.grok/AGENTS.md",
        scope: "global" as const,
        precedence: 10,
        exists: true,
        ignored: false,
        bytes: 120,
        tokenEstimate: 30,
        truncated: false,
        maxChars: 10000,
        redacted: true as const
      }
    ],
    projectFeatures: [
      {
        id: "config",
        label: "Grok config",
        path: "/repo/.grok/config.toml",
        exists: true,
        source: "project .grok",
        redacted: true as const,
        details: ["120 bytes"]
      }
    ],
    themes: [
      {
        id: "groknight",
        label: "GrokNight",
        builtIn: true,
        active: true,
        source: "built-in",
        compact: false,
        density: "normal",
        syntaxStyle: "grok-night.tmTheme",
        redacted: true as const
      }
    ],
    notifications: [
      {
        id: "terminal-notifications",
        label: "Terminal notifications",
        enabled: true,
        source: "config.toml",
        events: ["turn_complete"],
        redacted: true as const
      }
    ],
    terminal: [
      {
        id: "truecolor",
        label: "Truecolor",
        status: "supported" as const,
        source: "COLORTERM",
        details: ["truecolor"]
      }
    ],
    browser: {
      density: "normal",
      theme: "groknight",
      reducedMotion: "browser-managed",
      rawDebugVisible: false,
      defaultPanelLayout: "cockpit",
      localStateReset: "available" as const,
      source: "AgenCope browser defaults",
      redacted: true as const
    },
    actions: {
      switchModel: "fail-closed" as const,
      switchTheme: "fail-closed" as const,
      resetLocalState: "local-api" as const
    },
    warnings: ["Config warning."],
    ...overrides
  };
}

function defaultTimelineProps(onSelect = vi.fn()) {
  const timelineState = defaultTimelineControlsState();
  return {
    query: timelineState.query,
    filters: timelineState.filters,
    followStream: timelineState.followStream,
    scrollAnchorId: timelineState.scrollAnchorId,
    onSelect,
    onQueryChange: vi.fn(),
    onFilterChange: vi.fn(),
    onFollowStreamChange: vi.fn(),
    onScrollAnchorChange: vi.fn()
  };
}

function defaultBrowserStorageUi() {
  return {
    density: "comfortable" as const,
    selectedPanel: "timeline" as const,
    timeline: defaultTimelineControlsState()
  };
}

function localStateSnapshot() {
  const recentSessions = [
    {
      sessionId: "s1",
      workspace: "/repo",
      updatedAt: "2026-05-18T00:00:00.000Z",
      model: "grok-build"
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
      sessionIndex: localSessionIndex(recentSessions),
      privacy: {
        scope: "workspace" as const,
        stateDirectory: ".agencope",
        rawPayloads: "disabled" as const,
        clearHistory: "recent-sessions-and-replay-events" as const
      },
      recentSessions,
      replayEvents: [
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

function allTimelineEvents(): AgenCopeEvent[] {
  const timestamp = new Date().toISOString();
  return [
    {
      id: "user-prompt",
      type: "user_prompt",
      timestamp,
      sessionId: "session-1",
      text: "Summarize the current run",
      summary: "Submitted 1 prompt part: Summarize the current run",
      partCount: 1,
      attachmentCount: 0
    },
    {
      id: "msg",
      type: "agent_message_chunk",
      timestamp,
      text: "Visible answer"
    },
    {
      id: "thought",
      type: "agent_thought_chunk",
      timestamp,
      text: "Visible thought"
    },
    {
      id: "tool",
      type: "tool_call",
      timestamp,
      name: "x.ai/fs/read_file",
      status: "completed",
      risk: "read",
      category: "filesystem",
      annotations: [
        {
          source: "hook",
          label: "Safe Shell",
          status: "allowed",
          output: "stdout ok"
        }
      ]
    },
    {
      id: "hook-failure",
      type: "hook_failure",
      timestamp,
      hookName: "Safe Shell",
      hookEvent: "PreToolUse",
      status: "fail-open",
      summary: "Safe Shell failed open",
      failOpen: true,
      output: { stderr: "safe" }
    },
    {
      id: "memory",
      type: "memory_runtime",
      timestamp,
      sessionId: "session-1",
      kind: "flush",
      status: "saved",
      summary: "Memory saved by /flush.",
      path: "~/.grok/memory/project/session.md",
      resultCount: 1
    },
    {
      id: "runtime-activity",
      type: "runtime_activity",
      timestamp,
      kind: "diff",
      status: "completed",
      label: "Diff",
      summary: "Diff completed for src/App.tsx.",
      target: "src/App.tsx",
      risk: "write"
    },
    {
      id: "file-change",
      type: "runtime_activity",
      timestamp,
      kind: "file_change",
      status: "completed",
      label: "File change",
      summary: "File change completed for src/styles.css.",
      target: "src/styles.css",
      risk: "write"
    },
    {
      id: "terminal-task",
      type: "runtime_activity",
      timestamp,
      kind: "terminal_task",
      status: "running",
      label: "Terminal task",
      summary: "Terminal task running for npm run test.",
      target: "npm run test",
      risk: "execute",
      taskId: "terminal-1"
    },
    {
      id: "background-task",
      type: "runtime_activity",
      timestamp,
      kind: "background_task",
      status: "running",
      label: "Background task",
      summary: "Background task running for dev server.",
      target: "dev server",
      risk: "execute",
      taskId: "background-1"
    },
    {
      id: "mcp-tool",
      type: "runtime_activity",
      timestamp,
      kind: "mcp_tool",
      status: "completed",
      label: "MCP tool",
      summary: "MCP tool completed for project-mcp/read_repo.",
      target: "project-mcp/read_repo",
      risk: "read"
    },
    {
      id: "hook-event",
      type: "runtime_activity",
      timestamp,
      kind: "hook",
      status: "completed",
      label: "Hook event",
      summary: "Hook event completed for PreToolUse.",
      target: "PreToolUse",
      risk: "execute"
    },
    {
      id: "plugin-event",
      type: "runtime_activity",
      timestamp,
      kind: "plugin",
      status: "completed",
      label: "Plugin event",
      summary: "Plugin event completed for Project Guard.",
      target: "Project Guard",
      risk: "execute"
    },
    {
      id: "plan",
      type: "plan_updated",
      timestamp,
      entries: [{ id: "todo", text: "Inspect repo", status: "done" }]
    },
    {
      id: "permission",
      type: "permission_requested",
      timestamp,
      requestId: "request-1",
      method: "x.ai/terminal/create",
      status: "pending",
      summary: "Review terminal request",
      workspace: "/repo",
      risk: "execute"
    },
    {
      id: "unsupported",
      type: "unsupported_request",
      timestamp,
      requestId: "request-2",
      method: "x.ai/unsafe",
      summary: "Blocked unsupported request",
      workspace: "/repo",
      risk: "unknown",
      extensionCategory: "unknown"
    },
    {
      id: "extension-audit",
      type: "extension_audit",
      timestamp,
      requestId: "request-2",
      method: "x.ai/terminal/create",
      category: "terminal",
      status: "blocked",
      summary: "Blocked terminal request",
      risk: "execute"
    },
    {
      id: "audit",
      type: "permission_audit",
      timestamp,
      requestId: "request-1",
      method: "x.ai/terminal/create",
      status: "denied",
      summary: "Denied terminal request"
    },
    {
      id: "session-notification",
      type: "session_notification",
      timestamp,
      sessionId: "session-1",
      kind: "turn_complete",
      severity: "info",
      summary: "Turn completed"
    },
    {
      id: "safety-audit",
      type: "safety_audit",
      timestamp,
      action: "export",
      target: "JSON replay bundle",
      status: "copied",
      summary: "Copied replay export",
      risk: "read"
    },
    {
      id: "process",
      type: "process_lifecycle",
      timestamp,
      phase: "ready",
      summary: "Grok ready"
    },
    {
      id: "session",
      type: "session_ready",
      timestamp,
      session: { sessionId: "session-1", workspace: "/repo" }
    },
    {
      id: "raw",
      type: "raw_acp_event",
      timestamp,
      method: "raw/method",
      label: "Raw debug event"
    },
    {
      id: "error",
      type: "error",
      timestamp,
      message: "Recoverable error",
      code: "E_TEST",
      recoverable: true
    }
  ];
}
