import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "../../src/components/AppShell";
import { BackgroundTasksPanel } from "../../src/components/BackgroundTasksPanel";
import { CommandPalette } from "../../src/components/CommandPalette";
import { DadPanel } from "../../src/components/DadPanel";
import { ErrorBoundary } from "../../src/components/ErrorBoundary";
import { EventLog } from "../../src/components/EventLog";
import { HookPluginInspector } from "../../src/components/HookPluginInspector";
import { InspectorRail } from "../../src/components/InspectorRail";
import { McpExplorer } from "../../src/components/McpExplorer";
import { MemoryBrowser } from "../../src/components/MemoryBrowser";
import { MessageStream } from "../../src/components/MessageStream";
import { PermissionPanel } from "../../src/components/PermissionPanel";
import { PlanPanel } from "../../src/components/PlanPanel";
import { PromptComposer } from "../../src/components/PromptComposer";
import { PromptDock } from "../../src/components/PromptDock";
import {
  RunTimeline,
  filterTimelineEntries,
  timelineEntriesFromEvents
} from "../../src/components/RunTimeline";
import { SafetyBanner } from "../../src/components/SafetyBanner";
import { SessionControls } from "../../src/components/SessionControls";
import { SessionHeader } from "../../src/components/SessionHeader";
import { SessionsPanel } from "../../src/components/SessionsPanel";
import { SetupDoctor } from "../../src/components/SetupDoctor";
import { ThoughtPanel } from "../../src/components/ThoughtPanel";
import { TimelineItem, type TimelineEntry } from "../../src/components/TimelineItem";
import { ToolCallTimeline } from "../../src/components/ToolCallTimeline";
import { initialServerState } from "../../src/lib/dashboardState";
import { dadUnavailable } from "../../src/lib/featureFixtures";
import { promptTemplates } from "../../src/lib/promptTemplates";
import { defaultTimelineControlsState } from "../../src/lib/timeline";
import type {
  AgentMessageChunkEvent,
  AgentScopeEvent,
  AgentThoughtChunkEvent,
  PermissionRequestedEvent,
  ToolCallEvent
} from "../../src/lib/events";

describe("dashboard components", () => {
  it("renders the cockpit shell slots with landmarks", () => {
    render(
      <AppShell
        header={<div>Header slot</div>}
        leftRail={<div>Left rail slot</div>}
        timeline={<div>Timeline slot</div>}
        inspector={<div>Inspector slot</div>}
        promptDock={<div>Prompt dock slot</div>}
        status={<div>Status slot</div>}
      />
    );

    expect(screen.getByText("Header slot")).toBeInTheDocument();
    expect(screen.getByLabelText("AgentScope navigation and setup")).toHaveTextContent("Left rail slot");
    expect(screen.getByLabelText("Agent run timeline")).toHaveTextContent("Timeline slot");
    expect(screen.getByLabelText("Selected event inspector")).toHaveTextContent("Inspector slot");
    expect(screen.getByText("Prompt dock slot")).toBeInTheDocument();
    expect(screen.getByText("Status slot")).toBeInTheDocument();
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
    expect(screen.getByText("11 of 11")).toBeInTheDocument();
    expect(screen.getByText("Assistant message")).toBeInTheDocument();
    expect(screen.getByText("Thought")).toBeInTheDocument();
    expect(screen.getByText("x.ai/fs/read_file")).toBeInTheDocument();
    expect(screen.getByText("Plan update")).toBeInTheDocument();
    expect(screen.getByText("Permission request")).toBeInTheDocument();
    expect(screen.getByText("Unsupported request")).toBeInTheDocument();
    expect(screen.getByText("Permission audit")).toBeInTheDocument();
    expect(screen.getByText("Process lifecycle")).toBeInTheDocument();
    expect(screen.getByText("Session ready")).toBeInTheDocument();
    expect(screen.getByText("raw/method")).toBeInTheDocument();
    expect(screen.getByText("E_TEST")).toBeInTheDocument();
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

    const { container, rerender } = render(
      <RunTimeline
        events={allTimelineEvents()}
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

    expect(screen.getByText("1 of 11")).toBeInTheDocument();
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
    const manyEvents: AgentScopeEvent[] = Array.from({ length: 151 }, (_, index) => ({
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
    const entry = timelineEntriesFromEvents([message("Inspect me")])[0];
    const { rerender } = render(
      <InspectorRail entry={null} debugRaw={false} onCopy={onCopy} />
    );

    expect(screen.getByText("No selection")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copy selected event json/i })).toBeDisabled();

    rerender(<InspectorRail entry={entry} debugRaw={false} onCopy={onCopy} />);
    expect(screen.getByText(/Raw payload display is disabled/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /copy selected event json/i }));
    expect(onCopy).toHaveBeenCalledWith(expect.stringContaining("Inspect me"));

    rerender(<InspectorRail entry={entry} debugRaw={true} onCopy={onCopy} />);
    expect(screen.getAllByText(/Inspect me/).length).toBeGreaterThan(1);
  });

  it("runs command palette commands through click and keyboard paths", () => {
    const runNew = vi.fn();
    const runRefresh = vi.fn();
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
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /search commands/i }));
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    expect(screen.getByText("New session")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "diagnostics" }
    });
    fireEvent.click(screen.getByRole("button", { name: /Refresh setup/i }));
    expect(runRefresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "missing" }
    });
    expect(screen.getByText(/No matching commands/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "K", metaKey: true });
    fireEvent.change(screen.getByLabelText(/command search/i), {
      target: { value: "new" }
    });
    fireEvent.click(screen.getByRole("button", { name: /New session/i }));
    expect(runNew).toHaveBeenCalledOnce();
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
    expect(screen.getByText("Composer slot")).toBeInTheDocument();

    rerender(
      <PromptDock
        state={{
          ...initialServerState,
          localOnly: false,
          debugRaw: true,
          yoloWarning: true
        }}
      >
        <div>Composer slot</div>
      </PromptDock>
    );
    expect(screen.getByText("review bind")).toBeInTheDocument();
    expect(screen.getByText("raw on")).toBeInTheDocument();
    expect(screen.getByText("--yolo configured")).toBeInTheDocument();
  });

  it("renders session persistence states and controls", () => {
    const onRefresh = vi.fn();
    const onDelete = vi.fn();
    const onLoadSession = vi.fn();
    const { rerender } = render(
      <SessionsPanel
        state={initialServerState}
        localState={null}
        loading={true}
        error=""
        onRefresh={onRefresh}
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
        loading={false}
        error=""
        onRefresh={onRefresh}
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText(/2 of 2 sessions shown/i)).toBeInTheDocument();
    expect(screen.getByText(/Recovered local state backup/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^refresh$/i }));
    fireEvent.click(screen.getByRole("button", { name: /delete state/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /^load$/i })[0]);
    expect(onRefresh).toHaveBeenCalledOnce();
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
        onDelete={onDelete}
        onLoadSession={onLoadSession}
      />
    );
    expect(screen.getByText("No persisted sessions yet.")).toBeInTheDocument();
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

    fireEvent.change(screen.getByLabelText(/prompt text/i), {
      target: { value: "/lo" }
    });
    expect(screen.getByRole("listbox", { name: /slash command suggestions/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /\/load <session-id>/i }));
    expect(screen.getByLabelText(/prompt text/i)).toHaveValue("/load <session-id>");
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
    expect(screen.getByText("filesystem")).toBeInTheDocument();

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
            category: "filesystem",
            arguments: { path: "TODO.md" },
            output: { truncated: true, preview: "wrote TODO.md" },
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
    expect(screen.getAllByText(/TODO.md/).length).toBeGreaterThan(0);
    expect(screen.getByText("wrote TODO.md")).toBeInTheDocument();
    expect(screen.getByText("Raw")).toBeInTheDocument();
    expect(screen.getByText("x.ai/unknown")).toBeInTheDocument();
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
    expect(screen.getByText("npm test passed")).toBeInTheDocument();
    expect(container.querySelectorAll(".tool-output")[1]?.textContent).toBe("");
  });

  it("renders background task queue summaries", () => {
    render(<BackgroundTasksPanel tools={[]} />);
    expect(screen.getByText(/task activity appears here/i)).toBeInTheDocument();

    render(
      <BackgroundTasksPanel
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

    expect(screen.getByText("x.ai/background/run")).toBeInTheDocument();
    expect(screen.getByText("watching tests")).toBeInTheDocument();
    expect(screen.getByText("task bg-1")).toBeInTheDocument();
    expect(screen.getByText("next 2026-05-18T02:00:00.000Z")).toBeInTheDocument();
    expect(screen.getByText("completed")).toBeInTheDocument();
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
    expect(screen.getByText(/Blocked by AgentScope fail-closed policy/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /approve/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /deny/i })).toBeDisabled();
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
            sourcePath: "AGENTSCOPE_MCP_SERVERS_JSON",
            env: { API_KEY: "[redacted]" },
            headers: { Authorization: "[redacted]" },
            status: "connected",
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
    expect(screen.getByText("source AGENTSCOPE_MCP_SERVERS_JSON")).toBeInTheDocument();
    expect(screen.getByText("1 env values / 1 headers")).toBeInTheDocument();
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

    const onMemoryAction = vi.fn();
    render(<MemoryBrowser snapshot={memoryApiResponse()} onUnsupportedAction={onMemoryAction} />);
    expect(screen.getByText("Global MEMORY.md")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/search memory metadata/i), {
      target: { value: "sessions" }
    });
    expect(screen.getByText("project session summaries")).toBeInTheDocument();
    const memoryItem = screen.getByText("project session summaries").closest("li") as HTMLElement;
    fireEvent.click(within(memoryItem).getByRole("button", { name: /reveal preview/i }));
    fireEvent.click(within(memoryItem).getByRole("button", { name: /^delete$/i }));
    expect(onMemoryAction).toHaveBeenCalledWith(
      expect.objectContaining({ title: "project session summaries" }),
      "reveal"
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
    const pluginItem = screen.getByText("Project Guard").closest("li") as HTMLElement;
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^trust$/i }));
    fireEvent.change(screen.getByLabelText(/search hooks and plugins/i), {
      target: { value: "safe-shell" }
    });
    expect(screen.getByText("bin/safe-shell.sh")).toBeInTheDocument();
    const hookItem = screen.getByText("PreToolUse").closest("li") as HTMLElement;
    fireEvent.click(within(hookItem).getByRole("button", { name: /^remove hook$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^reload hooks$/i }));
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "trust-plugin",
      expect.objectContaining({ name: "Project Guard" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith(
      "remove-hook",
      expect.objectContaining({ event: "PreToolUse" })
    );
    expect(onHookPluginAction).toHaveBeenCalledWith("reload-hooks", null);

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
    expect(screen.getByText("missing")).toBeInTheDocument();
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
              lspServers: []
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
              enabled: true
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
    expect(within(panel).getByText("https://hooks.example/post")).toBeInTheDocument();
    expect(within(panel).getByText("Hook target unavailable")).toBeInTheDocument();
    expect(within(panel).getAllByText(/Timeout defaults/i).length).toBeGreaterThan(0);
    expect(within(panel).getByText(/plugin Experimental Plugin/i)).toBeInTheDocument();
    expect(within(panel).getByText(/unknown unconfigured/i)).toBeInTheDocument();

    fireEvent.click(within(panel).getByRole("button", { name: /^add hook$/i }));
    fireEvent.click(within(panel).getByRole("button", { name: /^install plugin$/i }));

    const pluginItem = within(panel).getByText("Experimental Plugin").closest("li") as HTMLElement;
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^enable$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^disable$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^trust$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^untrust$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^update$/i }));
    fireEvent.click(within(pluginItem).getByRole("button", { name: /^uninstall$/i }));

    const httpHookItem = within(panel).getByText("PostToolUse").closest("li") as HTMLElement;
    fireEvent.click(within(httpHookItem).getByRole("button", { name: /^remove hook$/i }));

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
    risk: "read",
    category: "filesystem"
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
    risk: "unknown",
    reason: status === "unsupported" ? "Blocked by AgentScope fail-closed policy." : undefined
  };
}

function localStatePayload(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    updatedAt: "2026-05-18T00:00:00.000Z",
    retention: {
      maxRecentSessions: 50,
      maxReplayEvents: 500
    },
    recentSessions: [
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
    ],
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

function memoryApiResponse() {
  return {
    schemaVersion: 1,
    enabled: true,
    status: "enabled" as const,
    root: "~/.grok/memory",
    enabledReasons: ["GROK_MEMORY=1"],
    disabledReasons: [],
    warnings: [],
    settings: {
      env: "enabled" as const,
      cli: "unset" as const,
      configEnabled: true,
      watcherEnabled: true,
      initialInjectionEnabled: true,
      searchMaxResults: 6,
      configSources: ["~/.grok/config.toml"]
    },
    actions: {
      preview: "fail-closed" as const,
      delete: "fail-closed" as const,
      search: "metadata-only" as const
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
        previewAvailable: false as const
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
        previewAvailable: false as const
      }
    ]
  };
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
        pluginName: null,
        redacted: false,
        failurePolicy: "fail-open-except-explicit-deny" as const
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
      uninstallPlugin: "fail-closed" as const
    },
    warnings: [],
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

function allTimelineEvents(): AgentScopeEvent[] {
  const timestamp = new Date().toISOString();
  return [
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
      category: "filesystem"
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
      risk: "unknown"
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
