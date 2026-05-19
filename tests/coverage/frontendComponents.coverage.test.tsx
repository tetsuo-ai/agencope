import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { CommandPalette } from "../../src/components/CommandPalette";
import { ConfirmedActionButton } from "../../src/components/ConfirmedActionButton";
import { DadPanel } from "../../src/components/DadPanel";
import { EventLog } from "../../src/components/EventLog";
import { HookPluginInspector } from "../../src/components/HookPluginInspector";
import { LeftRailNav } from "../../src/components/LeftRailNav";
import { LocalStateManager } from "../../src/components/LocalStateManager";
import { MemoryBrowser } from "../../src/components/MemoryBrowser";
import { PromptComposer } from "../../src/components/PromptComposer";
import { RulesInspector } from "../../src/components/RulesInspector";
import { SandboxPanel } from "../../src/components/SandboxPanel";
import { ThemeSettings } from "../../src/components/ThemeSettings";
import { TimelineItem, type TimelineEntry } from "../../src/components/TimelineItem";
import {
  PROMPT_DRAFT_MAX_CHARS
} from "../../src/lib/browserStorage";
import { initialServerState } from "../../src/lib/dashboardState";
import {
  AGENTSCOPE_RELEASE_SCHEMA_VERSION,
  type AgentScopeEvent,
  type AgentScopeState
} from "../../src/lib/events";
import { buildHeadlessCommand, defaultHeadlessOptions } from "../../src/lib/headlessLab";
import { type AgentScopeClientHandlers } from "../../src/lib/client";
import type { DoctorReport } from "../../src/lib/setupDoctor";
import type { ConfigOverviewSnapshot, ProjectRuleMetadata } from "../../server/configOverview";
import type { HookPluginApiSnapshot } from "../../server/hooksPlugins";
import type { MemoryApiSnapshot, MemoryPreviewApiResponse } from "../../server/memory";
import type { LocalStateApiSnapshot } from "../../src/lib/localState";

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
  }),
  httpApiUrl: vi.fn((path: string) => path)
}));

describe("frontend component coverage gaps", () => {
  beforeEach(() => {
    cleanup();
    client.handlers = undefined;
    client.send.mockReset();
    client.close.mockReset();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: memoryLocalStorage()
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn() }
    });
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: vi.fn((input, init) => defaultFetch(input, init))
    });
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: globalThis.fetch
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("covers command palette keyboard cleanup and edge navigation", () => {
    const run = vi.fn();
    const onCommandRun = vi.fn();
    const { unmount } = render(
      <CommandPalette
        items={[
          {
            id: "alpha",
            label: "Alpha command",
            description: "First command",
            shortcut: "A",
            source: "core",
            onRun: run
          },
          {
            id: "beta",
            label: "Beta command",
            description: "Second command",
            onRun: run
          }
        ]}
        onCommandRun={onCommandRun}
      />
    );

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = screen.getByRole("dialog", { name: /command palette/i });
    const search = within(dialog).getByLabelText(/command search/i);
    fireEvent.keyDown(search, { key: "x" });
    fireEvent.keyDown(search, { key: "ArrowUp" });
    expect(within(dialog).getByRole("button", { name: /Beta command/i })).toHaveFocus();

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowUp" });
    expect(within(dialog).getByRole("button", { name: /Alpha command/i })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Home" });
    expect(within(dialog).getByRole("button", { name: /Alpha command/i })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "End" });
    expect(within(dialog).getByRole("button", { name: /Beta command/i })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(within(dialog).getByRole("button", { name: /Alpha command/i })).toHaveFocus();
    dialog.classList.remove("palette-popover");
    fireEvent.keyDown(search, { key: "ArrowDown" });
    dialog.classList.add("palette-popover");
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "x" });

    for (const element of Array.from(dialog.querySelectorAll<HTMLElement>("button, input"))) {
      element.setAttribute("hidden", "");
    }
    fireEvent.keyDown(dialog, { key: "Tab" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /command palette/i })).not.toBeInTheDocument();
    unmount();
  });

  it("confirms destructive button handlers", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmedActionButton
        label="Delete thing"
        warning="Deletion warning"
        onConfirm={onConfirm}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete thing" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete thing" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete thing" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("renders DAD optional states and fallback list values", () => {
    render(
      <DadPanel
        state={{
          available: false,
          installStatus: "missing",
          supervision: "DAD supervision unavailable.",
          commands: [],
          modes: [],
          loops: [],
          watchdogs: [],
          evidenceGates: [],
          controls: {
            pause: "fail-closed",
            resume: "fail-closed",
            repair: "fail-closed",
            stop: "fail-closed"
          },
          doctorChecks: [
            { id: "doctor-fail", status: "fail", summary: "Doctor failed." },
            { id: "doctor-warn", status: "warn", summary: "Doctor warned." }
          ],
          runtimeData: [],
          eventTraces: [],
          safetyBoundaries: ["manual approval required"],
          validation: ["run /dad doctor"]
        }}
      />
    );

    expect(screen.getByText("optional")).toBeInTheDocument();
    expect(screen.getAllByText("none").length).toBeGreaterThan(0);
    expect(screen.getByText("fail")).toBeInTheDocument();
    expect(screen.getByText("no event traces")).toBeInTheDocument();
  });

  it("copies event log payloads and handles non-navigation keys", () => {
    const onCopyExport = vi.fn();
    const events: AgentScopeEvent[] = [
      {
        id: "one",
        type: "agent_message_chunk",
        timestamp: "2026-05-18T00:00:00.000Z",
        text: "one",
        raw: { token: "hidden" }
      },
      {
        id: "two",
        type: "error",
        timestamp: "2026-05-18T00:00:01.000Z",
        message: "two",
        recoverable: true
      }
    ];
    render(
      <EventLog
        events={events}
        debugRaw={false}
        state={initialServerState}
        onCopyExport={onCopyExport}
      />
    );

    const rows = Array.from(screen.getByLabelText("Event log entries").querySelectorAll("li"));
    fireEvent.keyDown(rows[0], { key: "x" });
    expect(rows[0]).not.toHaveFocus();
    fireEvent.keyDown(rows[0], { key: "Home" });
    expect(rows[0]).toHaveFocus();
    rows[1].remove();
    fireEvent.keyDown(rows[1], { key: "ArrowDown" });
    fireEvent.keyDown(rows[0], { key: "ArrowUp" });
    fireEvent.click(screen.getByRole("button", { name: /copy event agent_message_chunk json/i }));
    expect(onCopyExport).toHaveBeenCalledWith("event one JSON", expect.not.stringContaining('"raw"'));
  });

  it("renders hook/plugin marketplace severity variants", () => {
    render(
      <HookPluginInspector
        snapshot={{
          ...hookPluginSnapshot(),
          plugins: [
            {
              id: "plugin",
              name: "Plugin",
              version: null,
              description: null,
              scope: "project",
              path: "/repo/.grok/plugins/plugin",
              enabled: true,
              trust: "trusted",
              trustRequired: false,
              skills: [],
              agents: [],
              hooks: [],
              mcpServers: [],
              lspServers: [],
              conflicts: [],
              source: "project .grok/plugins"
            }
          ],
          marketplaceStates: [
            {
              id: "warning-state",
              state: "version_mismatch",
              severity: "warning",
              summary: "Update available.",
              pluginName: "Plugin",
              source: "marketplace"
            },
            {
              id: "info-state",
              state: "unavailable",
              severity: "info",
              summary: "Installed.",
              pluginName: "Plugin",
              source: "marketplace"
            }
          ]
        }}
      />
    );

    expect(screen.getByText("warning")).toHaveClass("warn");
    expect(screen.getByText("info")).toHaveClass("badge");
    expect(screen.getByText("Update available.")).toBeInTheDocument();
  });

  it("renders left rail public state, short paths, and custom templates", () => {
    const onNavigate = vi.fn();
    const onRunTemplate = vi.fn();
    render(
      <LeftRailNav
        state={{
          ...initialServerState,
          localOnly: false,
          session: { sessionId: null, workspace: "" }
        }}
        templates={[{ id: "custom", label: "Custom prompt", body: "Custom", readOnly: false }]}
        recentSessionCount={0}
        savedRunCount={0}
        commandCount={0}
        doctorStatus="pending"
        onNavigate={onNavigate}
        onRunTemplate={onRunTemplate}
      />
    );

    expect(screen.getByText("public")).toHaveClass("warn");
    expect(screen.getByTitle("")).toHaveTextContent("/");
    fireEvent.click(screen.getByRole("button", { name: /Custom prompt/i }));
    expect(screen.getByText("custom")).toBeInTheDocument();
    expect(onRunTemplate).toHaveBeenCalledWith(expect.objectContaining({ id: "custom" }));
  });

  it("summarizes local state across a single workspace", () => {
    const { rerender } = render(
      <LocalStateManager
        localState={localStateSnapshot({
          recentSessions: [
            {
              sessionId: "one",
              workspace: "/repo",
              updatedAt: "2026-05-18T00:00:00.000Z"
            }
          ]
        })}
        loading={false}
        error=""
        visibleRecentSessionCount={1}
        onRefresh={vi.fn()}
        onClearHistory={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText("1 sessions indexed across 1 workspace.")).toBeInTheDocument();

    rerender(
      <LocalStateManager
        localState={{
          ...localStateSnapshot(),
          state: {
            ...localStateSnapshot().state,
            sessionIndex: {
              updatedAt: "2026-05-18T00:00:00.000Z",
              totalSessions: 2,
              workspaces: [
                {
                  workspace: "/repo-a",
                  sessionCount: 1,
                  latestUpdatedAt: "2026-05-18T00:00:00.000Z",
                  sessionIds: ["one"]
                },
                {
                  workspace: "/repo-b",
                  sessionCount: 1,
                  latestUpdatedAt: "2026-05-18T00:00:00.000Z",
                  sessionIds: ["two"]
                }
              ]
            }
          }
        }}
        loading={false}
        error=""
        visibleRecentSessionCount={2}
        onRefresh={vi.fn()}
        onClearHistory={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText("2 sessions indexed across 2 workspaces.")).toBeInTheDocument();
  });

  it("renders memory default retention, policy reasons, and neutral runtime status", () => {
    render(
      <MemoryBrowser
        snapshot={{
          ...memorySnapshot(),
          states: {
            ...memorySnapshot().states,
            retentionDays: null,
            disabledByPolicy: true,
            disabledByPolicyReasons: ["enterprise policy"]
          },
          settings: {
            ...memorySnapshot().settings,
            configEnabled: false,
            watcherEnabled: null
          },
          items: [
            ...memorySnapshot().items,
            {
              ...memorySnapshot().items[0],
              id: "missing-date-memory",
              title: "Missing date memory",
              modifiedAt: null
            }
          ]
        }}
        previews={{
          "global-memory": { ...memoryPreview(), truncated: true }
        }}
        runtimeEvents={[
          {
            id: "memory-status",
            type: "memory_runtime",
            timestamp: "2026-05-18T00:00:00.000Z",
            kind: "status",
            status: "running",
            summary: "Searching memory."
          },
          {
            id: "memory-searching",
            type: "memory_runtime",
            timestamp: "2026-05-18T00:00:00.000Z",
            kind: "post_compaction_search",
            status: "running",
            summary: "Searching memory."
          },
          {
            id: "memory-flush",
            type: "memory_runtime",
            timestamp: "2026-05-18T00:00:00.000Z",
            kind: "flush",
            status: "failed",
            summary: "Flush failed."
          },
          {
            id: "memory-dream",
            type: "memory_runtime",
            timestamp: "2026-05-18T00:00:00.000Z",
            kind: "dream",
            status: "skipped",
            summary: "Dream skipped."
          }
        ]}
      />
    );

    expect(screen.getByText("default policy")).toBeInTheDocument();
    expect(screen.getByText("enterprise policy")).toBeInTheDocument();
    expect(screen.getByText("config disabled")).toBeInTheDocument();
    expect(screen.getByText("watcher unknown")).toBeInTheDocument();
    expect(screen.getAllByText("running")[0]).toHaveClass("badge");
    expect(screen.getByText("failed")).toHaveClass("warn");
    expect(screen.getByText("skipped")).toHaveClass("warn");
    expect(screen.getByText("runtime running")).toBeInTheDocument();
    expect(screen.getByLabelText("Global MEMORY.md redacted memory preview")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search memory metadata"), { target: { value: "Global" } });
    expect(screen.getByText(/score 1.00/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search memory metadata"), { target: { value: "Missing" } });
    expect(screen.getByText(/recency unknown/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search memory metadata"), { target: { value: "~/.grok" } });
    expect(screen.getAllByText(/score 0.50/).length).toBeGreaterThan(1);
  });

  it("covers prompt composer restore, paste, history, date, and editable-target branches", () => {
    const onDraftChange = vi.fn();
    const onSubmit = vi.fn();
    render(
      <PromptComposer
        templates={[
          { id: "blank", label: "Blank", body: "", readOnly: false },
          { id: "plan-template", label: "Plan template", body: "Plan body", readOnly: true }
        ]}
        disabled={false}
        running={false}
        safetyContext={{ workspace: "", localOnly: false, debugRaw: true, yoloWarning: true }}
        initialText=""
        promptHistory={[{
          templateId: "blank",
          text: "Historical prompt",
          submittedAt: "not-a-date"
        }, {
          templateId: "blank",
          text: "",
          submittedAt: "2026-05-18T00:00:00.000Z"
        }]}
        slashCommands={[{
          name: "conflict",
          usage: "/conflict",
          description: "Conflicting command",
          argumentHint: "No arguments",
          source: "skill",
          sourceLabel: "skill",
          conflict: "Duplicate skill command"
        }]}
        onDraftChange={onDraftChange}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    );

    const prompt = screen.getByLabelText(/prompt text/i) as HTMLTextAreaElement;
    const restoreDraft = screen.getByRole("button", { name: /restore draft/i }) as HTMLButtonElement;
    restoreDraft.disabled = false;
    fireEvent.click(restoreDraft);
    expect(prompt).toHaveValue("");

    fireEvent.paste(prompt, {
      clipboardData: { getData: () => "" }
    });
    fireEvent.change(prompt, { target: { value: "abc" } });
    prompt.setSelectionRange(1, 2);
    fireEvent.paste(prompt, {
      clipboardData: { getData: () => "z" }
    });
    expect(screen.queryByText(/Large paste truncated/i)).not.toBeInTheDocument();

    const historySelect = screen.getByLabelText(/prompt history/i);
    const bogusHistoryOption = document.createElement("option");
    bogusHistoryOption.value = "99";
    historySelect.appendChild(bogusHistoryOption);
    fireEvent.change(historySelect, { target: { value: "99" } });
    expect(prompt).toHaveValue("abc");
    expect(screen.getByRole("option", { name: /Historical prompt - saved/i })).toBeInTheDocument();
    fireEvent.change(historySelect, { target: { value: "0" } });
    expect(prompt).toHaveValue("Historical prompt");

    fireEvent.keyDown(prompt, { key: "/" });
    expect(prompt).toHaveFocus();
    fireEvent.change(prompt, { target: { value: "" } });
    fireEvent.keyDown(window, { key: "/" });
    expect(prompt).toHaveValue("/");
    expect(screen.getByText("Duplicate skill command")).toBeInTheDocument();
    expect(screen.getByText("Workspace: unknown")).toBeInTheDocument();
    expect(screen.getByText("Mode: review bind")).toBeInTheDocument();
    expect(screen.getByText("Raw debug: on")).toBeInTheDocument();
    expect(screen.getByText("Yolo: configured")).toBeInTheDocument();
    expect(screen.getByText("Likely risk: write/tool caution")).toBeInTheDocument();

    fireEvent.change(prompt, { target: { value: "x".repeat(PROMPT_DRAFT_MAX_CHARS) } });
    prompt.setSelectionRange(PROMPT_DRAFT_MAX_CHARS, PROMPT_DRAFT_MAX_CHARS);
    fireEvent.paste(prompt, {
      clipboardData: { getData: () => "overflow" }
    });
    expect(screen.getByText(/Large paste truncated/i)).toBeInTheDocument();

    fireEvent.change(prompt, { target: { value: "Prompt" } });
    fireEvent.click(screen.getByRole("button", { name: /add @file/i }));
    expect(screen.getByText(/Enter a relative file reference/)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("src/App.tsx"), { target: { value: "src/App.tsx" } });
    fireEvent.click(screen.getByRole("button", { name: /add @file/i }));
    expect(prompt.value.endsWith("\n@src/App.tsx")).toBe(true);

    fireEvent.change(prompt, { target: { value: "Prompt\n" } });
    fireEvent.change(screen.getByPlaceholderText("src/App.tsx"), { target: { value: "docs/usage.md" } });
    fireEvent.click(screen.getByRole("button", { name: /add @file/i }));
    expect(prompt.value.endsWith("Prompt\n@docs/usage.md")).toBe(true);
  });

  it("renders missing rule metadata", () => {
    render(
      <RulesInspector
        rules={[{
          id: "missing",
          filename: "AGENTS.md",
          path: "/repo/AGENTS.md",
          scope: "workspace",
          precedence: 20,
          exists: false,
          ignored: true,
          bytes: null,
          tokenEstimate: null,
          truncated: true,
          maxChars: 100,
          redacted: true
        }]}
      />
    );

    expect(screen.getByText("missing")).toBeInTheDocument();
    expect(screen.getByText("ignored")).toBeInTheDocument();
    expect(screen.getByText("truncated at 100 chars")).toBeInTheDocument();
    expect(screen.getByText(/unknown tokens/)).toBeInTheDocument();
  });

  it("maps sandbox event-log availability fallback strings", () => {
    const config = configSnapshot({
      projectFeatures: [{
        id: "sandbox",
        label: "Sandbox",
        path: "/repo/.grok/sandbox.toml",
        exists: true,
        source: "project",
        redacted: true,
        details: []
      }]
    });
    const { rerender } = render(
      <SandboxPanel
        config={config}
        doctor={doctorReport("Sandbox diagnostics ran; events file is not present.")}
      />
    );
    expect(screen.getByText("sandbox-events.jsonl not present")).toBeInTheDocument();

    rerender(
      <SandboxPanel
        config={config}
        doctor={doctorReport("Sandbox diagnostics did not report event files.")}
      />
    );
    expect(screen.getByText("not reported")).toBeInTheDocument();

    rerender(
      <SandboxPanel
        config={config}
        doctor={{ ...doctorReport("Sandbox diagnostics did not report event files."), checks: [] }}
      />
    );
    expect(screen.getAllByText("unknown").length).toBeGreaterThan(0);

    rerender(
      <SandboxPanel
        config={config}
        doctor={{
          ...doctorReport("Sandbox diagnostics did not report event files."),
          checks: [
            {
              id: "platform",
              ok: false,
              severity: "warning",
              message: "Platform is degraded."
            }
          ]
        }}
      />
    );
    expect(screen.getByText("warning / Platform is degraded.")).toBeInTheDocument();
  });

  it("renders unknown theme compact metadata", () => {
    render(
      <ThemeSettings
        snapshot={{
          ...configSnapshot(),
          themes: [{ ...configSnapshot().themes[0], active: false, compact: null }]
        }}
      />
    );

    expect(screen.getByText(/active groknight/i)).toBeInTheDocument();
    expect(screen.getByText(/compact unknown/i)).toBeInTheDocument();

    render(
      <ThemeSettings
        snapshot={{
          ...configSnapshot(),
          themes: [{ ...configSnapshot().themes[0], active: false, builtIn: false, label: "Custom Theme" }]
        }}
      />
    );
    expect(screen.getByText("custom")).toBeInTheDocument();
  });

  it("handles timeline item non-event payloads", () => {
    const onSelect = vi.fn();
    const entry: TimelineEntry = {
      id: "null-payload",
      type: "custom_event",
      title: "Null payload",
      summary: "No event payload",
      timestamp: "2026-05-18T00:00:00.000Z",
      payload: null
    };
    render(<TimelineItem entry={entry} selected={false} onSelect={onSelect} />);

    fireEvent.click(screen.getByRole("button", { name: /Null payload/i }));
    expect(onSelect).toHaveBeenCalledWith(entry);
    expect(screen.queryByLabelText("Extension timeline renderers")).not.toBeInTheDocument();

    render(
      <TimelineItem
        entry={{
          id: "tool-payload",
          type: "tool_call",
          title: "Tool payload",
          summary: "Tool annotation",
          timestamp: "2026-05-18T00:00:00.000Z",
          annotations: [{
            source: "hook",
            label: "PostToolUse",
            output: "x".repeat(100)
          }, {
            source: "agent",
            label: "No output"
          }],
          payload: {
            id: "event-1",
            type: "tool_call",
            timestamp: "2026-05-18T00:00:00.000Z",
            name: "tool",
            status: "completed",
            risk: "read",
            category: "filesystem"
          }
        }}
        selected={false}
        onSelect={onSelect}
      />
    );
    expect(screen.getByText(/PostToolUse/).textContent).toContain("...");
  });

  it("covers App replay, memory, local state, headless, refresh, and storage failure paths", async () => {
    vi.mocked(fetch).mockImplementation((input, init) => {
      const path = String(input);
      if (path === "/api/grok-sessions/replay") {
        return Promise.reject("Replay unavailable.");
      }
      if (path === "/api/memory/preview") {
        return Promise.reject("preview denied");
      }
      if (path === "/api/local-state/history" && init?.method === "DELETE") {
        return Promise.reject("History unavailable.");
      }
      if (path === "/api/headless/run") {
        return Promise.reject("Headless unavailable.");
      }
      return defaultFetch(input, init);
    });

    render(<App />);
    emitState(connectedState());

    fireEvent.click(screen.getByRole("button", { name: /Timeline connected/i }));
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: "unrelated-key" })));

    const grokSessions = await screen.findByLabelText("Grok session summaries");
    fireEvent.click(within(grokSessions).getByRole("button", { name: /Replay Grok session grok-session-1/i }));
    expect(await screen.findAllByText("Grok session replay could not be loaded.")).not.toHaveLength(0);

    const memoryPanel = screen.getByRole("heading", { name: "Memory" }).closest("section") as HTMLElement;
    const globalMemory = await within(memoryPanel).findByText("Global MEMORY.md");
    fireEvent.click(within(globalMemory.closest("li") as HTMLElement).getByRole("button", { name: /open redacted/i }));
    expect(await within(memoryPanel).findByText("Memory preview could not be loaded.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^clear history$/i }));
    const confirmClear = screen.getByRole("button", { name: /^confirm clear history$/i }) as HTMLButtonElement;
    confirmClear.disabled = false;
    fireEvent.click(confirmClear);
    expect(await screen.findByText("Local state history could not be cleared.")).toBeInTheDocument();

    const headlessPanel = screen.getByRole("heading", { name: "Headless Lab" }).closest("section") as HTMLElement;
    fireEvent.change(within(headlessPanel).getByLabelText(/run mode/i), { target: { value: "run-safe" } });
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^run command$/i }));
    expect(await within(headlessPanel).findByText("Headless run failed.")).toBeInTheDocument();

    const doctorCalls = () => vi.mocked(fetch).mock.calls.filter(([input]) => String(input) === "/api/doctor").length;
    const configCalls = () => vi.mocked(fetch).mock.calls.filter(([input]) => String(input) === "/api/config-overview").length;
    const beforeDoctor = doctorCalls();
    const beforeConfig = configCalls();
    expect((await screen.findAllByText("GrokNight")).length).toBeGreaterThan(0);
    const sandboxPanel = screen.getByRole("heading", { name: "Sandbox" }).closest("section") as HTMLElement;
    fireEvent.click(within(sandboxPanel).getByRole("button", { name: /^refresh$/i }));
    expect(doctorCalls()).toBeGreaterThan(beforeDoctor);
    expect(configCalls()).toBeGreaterThan(beforeConfig);

    const rulesPanel = screen.getByRole("heading", { name: "Rules inspector" }).closest("section") as HTMLElement;
    const rulesRefresh = within(rulesPanel).getByRole("button", { name: /^refresh$/i }) as HTMLButtonElement;
    await waitFor(() => expect(rulesRefresh).not.toBeDisabled());
    fireEvent.click(rulesRefresh);
    const themePanel = screen.getByRole("heading", { name: "Theme settings" }).closest("section") as HTMLElement;
    const switchTheme = (await within(themePanel).findAllByRole("button", { name: /^switch theme$/i }))
      .find((button) => !(button as HTMLButtonElement).disabled) as HTMLButtonElement;
    fireEvent.click(switchTheme);
    const themeRefresh = within(themePanel).getByRole("button", { name: /^refresh$/i }) as HTMLButtonElement;
    await waitFor(() => expect(themeRefresh).not.toBeDisabled());
    fireEvent.click(themeRefresh);
    const terminalPanel = screen.getByRole("heading", { name: "Terminal diagnostics" }).closest("section") as HTMLElement;
    const terminalRefresh = within(terminalPanel).getByRole("button", { name: /^refresh$/i }) as HTMLButtonElement;
    await waitFor(() => expect(terminalRefresh).not.toBeDisabled());
    fireEvent.click(terminalRefresh);
    const performancePanel = screen.getByRole("heading", { name: "Performance" }).closest("section") as HTMLElement;
    const performanceRefresh = within(performancePanel).getByRole("button", { name: /refresh/i }) as HTMLButtonElement;
    performanceRefresh.disabled = false;
    fireEvent.click(performanceRefresh);
    const recoveryPanel = screen.getByRole("heading", { name: "Connection recovery" }).closest("section") as HTMLElement;
    const recoveryRefresh = within(recoveryPanel).getByRole("button", { name: /refresh/i }) as HTMLButtonElement;
    await waitFor(() => expect(recoveryRefresh).not.toBeDisabled());
    fireEvent.click(recoveryRefresh);
  });

  it("covers App Error objects, command history shortcuts, and fallback permission sources", async () => {
    let headlessMode: "success" | "failure" | "error" = "success";
    vi.mocked(fetch).mockImplementation((input, init) => {
      const path = String(input);
      if (path === "/api/config-overview") {
        return Promise.resolve(jsonResponse(configSnapshot({
          effectiveSettings: configSnapshot().effectiveSettings.filter((setting) => setting.id !== "tools.allow")
        })));
      }
      if (path === "/api/grok-sessions/replay") {
        return Promise.reject(new Error("Replay exploded."));
      }
      if (path === "/api/memory/preview") {
        return Promise.reject(new Error("Preview exploded."));
      }
      if (path === "/api/local-state/history" && init?.method === "DELETE") {
        return Promise.reject(new Error("Clear exploded."));
      }
      if (path === "/api/headless/run") {
        if (headlessMode === "error") {
          return Promise.reject(new Error("Headless exploded."));
        }
        return Promise.resolve(jsonResponse(headlessRunSnapshot(headlessMode === "success")));
      }
      return defaultFetch(input, init);
    });

    render(<App />);
    emitState(connectedState());

    expect(await screen.findByText("Source: AGENTS.md")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const palette = await screen.findByRole("dialog", { name: /command palette/i });
    fireEvent.click(within(palette).getByRole("button", { name: /New session/i }));
    expect(client.send).toHaveBeenCalledWith({ type: "resetSession" });

    const grokSessions = await screen.findByLabelText("Grok session summaries");
    fireEvent.click(within(grokSessions).getByRole("button", { name: /Replay Grok session grok-session-1/i }));
    expect((await screen.findAllByText("Replay exploded.")).length).toBeGreaterThan(0);

    const memoryPanel = screen.getByRole("heading", { name: "Memory" }).closest("section") as HTMLElement;
    const globalMemory = await within(memoryPanel).findByText("Global MEMORY.md");
    fireEvent.click(within(globalMemory.closest("li") as HTMLElement).getByRole("button", { name: /open redacted/i }));
    expect((await within(memoryPanel).findAllByText("Preview exploded.")).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /^clear history$/i }));
    fireEvent.click(await screen.findByRole("button", { name: /^confirm clear history$/i }));
    expect((await screen.findAllByText("Clear exploded.")).length).toBeGreaterThan(0);

    const runHeadless = async (expected: RegExp) => {
      const headlessPanel = screen.getByRole("heading", { name: "Headless Lab" }).closest("section") as HTMLElement;
      const runButton = within(headlessPanel).getByRole("button", { name: /^run command$/i }) as HTMLButtonElement;
      await waitFor(() => expect(runButton).not.toBeDisabled());
      fireEvent.change(within(headlessPanel).getByLabelText(/run mode/i), { target: { value: "run-safe" } });
      fireEvent.click(runButton);
      expect(await within(headlessPanel).findByText(expected)).toBeInTheDocument();
    };

    await runHeadless(/Headless ok\./);
    headlessMode = "failure";
    await runHeadless(/Headless failed\./);
    headlessMode = "error";
    await runHeadless(/Headless exploded\./);
  });

  it("covers App clear-history and empty replay import guards", async () => {
    vi.mocked(fetch).mockImplementation((input, init) => {
      const path = String(input);
      if (path === "/api/local-state/history" && init?.method === "DELETE") {
        return Promise.resolve(jsonResponse({
          schemaVersion: 1,
          ok: true,
          state: localStateSnapshot({ recentSessions: [] }).state,
          warnings: []
        }));
      }
      if (path === "/api/grok-sessions/replay") {
        return Promise.resolve(jsonResponse({
          ...grokReplaySnapshot(),
          events: []
        }));
      }
      if (path === "/api/headless/run") {
        return Promise.resolve(jsonResponse(headlessRunSnapshot(true)));
      }
      return defaultFetch(input, init);
    });

    render(<App />);
    emitState(connectedState());

    await screen.findByText(/Enabled with retention 50 sessions/);
    const clearHistory = screen.getByRole("button", { name: /^clear history$/i });
    fireEvent.click(clearHistory);
    const confirmClearHistory = await screen.findByRole("button", { name: /^confirm clear history$/i });
    fireEvent.click(confirmClearHistory);
    expect(await screen.findByText("No persisted sessions yet.")).toBeInTheDocument();
    const refreshedWorkspacesPanel = screen.getByRole("heading", { name: "Workspaces" }).closest("section") as HTMLElement;
    fireEvent.click(within(refreshedWorkspacesPanel).getByRole("button", { name: /^refresh grok sessions$/i }));
    fireEvent.click(within(refreshedWorkspacesPanel).getByRole("button", { name: /^refresh$/i }));

    const grokSessions = await screen.findByLabelText("Grok session summaries");
    fireEvent.click(within(grokSessions).getByRole("button", { name: /Replay Grok session grok-session-1/i }));
    expect(await screen.findByText(/0 events/)).toBeInTheDocument();

    const headlessPanel = screen.getByRole("heading", { name: "Headless Lab" }).closest("section") as HTMLElement;
    fireEvent.change(within(headlessPanel).getByLabelText(/run mode/i), { target: { value: "run-safe" } });
    fireEvent.click(within(headlessPanel).getByRole("button", { name: /^run command$/i }));
    expect(await within(headlessPanel).findByText(/Headless ok\./)).toBeInTheDocument();
  });

  it("covers App rewind and background task fail-closed handlers", async () => {
    vi.mocked(fetch).mockImplementation((input, init) => {
      if (String(input) === "/api/grok-sessions/replay") {
        return Promise.resolve(jsonResponse(grokReplayWithRewind()));
      }
      return defaultFetch(input, init);
    });

    render(<App />);
    emitState(connectedState());

    const grokSessions = await screen.findByLabelText("Grok session summaries");
    fireEvent.click(within(grokSessions).getByRole("button", { name: /Replay Grok session grok-session-1/i }));
    const rewindList = await screen.findByLabelText("Replay rewind points");
    fireEvent.click(within(rewindList).getByRole("button", { name: /^rewind$/i }));
    fireEvent.click(within(rewindList).getByRole("button", { name: /^confirm rewind$/i }));
    expect(await screen.findAllByText(/Session rewind is unsupported for grok-session-1 at replay line 42/i)).not.toHaveLength(0);

    emitEvent({
      id: "task-started",
      type: "tool_call",
      timestamp: "2026-05-18T00:00:00.000Z",
      name: "x.ai/background/start",
      status: "running",
      risk: "execute",
      category: "background",
      taskId: "task-1"
    });
    const taskPanel = screen.getByRole("heading", { name: "Tasks" }).closest("section") as HTMLElement;
    fireEvent.click(within(taskPanel).getByRole("button", { name: /^kill task$/i }));
    fireEvent.click(within(taskPanel).getByRole("button", { name: /^confirm kill task$/i }));
    expect(await screen.findAllByText(/Task kill task is unsupported for task-1/i)).not.toHaveLength(0);

    emitEvent({
      id: "task-without-acp-id",
      type: "tool_call",
      timestamp: "2026-05-18T00:00:01.000Z",
      name: "x.ai/background/orphan",
      status: "running",
      risk: "execute",
      category: "background"
    });
    const orphanTask = await within(taskPanel).findByText("x.ai/background/orphan");
    const orphanTaskRow = orphanTask.closest("li") as HTMLElement;
    fireEvent.click(within(orphanTaskRow).getByRole("button", { name: /^kill task$/i }));
    fireEvent.click(within(orphanTaskRow).getByRole("button", { name: /^confirm kill task$/i }));
    expect(await screen.findAllByText(/Task kill task is unsupported for task-without-acp-id/i)).not.toHaveLength(0);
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
      createdAt: "2026-05-18T00:00:00.000Z"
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

function defaultFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const path = String(input);
  if (path === "/api/doctor") {
    return Promise.resolve(jsonResponse(doctorReport("Sandbox diagnostics ran; events file is present.")));
  }
  if (path === "/api/local-state/history" && init?.method === "DELETE") {
    return Promise.resolve(jsonResponse({
      schemaVersion: 1,
      ok: true,
      state: localStateSnapshot({ recentSessions: [] }).state,
      warnings: []
    }));
  }
  if (path === "/api/local-state" && init?.method === "DELETE") {
    return Promise.resolve(jsonResponse({ schemaVersion: 1, ok: true }));
  }
  if (path === "/api/local-state") {
    return Promise.resolve(jsonResponse(localStateSnapshot()));
  }
  if (path === "/api/grok-sessions") {
    return Promise.resolve(jsonResponse(grokSessionsSnapshot()));
  }
  if (path === "/api/grok-sessions/replay") {
    return Promise.resolve(jsonResponse(grokReplaySnapshot()));
  }
  if (path === "/api/diagnostics") {
    return Promise.resolve(jsonResponse(diagnosticsSnapshot()));
  }
  if (path === "/api/mcp") {
    return Promise.resolve(jsonResponse({ schemaVersion: 1, servers: [] }));
  }
  if (path === "/api/config-overview") {
    return Promise.resolve(jsonResponse(configSnapshot()));
  }
  if (path === "/api/memory") {
    return Promise.resolve(jsonResponse(memorySnapshot()));
  }
  if (path === "/api/memory/preview") {
    return Promise.resolve(jsonResponse(memoryPreview()));
  }
  if (path === "/api/hooks-plugins") {
    return Promise.resolve(jsonResponse(hookPluginSnapshot()));
  }
  if (path === "/api/skills-agents") {
    return Promise.resolve(jsonResponse(skillsAgentsSnapshot()));
  }
  return Promise.resolve(new Response("not found", { status: 404 }));
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

function memoryLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    }
  };
}

function doctorReport(sandboxMessage: string): DoctorReport {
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
      },
      {
        id: "platform",
        ok: true,
        severity: "warning",
        message: "Platform linux is supported."
      },
      {
        id: "sandbox-availability",
        ok: sandboxMessage.includes("present"),
        severity: "warning",
        message: sandboxMessage
      }
    ]
  };
}

function localStateSnapshot({
  recentSessions = [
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
  ]
}: {
  recentSessions?: Array<{
    sessionId: string;
    workspace: string;
    updatedAt: string;
    model?: string;
  }>;
} = {}): LocalStateApiSnapshot {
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
      sessionIndex: {
        updatedAt: "2026-05-18T00:00:00.000Z",
        totalSessions: recentSessions.length,
        workspaces: recentSessions.length === 0
          ? []
          : [{
              workspace: "/repo",
              sessionCount: recentSessions.length,
              latestUpdatedAt: "2026-05-18T00:00:01.000Z",
              sessionIds: recentSessions.map((session) => session.sessionId)
            }]
      },
      privacy: {
        scope: "workspace",
        stateDirectory: ".agentscope",
        rawPayloads: "disabled",
        clearHistory: "recent-sessions-and-replay-events"
      },
      recentSessions,
      replayEvents: []
    },
    warnings: []
  };
}

function grokSessionsSnapshot() {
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
        parentSessionId: null,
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

function grokReplaySnapshot() {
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
    plan: { source: "none", entries: [] },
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

function grokReplayWithRewind() {
  return {
    ...grokReplaySnapshot(),
    rewindPoints: [
      {
        id: "rewind-1",
        line: 42,
        promptIndex: 1,
        createdAt: "2026-05-18T00:00:00.000Z",
        fileSnapshotCount: 2,
        afterSnapshotCount: 1,
        status: "available",
        warnings: []
      }
    ]
  };
}

function diagnosticsSnapshot() {
  return {
    schemaVersion: 1,
    process: {
      pid: null,
      running: false,
      ready: false,
      pendingRequests: 0,
      stderrTail: [],
      lastExit: null
    },
    websocket: {
      clients: 0,
      droppedSends: 0,
      totalConnections: 0
    },
    http: {
      localOnly: true,
      allowedOrigins: ["localhost"]
    },
    localState: {
      enabled: true,
      lastWriteAt: null,
      lastError: null
    }
  };
}

function configSnapshot(overrides: Partial<ConfigOverviewSnapshot> = {}): ConfigOverviewSnapshot {
  return {
    schemaVersion: 1,
    sources: [],
    effectiveSettings: [
      {
        id: "tools.sandbox",
        label: "Sandbox",
        category: "tools",
        value: "off",
        source: "default",
        precedence: 0,
        redacted: true,
        details: []
      },
      {
        id: "ui.theme",
        label: "Theme",
        category: "ui",
        value: "groknight",
        source: "default",
        precedence: 0,
        redacted: true,
        details: []
      },
      {
        id: "tools.allow",
        label: "Allowed tools",
        category: "tools",
        value: "Read(*)",
        source: "AGENTS.md",
        precedence: 10,
        redacted: true,
        details: ["Read(*)"]
      },
      {
        id: "tools.deny",
        label: "Denied tools",
        category: "tools",
        value: "Bash(rm)",
        source: "AGENTS.md",
        precedence: 10,
        redacted: true,
        details: ["Bash(rm)"]
      }
    ],
    auth: {
      methods: [],
      freshness: {
        authFilePath: "~/.grok/auth.json",
        exists: false,
        modifiedAt: null,
        ageDays: null,
        reauthNeeded: false,
        tokenContentsRead: false,
        sourcePrecedence: []
      },
      providerMetadata: {},
      failureStates: []
    },
    models: [],
    projectRules: [],
    projectFeatures: [
      {
        id: "sandbox",
        label: "Sandbox",
        path: "/repo/.grok/sandbox.toml",
        exists: false,
        source: "project",
        redacted: true,
        details: []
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
        redacted: true
      },
      {
        id: "grokday",
        label: "GrokDay",
        builtIn: true,
        active: false,
        source: "built-in",
        compact: false,
        density: "normal",
        syntaxStyle: "grok-day.tmTheme",
        redacted: true
      }
    ],
    notifications: [],
    terminal: [],
    browser: {
      density: "normal",
      theme: "groknight",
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
    warnings: [],
    ...overrides
  };
}

function memorySnapshot(): MemoryApiSnapshot {
  return {
    schemaVersion: 1,
    enabled: true,
    status: "enabled",
    root: "~/.grok/memory",
    enabledReasons: [],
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
      configSources: []
    },
    states: {
      disabledByPolicy: false,
      disabledByPolicyReasons: [],
      retention: "configured",
      retentionDays: 14,
      staleIndex: "current"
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
      }
    ]
  };
}

function memoryPreview(): MemoryPreviewApiResponse {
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

function headlessRunSnapshot(ok: boolean) {
  const preview = buildHeadlessCommand(defaultHeadlessOptions());
  return {
    schemaVersion: 1,
    ok: true,
    preview,
    exitCode: ok ? 0 : 1,
    stdoutBytes: ok ? 12 : 0,
    stderrBytes: ok ? 0 : 12,
    timedOut: false,
    summary: {
      ok,
      message: ok ? "Headless ok." : "Headless failed.",
      output: { text: ok ? "ok" : "failed" }
    }
  };
}

function hookPluginSnapshot(): HookPluginApiSnapshot {
  return {
    schemaVersion: 1,
    plugins: [],
    hooks: [],
    marketplaceSources: [],
    marketplaceStates: [],
    settings: {
      pluginsUiEnabled: true,
      disabledPlugins: [],
      extraPluginPaths: [],
      cliPluginDirs: [],
      configSources: []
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

function skillsAgentsSnapshot() {
  return {
    schemaVersion: 1,
    skills: [],
    agents: [],
    personas: [],
    settings: {
      skills: {
        configSources: [],
        extraSkillPaths: [],
        ignoredSkillPaths: []
      },
      subagents: {
        enabled: false,
        env: "unset",
        configEnabled: false,
        defaultModel: null,
        depthLimit: null,
        toggles: {},
        modelOverrides: {},
        configSources: []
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
