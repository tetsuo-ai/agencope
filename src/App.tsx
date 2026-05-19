import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { AppShell } from "./components/AppShell";
import { BackgroundTasksPanel } from "./components/BackgroundTasksPanel";
import type { BackgroundTaskUnsupportedAction } from "./components/BackgroundTasksPanel";
import { CommandPalette } from "./components/CommandPalette";
import { ConnectionRecoveryPanel } from "./components/ConnectionRecoveryPanel";
import {
  ConfigPanel,
  type ConfigOverviewUnsupportedAction
} from "./components/ConfigPanel";
import { DadPanel } from "./components/DadPanel";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { EventLog } from "./components/EventLog";
import { ExtensionPanelHost } from "./components/ExtensionPanelHost";
import {
  HookPluginInspector,
  type HookPluginUnsupportedAction
} from "./components/HookPluginInspector";
import {
  HeadlessLab,
  type HeadlessLabUnsupportedAction
} from "./components/HeadlessLab";
import { InspectorRail } from "./components/InspectorRail";
import { LeftRailNav } from "./components/LeftRailNav";
import { McpExplorer, type McpUnsupportedAction } from "./components/McpExplorer";
import { MemoryBrowser, type MemoryUnsupportedAction } from "./components/MemoryBrowser";
import { PerformanceDiagnosticsPanel } from "./components/PerformanceDiagnosticsPanel";
import { PermissionCockpit } from "./components/PermissionCockpit";
import type { PermissionRuleSummary } from "./components/PermissionPanel";
import { PlanPanel } from "./components/PlanPanel";
import { PromptDock } from "./components/PromptDock";
import { PromptComposer } from "./components/PromptComposer";
import { RunTimeline, timelineEntriesFromEvents } from "./components/RunTimeline";
import { RulesInspector } from "./components/RulesInspector";
import { SandboxPanel } from "./components/SandboxPanel";
import { SafetyBanner } from "./components/SafetyBanner";
import { SessionControls } from "./components/SessionControls";
import { SessionHeader } from "./components/SessionHeader";
import { SessionsPanel } from "./components/SessionsPanel";
import type { SessionUnsupportedAction } from "./components/SessionBrowser";
import { SetupDoctor } from "./components/SetupDoctor";
import { StatusBar } from "./components/StatusBar";
import {
  SubagentsPanel,
  type SkillsAgentsUnsupportedAction,
  type SubagentTaskNode
} from "./components/SubagentsPanel";
import { TerminalDiagnosticsPanel } from "./components/TerminalDiagnosticsPanel";
import { ThemeSettings } from "./components/ThemeSettings";
import { ThoughtPanel } from "./components/ThoughtPanel";
import { ToolCallTimeline } from "./components/ToolCallTimeline";
import type { TimelineEntry } from "./components/TimelineItem";
import type { BackgroundTaskSummary } from "./lib/backgroundTasks";
import { connectAgentScope, httpApiUrl, type AgentScopeConnection } from "./lib/client";
import {
  AGENTSCOPE_BROWSER_STORAGE_KEY,
  AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS,
  addCommandHistory,
  addPromptHistory,
  addRecentSession,
  addRecentWorkspace,
  defaultBrowserStorageState,
  deleteBrowserStorage,
  loadBrowserStorage,
  saveBrowserStorage,
  type BrowserSelectedPanel,
  type BrowserStorageState
} from "./lib/browserStorage";
import {
  initialDashboardState,
  reduceEvent,
  type DashboardState
} from "./lib/dashboardState";
import {
  createCoreCommandPaletteItems,
  createPanelCommandPaletteItems,
  createSkillCommandPaletteItems
} from "./lib/commandRegistry";
import type { CommandPaletteItem, PanelCommandTarget } from "./lib/commandRegistry";
import { dadUnavailable } from "./lib/featureFixtures";
import { fetchConfigOverviewSnapshot } from "./lib/configOverview";
import { fetchHookPluginSnapshot } from "./lib/hooksPlugins";
import { dispatchRegisteredEventHandlers, getPromptTemplates } from "./lib/extensions";
import {
  makeEventId,
  type AgentScopeEvent,
  type AgentScopeState,
  type MemoryRuntimeEvent,
  type ToolRisk
} from "./lib/events";
import type { ConfigOverviewSnapshot, ModelMetadata, ThemeMetadata } from "../server/configOverview";
import { runSafeHeadlessCommand, type HeadlessCommandOptions, type HeadlessCommandPreview, type HeadlessRunApiResponse } from "./lib/headlessLab";
import type { HookMetadata, HookPluginApiSnapshot, PluginMetadata } from "../server/hooksPlugins";
import {
  createPerformanceSnapshot,
  type PerformanceSnapshot
} from "./lib/performance";
import {
  fetchGrokSessionReplaySnapshot,
  fetchGrokSessionsSnapshot,
  type GrokSessionReplaySnapshot,
  type GrokSessionRewindPoint,
  type GrokSessionSummary,
  type GrokSessionsApiSnapshot
} from "./lib/grokSessions";
import {
  clearLocalStateHistory,
  deleteLocalStateSnapshot,
  fetchLocalStateSnapshot,
  type LocalStateApiSnapshot,
  type LocalStateSessionRecord
} from "./lib/localState";
import { fetchMcpSnapshot, type McpApiSnapshot } from "./lib/mcp";
import { fetchMemoryPreview, fetchMemorySnapshot } from "./lib/memory";
import {
  fetchDiagnosticsSnapshot,
  type AgentScopeDiagnosticsSnapshot
} from "./lib/observability";
import type { MemoryApiSnapshot, MemoryMetadataItem, MemoryPreviewApiResponse } from "../server/memory";
import { createSlashCommandDefinitions, parsePromptInput } from "./lib/slashCommands";
import {
  safetyAuditRisk,
  type SafetyAuditAction,
  type SafetyAuditStatus
} from "./lib/security";
import {
  fetchSkillPreview,
  fetchSkillsAgentsSnapshot
} from "./lib/skillsAgents";
import type {
  AgentRoleMetadata,
  PersonaMetadata,
  SkillMetadata,
  SkillPreviewApiResponse,
  SkillsAgentsApiSnapshot
} from "../server/skillsAgents";
import type { DoctorReport } from "./lib/setupDoctor";
import { normalizeTimelineQuery, type TimelineFilterKey, type TimelineFilterState } from "./lib/timeline";

type DashboardAction =
  | { type: "state"; state: AgentScopeState }
  | { type: "event"; event: AgentScopeEvent }
  | { type: "clearRun" };

export function copySessionToClipboard(
  sessionId: string | null,
  clipboard: Pick<Clipboard, "writeText"> | undefined = navigator.clipboard
): boolean {
  if (!sessionId) {
    return false;
  }
  void clipboard?.writeText(sessionId);
  return true;
}

function reducer(state: DashboardState, action: DashboardAction): DashboardState {
  if (action.type === "state") {
    return { ...state, server: action.state };
  }
  if (action.type === "clearRun") {
    return {
      ...initialDashboardState,
      server: state.server
    };
  }

  dispatchRegisteredEventHandlers(action.event);
  return reduceEvent(state, action.event);
}

function grokCompactModeEnabled(snapshot: ConfigOverviewSnapshot | null): boolean {
  if (!snapshot) {
    return false;
  }

  const effectiveCompact = snapshot.effectiveSettings.some(
    (setting) => setting.id === "ui.compact" && setting.value === true
  );
  const activeThemeCompact = snapshot.themes.some(
    (theme) => theme.active && theme.compact === true
  );
  const browserDensity = snapshot.browser.density.toLowerCase();
  return effectiveCompact || activeThemeCompact || browserDensity === "compact";
}

function grokLightThemeEnabled(snapshot: ConfigOverviewSnapshot | null): boolean {
  if (!snapshot) {
    return false;
  }

  const themeSetting = snapshot.effectiveSettings.find(
    (setting) => setting.id === "ui.theme" && typeof setting.value === "string"
  )?.value;
  const activeTheme = snapshot.themes.find((theme) => theme.active);
  return [
    snapshot.browser.theme,
    themeSetting,
    activeTheme?.id,
    activeTheme?.label
  ].some((theme) => isGrokLightTheme(theme));
}

function isGrokLightTheme(theme: unknown): boolean {
  if (typeof theme !== "string") {
    return false;
  }

  const normalized = theme.toLowerCase().replace(/[\s_-]/g, "");
  return normalized === "grokday" || normalized === "day" || normalized === "light";
}

function permissionRulesFromConfig(snapshot: ConfigOverviewSnapshot | null): PermissionRuleSummary {
  const allow = snapshot?.effectiveSettings.find((setting) => setting.id === "tools.allow");
  const deny = snapshot?.effectiveSettings.find((setting) => setting.id === "tools.deny");
  return {
    allow: allow?.details ?? [],
    deny: deny?.details ?? [],
    source: allow?.source || deny?.source || "CLI flags"
  };
}

function isMemoryRuntimeEvent(event: AgentScopeEvent): event is MemoryRuntimeEvent {
  return event.type === "memory_runtime";
}

export function App() {
  const [state, dispatch] = useReducer(reducer, initialDashboardState);
  const [copied, setCopied] = useState(false);
  const [browserStorageLoad] = useState(() => loadBrowserStorage());
  const [browserStorageState, setBrowserStorageState] = useState(browserStorageLoad.state);
  const [storageWarning, setStorageWarning] = useState(browserStorageLoad.warnings[0] ?? "");
  const [doctorReport, setDoctorReport] = useState<DoctorReport | null>(null);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorError, setDoctorError] = useState("");
  const [localStateSnapshot, setLocalStateSnapshot] = useState<LocalStateApiSnapshot | null>(null);
  const [localStateLoading, setLocalStateLoading] = useState(false);
  const [localStateError, setLocalStateError] = useState("");
  const [grokSessionsSnapshot, setGrokSessionsSnapshot] = useState<GrokSessionsApiSnapshot | null>(null);
  const [grokSessionReplaySnapshot, setGrokSessionReplaySnapshot] = useState<GrokSessionReplaySnapshot | null>(null);
  const [grokSessionsLoading, setGrokSessionsLoading] = useState(false);
  const [grokSessionReplayLoadingKey, setGrokSessionReplayLoadingKey] = useState<string | null>(null);
  const [grokSessionsError, setGrokSessionsError] = useState("");
  const [grokSessionReplayError, setGrokSessionReplayError] = useState("");
  const [diagnosticsSnapshot, setDiagnosticsSnapshot] = useState<AgentScopeDiagnosticsSnapshot | null>(null);
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);
  const [diagnosticsError, setDiagnosticsError] = useState("");
  const [mcpSnapshot, setMcpSnapshot] = useState<McpApiSnapshot | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);
  const [mcpError, setMcpError] = useState("");
  const [configOverviewSnapshot, setConfigOverviewSnapshot] = useState<ConfigOverviewSnapshot | null>(null);
  const [configOverviewLoading, setConfigOverviewLoading] = useState(false);
  const [configOverviewError, setConfigOverviewError] = useState("");
  const [memorySnapshot, setMemorySnapshot] = useState<MemoryApiSnapshot | null>(null);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [memoryPreviews, setMemoryPreviews] = useState<Record<string, MemoryPreviewApiResponse>>({});
  const [memoryPreviewErrors, setMemoryPreviewErrors] = useState<Record<string, string>>({});
  const [memoryPreviewLoadingId, setMemoryPreviewLoadingId] = useState<string | null>(null);
  const [headlessRunLoading, setHeadlessRunLoading] = useState(false);
  const [headlessRunError, setHeadlessRunError] = useState("");
  const [headlessRunResult, setHeadlessRunResult] = useState<HeadlessRunApiResponse | null>(null);
  const [hookPluginSnapshot, setHookPluginSnapshot] = useState<HookPluginApiSnapshot | null>(null);
  const [hookPluginLoading, setHookPluginLoading] = useState(false);
  const [hookPluginError, setHookPluginError] = useState("");
  const [skillsAgentsSnapshot, setSkillsAgentsSnapshot] = useState<SkillsAgentsApiSnapshot | null>(null);
  const [skillsAgentsLoading, setSkillsAgentsLoading] = useState(false);
  const [skillsAgentsError, setSkillsAgentsError] = useState("");
  const [skillPreviews, setSkillPreviews] = useState<Record<string, SkillPreviewApiResponse>>({});
  const [skillPreviewErrors, setSkillPreviewErrors] = useState<Record<string, string>>({});
  const [skillPreviewLoadingId, setSkillPreviewLoadingId] = useState<string | null>(null);
  const [lastPromptText, setLastPromptText] = useState("");
  const [selectedTimelineId, setSelectedTimelineId] = useState(
    browserStorageLoad.state.ui.timeline.selectedEventId
  );
  const [timelineQuery, setTimelineQuery] = useState(browserStorageLoad.state.ui.timeline.query);
  const [timelineFilters, setTimelineFilters] = useState(
    browserStorageLoad.state.ui.timeline.filters
  );
  const [followStream, setFollowStream] = useState(
    browserStorageLoad.state.ui.timeline.followStream
  );
  const [scrollAnchorId, setScrollAnchorId] = useState(
    browserStorageLoad.state.ui.timeline.scrollAnchorId
  );
  const browserStorageRef = useRef<BrowserStorageState>(browserStorageState);
  const connectionRef = useRef<AgentScopeConnection | null>(null);
  const diagnosticsRequestIdRef = useRef(0);
  const restoredSessionIdsRef = useRef<Set<string>>(new Set());
  const templates = useMemo(() => getPromptTemplates(), []);
  const slashCommands = useMemo(
    () => createSlashCommandDefinitions(skillsAgentsSnapshot?.skills ?? []),
    [skillsAgentsSnapshot]
  );
  const timelineEntries = useMemo(
    () => timelineEntriesFromEvents(state.events),
    [state.events]
  );
  const memoryRuntimeEvents = useMemo(
    () => state.events.filter(isMemoryRuntimeEvent),
    [state.events]
  );
  const selectedTimelineEntry =
    timelineEntries.find((entry) => entry.id === selectedTimelineId) ??
    timelineEntries.at(-1) ??
    null;
  const performanceSnapshot: PerformanceSnapshot = useMemo(
    () => createPerformanceSnapshot({
      events: state.events,
      localState: localStateSnapshot,
      browserStorage: browserStorageState,
      diagnostics: diagnosticsSnapshot,
      storageWarning
    }),
    [state.events, localStateSnapshot, browserStorageState, diagnosticsSnapshot, storageWarning]
  );

  const commitBrowserStorage = (next: BrowserStorageState) => {
    const result = saveBrowserStorage(next);
    browserStorageRef.current = result.state;
    setBrowserStorageState(result.state);
    setStorageWarning(result.warnings[0] ?? "");
  };

  const applyLoadedBrowserStorage = (
    result: ReturnType<typeof loadBrowserStorage>,
    fallbackWarning = ""
  ) => {
    browserStorageRef.current = result.state;
    setBrowserStorageState(result.state);
    setStorageWarning(result.warnings[0] ?? fallbackWarning);
    setSelectedTimelineId(result.state.ui.timeline.selectedEventId);
    setTimelineQuery(result.state.ui.timeline.query);
    setTimelineFilters(result.state.ui.timeline.filters);
    setFollowStream(result.state.ui.timeline.followStream);
    setScrollAnchorId(result.state.ui.timeline.scrollAnchorId);
  };

  useEffect(() => {
    let disposed = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      connectionRef.current = connectAgentScope({
        onState: (serverState) => dispatch({ type: "state", state: serverState }),
        onEvent: (event) => dispatch({ type: "event", event }),
        onClose: () => {
          if (disposed) {
            return;
          }
          dispatch({
            type: "event",
            event: {
              id: `ws-closed-${Date.now()}`,
              type: "error",
              timestamp: new Date().toISOString(),
              message: "WebSocket connection closed.",
              code: "WS_CLOSED",
              recoverable: true
            }
          });
          reconnectTimer = window.setTimeout(connect, 500);
        },
        onError: (message) => {
          if (disposed) {
            return;
          }
          dispatch({
            type: "event",
            event: {
              id: `ws-error-${Date.now()}`,
              type: "error",
              timestamp: new Date().toISOString(),
              message,
              code: "WS_ERROR",
              recoverable: true
            }
          });
        }
      });
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
      }
      connectionRef.current?.close();
    };
  }, []);

  const loadDoctor = async () => {
    setDoctorLoading(true);
    setDoctorError("");
    try {
      const response = await fetch(httpApiUrl("/api/doctor"));
      if (!response.ok) {
        throw new Error(`Setup doctor failed with HTTP ${response.status}.`);
      }
      setDoctorReport(await response.json() as DoctorReport);
    } catch (error) {
      setDoctorError(error instanceof Error ? error.message : "Setup doctor failed.");
    } finally {
      setDoctorLoading(false);
    }
  };

  const loadLocalState = async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      setLocalStateSnapshot(await fetchLocalStateSnapshot());
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state could not be loaded.");
    } finally {
      setLocalStateLoading(false);
    }
  };

  const loadGrokSessions = async () => {
    setGrokSessionsLoading(true);
    setGrokSessionsError("");
    try {
      setGrokSessionsSnapshot(await fetchGrokSessionsSnapshot());
    } catch (error) {
      setGrokSessionsError(error instanceof Error ? error.message : "Grok sessions could not be loaded.");
    } finally {
      setGrokSessionsLoading(false);
    }
  };

  const loadGrokSessionReplay = async (session: GrokSessionSummary) => {
    setGrokSessionReplayLoadingKey(session.sessionKey);
    setGrokSessionReplayError("");
    try {
      const replay = await fetchGrokSessionReplaySnapshot(session.sessionKey);
      setGrokSessionReplaySnapshot(replay);
      importReplayEvents(replay.events);
      emitSafetyAudit(
        "session_action",
        replay.sessionId,
        "validated",
        `Imported ${replay.events.length} replay events from Grok session ${replay.sessionId}.`,
        "read"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Grok session replay could not be loaded.";
      setGrokSessionReplayError(message);
      emitSafetyAudit("session_action", session.sessionId, "failed", message, "read");
    } finally {
      setGrokSessionReplayLoadingKey(null);
    }
  };

  const loadDiagnostics = async () => {
    const requestId = diagnosticsRequestIdRef.current + 1;
    diagnosticsRequestIdRef.current = requestId;
    setDiagnosticsLoading(true);
    setDiagnosticsError("");
    try {
      const snapshot = await fetchDiagnosticsSnapshot();
      if (diagnosticsRequestIdRef.current === requestId) {
        setDiagnosticsSnapshot(snapshot);
      }
    } catch (error) {
      if (diagnosticsRequestIdRef.current === requestId) {
        setDiagnosticsError(error instanceof Error ? error.message : "Diagnostics could not be loaded.");
      }
    } finally {
      if (diagnosticsRequestIdRef.current === requestId) {
        setDiagnosticsLoading(false);
      }
    }
  };

  const loadMcpServers = async () => {
    setMcpLoading(true);
    setMcpError("");
    try {
      setMcpSnapshot(await fetchMcpSnapshot());
    } catch (error) {
      setMcpError(error instanceof Error ? error.message : "MCP config could not be loaded.");
    } finally {
      setMcpLoading(false);
    }
  };

  const loadConfigOverview = async () => {
    setConfigOverviewLoading(true);
    setConfigOverviewError("");
    try {
      setConfigOverviewSnapshot(await fetchConfigOverviewSnapshot());
    } catch (error) {
      setConfigOverviewError(error instanceof Error ? error.message : "Config overview could not be loaded.");
    } finally {
      setConfigOverviewLoading(false);
    }
  };

  const loadMemory = async () => {
    setMemoryLoading(true);
    setMemoryError("");
    try {
      setMemorySnapshot(await fetchMemorySnapshot());
    } catch (error) {
      setMemoryError(error instanceof Error ? error.message : "Memory metadata could not be loaded.");
    } finally {
      setMemoryLoading(false);
    }
  };

  const loadHookPlugins = async () => {
    setHookPluginLoading(true);
    setHookPluginError("");
    try {
      setHookPluginSnapshot(await fetchHookPluginSnapshot());
    } catch (error) {
      setHookPluginError(error instanceof Error ? error.message : "Hook and plugin metadata could not be loaded.");
    } finally {
      setHookPluginLoading(false);
    }
  };

  const loadSkillsAgents = async () => {
    setSkillsAgentsLoading(true);
    setSkillsAgentsError("");
    try {
      setSkillsAgentsSnapshot(await fetchSkillsAgentsSnapshot());
    } catch (error) {
      setSkillsAgentsError(error instanceof Error ? error.message : "Skill and subagent metadata could not be loaded.");
    } finally {
      setSkillsAgentsLoading(false);
    }
  };

  const loadSkillPreview = async (skill: SkillMetadata) => {
    setSkillPreviewLoadingId(skill.id);
    setSkillPreviewErrors((current) => ({ ...current, [skill.id]: "" }));
    try {
      const preview = await fetchSkillPreview(skill.id);
      setSkillPreviews((current) => ({ ...current, [skill.id]: preview }));
    } catch (error) {
      setSkillPreviewErrors((current) => ({
        ...current,
        [skill.id]: error instanceof Error ? error.message : "Skill preview could not be loaded."
      }));
    } finally {
      setSkillPreviewLoadingId(null);
    }
  };

  const blockUnsupportedMcpAction = (
    serverName: string,
    action: McpUnsupportedAction,
    toolName?: string
  ) => {
    const target = toolName ? `${serverName}/${toolName}` : serverName;
    const summary = `MCP ${formatMcpAction(action)} is unsupported for ${target}. AgentScope keeps live MCP actions fail-closed until ACP exposes a safe control surface.`;
    dispatch({
      type: "event",
      event: {
        id: `mcp-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "MCP_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("mcp_action", target, "blocked", summary);
  };

  const blockUnsupportedConfigAction = (
    action: ConfigOverviewUnsupportedAction,
    target: ModelMetadata | ThemeMetadata
  ) => {
    const summary = `Config ${formatConfigAction(action)} is unsupported for ${target.label}. AgentScope keeps model and theme mutation fail-closed until Grok exposes a safe control surface.`;
    dispatch({
      type: "event",
      event: {
        id: `config-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "CONFIG_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("config_action", target.label, "blocked", summary);
  };

  const blockUnsupportedHeadlessAction = (
    action: HeadlessLabUnsupportedAction,
    preview: HeadlessCommandPreview
  ) => {
    const summary = `Headless ${formatHeadlessAction(action)} is unsupported for ${preview.executionMode}. AgentScope keeps browser-started headless commands fail-closed until a safe backend run contract exists.`;
    dispatch({
      type: "event",
      event: {
        id: `headless-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "HEADLESS_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("headless_command", preview.executionMode, "blocked", summary);
  };

  const blockUnsupportedMemoryAction = (
    item: MemoryMetadataItem,
    action: MemoryUnsupportedAction
  ) => {
    const operation: ToolRisk = action === "open" ? "read" : "write";
    const summary = `Memory ${action} is unsupported for ${item.title}. AgentScope requires explicit redacted open, edit, and delete workflows and keeps unsafe memory actions fail-closed until a safe trust workflow is implemented.`;
    dispatch({
      type: "event",
      event: {
        id: `memory-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "MEMORY_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("memory_action", item.title, "blocked", summary, operation);
  };

  const loadMemoryPreview = async (item: MemoryMetadataItem) => {
    setMemoryPreviewLoadingId(item.id);
    setMemoryPreviewErrors((current) => ({ ...current, [item.id]: "" }));
    emitSafetyAudit("memory_action", item.title, "requested", "Requested redacted memory preview.", "read");
    try {
      const preview = await fetchMemoryPreview(item.id);
      setMemoryPreviews((current) => ({ ...current, [item.id]: preview }));
      emitSafetyAudit("memory_action", item.title, "validated", "Loaded redacted memory preview.", "read");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Memory preview could not be loaded.";
      setMemoryPreviewErrors((current) => ({ ...current, [item.id]: message }));
      emitSafetyAudit("memory_action", item.title, "failed", "Memory preview failed.", "read");
    } finally {
      setMemoryPreviewLoadingId(null);
    }
  };

  const blockUnsupportedHookPluginAction = (
    action: HookPluginUnsupportedAction,
    target: PluginMetadata | HookMetadata | null
  ) => {
    const auditTarget = formatHookPluginTarget(target);
    const summary = `Hook/plugin ${formatHookPluginAction(action)} is unsupported for ${auditTarget}. AgentScope keeps hook and plugin mutations fail-closed until a safe trust workflow is implemented.`;
    dispatch({
      type: "event",
      event: {
        id: `hook-plugin-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "HOOK_PLUGIN_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("hook_plugin_action", auditTarget, "blocked", summary);
  };

  const blockUnsupportedSkillsAgentsAction = (
    action: SkillsAgentsUnsupportedAction,
    target: SkillMetadata | AgentRoleMetadata | PersonaMetadata | SubagentTaskNode | null
  ) => {
    const auditTarget = formatSkillsAgentsTarget(target);
    const summary = `Skill/subagent ${formatSkillsAgentsAction(action)} is unsupported for ${auditTarget}. AgentScope keeps skill invocation, subagent spawning, and worktree mutation fail-closed until Grok exposes a safe control surface.`;
    dispatch({
      type: "event",
      event: {
        id: `skills-agents-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "SKILLS_AGENTS_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("skill_subagent_action", auditTarget, "blocked", summary);
  };

  const blockUnsupportedSessionAction = (
    action: SessionUnsupportedAction,
    session: LocalStateSessionRecord
  ) => {
    const summary = `Session ${action} is unsupported for ${session.sessionId}. AgentScope keeps session ${action} fail-closed until Grok exposes a safe session extension method.`;
    dispatch({
      type: "event",
      event: {
        id: `session-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "SESSION_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("session_action", session.sessionId, "blocked", summary);
  };

  const blockUnsupportedGrokRewindPoint = (
    point: GrokSessionRewindPoint,
    replay: GrokSessionReplaySnapshot
  ) => {
    const summary = `Session rewind is unsupported for ${replay.sessionId} at replay line ${point.line}. AgentScope shows rewind points as destructive actions and keeps the mutation fail-closed until Grok exposes a safe rewind control surface.`;
    dispatch({
      type: "event",
      event: {
        id: `grok-rewind-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        sessionId: replay.sessionId,
        message: summary,
        code: "SESSION_REWIND_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("session_action", replay.sessionId, "blocked", summary, "write");
  };

  const blockUnsupportedTaskAction = (
    action: BackgroundTaskUnsupportedAction,
    task: BackgroundTaskSummary
  ) => {
    const summary = `Task ${action.replace("-", " ")} is unsupported for ${task.taskId ?? task.id}. AgentScope keeps browser task controls fail-closed until Grok exposes a safe task control surface.`;
    dispatch({
      type: "event",
      event: {
        id: `task-action-${Date.now()}`,
        type: "error",
        timestamp: new Date().toISOString(),
        message: summary,
        code: "TASK_ACTION_UNSUPPORTED",
        recoverable: true
      }
    });
    emitSafetyAudit("session_action", task.taskId ?? task.id, "blocked", summary, task.risk);
  };

  const emitSafetyAudit = (
    action: SafetyAuditAction,
    target: string,
    status: SafetyAuditStatus,
    summary: string,
    risk: ToolRisk = safetyAuditRisk(action)
  ) => {
    dispatch({
      type: "event",
      event: {
        id: makeEventId("safety-audit"),
        type: "safety_audit",
        timestamp: new Date().toISOString(),
        action,
        target,
        status,
        summary,
        risk,
        source: "client"
      }
    });
  };

  const loadSessionFromUi = (sessionId: string) => {
    connectionRef.current?.send({ type: "loadSession", sessionId });
    emitSafetyAudit("session_load", sessionId, "requested", `Requested ACP session load for ${sessionId}.`);
  };

  const clearLocalState = async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      await deleteLocalStateSnapshot();
      setLocalStateSnapshot(await fetchLocalStateSnapshot());
      emitSafetyAudit("local_state_delete", ".agentscope", "deleted", "Deleted workspace AgentScope local state.");
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state could not be deleted.");
      emitSafetyAudit("local_state_delete", ".agentscope", "failed", "Local state deletion failed.");
    } finally {
      setLocalStateLoading(false);
    }
  };

  const clearLocalStateHistoryFromUi = async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      const cleared = await clearLocalStateHistory();
      setLocalStateSnapshot((current) => current
        ? { ...current, state: cleared.state, warnings: cleared.warnings }
        : {
            schemaVersion: 1,
            enabled: true,
            state: cleared.state,
            warnings: cleared.warnings
          });
      emitSafetyAudit(
        "local_state_clear_history",
        ".agentscope/history",
        "deleted",
        "Cleared current workspace AgentScope recent sessions and replay events."
      );
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state history could not be cleared.");
      emitSafetyAudit(
        "local_state_clear_history",
        ".agentscope/history",
        "failed",
        "Local state history clear failed."
      );
    } finally {
      setLocalStateLoading(false);
    }
  };

  const resetBrowserState = () => {
    deleteBrowserStorage();
    const next = defaultBrowserStorageState();
    browserStorageRef.current = next;
    setBrowserStorageState(next);
    setStorageWarning("Browser AgentScope state was reset.");
    dispatch({ type: "clearRun" });
    setDoctorReport(null);
    setDoctorError("");
    diagnosticsRequestIdRef.current += 1;
    setDiagnosticsSnapshot(null);
    setDiagnosticsLoading(false);
    setDiagnosticsError("");
    setGrokSessionReplaySnapshot(null);
    setGrokSessionReplayError("");
    setHeadlessRunResult(null);
    setHeadlessRunError("");
    setMemoryPreviews({});
    setMemoryPreviewErrors({});
    setSkillPreviews({});
    setSkillPreviewErrors({});
    setSelectedTimelineId(next.ui.timeline.selectedEventId);
    setTimelineQuery(next.ui.timeline.query);
    setTimelineFilters(next.ui.timeline.filters);
    setFollowStream(next.ui.timeline.followStream);
    setScrollAnchorId(next.ui.timeline.scrollAnchorId);
    emitSafetyAudit("browser_state_reset", "browser storage", "deleted", "Reset AgentScope browser state.");
  };

  useEffect(() => {
    void loadDoctor();
    void loadLocalState();
    void loadGrokSessions();
    void loadDiagnostics();
    void loadMcpServers();
    void loadConfigOverview();
    void loadMemory();
    void loadHookPlugins();
    void loadSkillsAgents();
  }, []);

  useEffect(() => {
    const storageKeys = new Set([
      AGENTSCOPE_BROWSER_STORAGE_KEY,
      ...AGENTSCOPE_BROWSER_STORAGE_LEGACY_KEYS
    ]);
    const syncBrowserState = (event: StorageEvent) => {
      if (event.key && !storageKeys.has(event.key)) {
        return;
      }
      applyLoadedBrowserStorage(loadBrowserStorage(), "Browser AgentScope state changed in another tab.");
    };

    window.addEventListener("storage", syncBrowserState);
    return () => window.removeEventListener("storage", syncBrowserState);
  }, []);

  useEffect(() => {
    const refreshReliabilityState = () => {
      void loadDiagnostics();
      void loadLocalState();
    };
    const refreshOnVisible = () => {
      if (document.visibilityState === "visible") {
        refreshReliabilityState();
      }
    };

    window.addEventListener("online", refreshReliabilityState);
    window.addEventListener("focus", refreshReliabilityState);
    document.addEventListener("visibilitychange", refreshOnVisible);
    return () => {
      window.removeEventListener("online", refreshReliabilityState);
      window.removeEventListener("focus", refreshReliabilityState);
      document.removeEventListener("visibilitychange", refreshOnVisible);
    };
  }, []);

  useEffect(() => {
    const selectedPanel = browserStorageRef.current.ui.selectedPanel;
    if (selectedPanel !== "timeline") {
      window.requestAnimationFrame(() => focusPanelTarget(selectedPanel));
    }
  }, []);

  useEffect(() => {
    const sessionId = state.server.session.sessionId;
    if (sessionId) {
      commitBrowserStorage(addRecentSession(browserStorageRef.current, sessionId));
      void loadLocalState();
      void loadGrokSessions();
    }
  }, [state.server.session.sessionId]);

  useEffect(() => {
    const workspace = state.server.session.workspace;
    if (workspace && workspace !== "unknown") {
      commitBrowserStorage(addRecentWorkspace(
        browserStorageRef.current,
        workspace,
        state.server.session.sessionId
      ));
    }
  }, [state.server.session.sessionId, state.server.session.workspace]);

  useEffect(() => {
    if (
      state.server.connection !== "connected" ||
      state.server.session.sessionId ||
      state.server.promptStatus === "running"
    ) {
      return;
    }

    const lastSessionId = browserStorageRef.current.recentSessions[0];
    if (!lastSessionId || restoredSessionIdsRef.current.has(lastSessionId)) {
      return;
    }

    restoredSessionIdsRef.current.add(lastSessionId);
    connectionRef.current?.send({ type: "loadSession", sessionId: lastSessionId });
  }, [
    state.server.connection,
    state.server.promptStatus,
    state.server.session.sessionId
  ]);

  const copySession = () => {
    const copiedSession = copySessionToClipboard(state.server.session.sessionId);
    setCopied(copiedSession);
    window.setTimeout(() => setCopied(false), Number(copiedSession) * 1200);
  };

  const copySelectedEvent = (value: string) => {
    void navigator.clipboard?.writeText(value);
  };

  const copyHeadlessCommand = (value: string) => {
    void navigator.clipboard?.writeText(value);
    emitSafetyAudit("headless_command", "grok -p command", "copied", "Copied headless command preview.");
  };

  const runHeadlessCommand = async (options: HeadlessCommandOptions) => {
    setHeadlessRunLoading(true);
    setHeadlessRunError("");
    setHeadlessRunResult(null);
    emitSafetyAudit("headless_command", options.executionMode, "requested", "Requested structured read-safe headless run.", "read");
    try {
      const result = await runSafeHeadlessCommand(options);
      setHeadlessRunResult(result);
      emitSafetyAudit(
        "headless_command",
        options.executionMode,
        result.summary.ok ? "validated" : "failed",
        result.summary.message,
        "read"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Headless run failed.";
      setHeadlessRunError(message);
      emitSafetyAudit("headless_command", options.executionMode, "failed", message, "read");
    } finally {
      setHeadlessRunLoading(false);
    }
  };

  const copyEventExport = (_label: string, value: string) => {
    void navigator.clipboard?.writeText(value);
  };

  const openPanel = (target: PanelCommandTarget) => {
    rememberSelectedPanel(target);
    focusPanelTarget(target);
  };

  const rememberPromptHistory = (text: string, templateId: string = "custom") => {
    commitBrowserStorage(addPromptHistory(browserStorageRef.current, {
      templateId,
      text
    }));
  };

  const rememberCommandRun = (item: CommandPaletteItem) => {
    commitBrowserStorage(addCommandHistory(browserStorageRef.current, {
      id: item.id,
      label: item.label,
      ...(item.shortcut ? { shortcut: item.shortcut } : {}),
      ...(item.source ? { source: item.source } : {})
    }));
  };

  const submitPromptText = (text: string, metadata?: { templateId: string }) => {
    const parsed = parsePromptInput(text, slashCommands);
    switch (parsed.kind) {
      case "prompt":
        setLastPromptText(parsed.text);
        rememberPromptHistory(parsed.text, metadata?.templateId);
        connectionRef.current?.send({
          type: "prompt",
          text: parsed.text,
          parts: [{ type: "text", text: parsed.text }]
        });
        return;
      case "newSession":
        connectionRef.current?.send({ type: "resetSession" });
        return;
      case "loadSession":
        loadSessionFromUi(parsed.sessionId);
        return;
      case "refreshDoctor":
        void loadDoctor();
        return;
      case "copySession":
        copySession();
        return;
      case "cancelPrompt":
        connectionRef.current?.send({ type: "cancelPrompt" });
        return;
      case "openPanel":
        openPanel(parsed.panel);
        return;
      case "unsupported":
        dispatch({
          type: "event",
          event: {
            id: `slash-${Date.now()}`,
            type: "error",
            timestamp: new Date().toISOString(),
            message: parsed.reason,
            code: "SLASH_COMMAND_UNSUPPORTED",
            recoverable: true
          }
        });
    }
  };

  const retryLastPrompt = () => {
    if (lastPromptText) {
      connectionRef.current?.send({
        type: "prompt",
        text: lastPromptText,
        parts: [{ type: "text", text: lastPromptText }]
      });
    }
  };

  const selectTimelineEntry = (entry: TimelineEntry) => {
    setSelectedTimelineId(entry.id);
    updateTimelineState({
      selectedEventId: entry.id,
      scrollAnchorId: entry.id
    });
  };

  const updateTimelineState = (next: Partial<BrowserStorageState["ui"]["timeline"]>) => {
    commitBrowserStorage({
      ...browserStorageRef.current,
      ui: {
        ...browserStorageRef.current.ui,
        timeline: {
          ...browserStorageRef.current.ui.timeline,
          ...next
        }
      }
    });
  };

  const rememberSelectedPanel = (selectedPanel: BrowserSelectedPanel) => {
    commitBrowserStorage({
      ...browserStorageRef.current,
      ui: {
        ...browserStorageRef.current.ui,
        selectedPanel
      }
    });
  };

  const changeTimelineQuery = (query: string) => {
    const nextQuery = normalizeTimelineQuery(query);
    setTimelineQuery(nextQuery);
    updateTimelineState({ query: nextQuery });
  };

  const changeTimelineFilter = (filter: TimelineFilterKey, enabled: boolean) => {
    const nextFilters: TimelineFilterState = {
      ...timelineFilters,
      [filter]: enabled
    };
    setTimelineFilters(nextFilters);
    updateTimelineState({ filters: nextFilters });
  };

  const changeFollowStream = (enabled: boolean) => {
    setFollowStream(enabled);
    updateTimelineState({ followStream: enabled });
  };

  const changeScrollAnchor = (entryId: string | null) => {
    setScrollAnchorId(entryId);
    updateTimelineState({ scrollAnchorId: entryId });
  };

  const importReplayEvents = (events: AgentScopeEvent[]) => {
    if (events.length === 0) {
      return;
    }

    const batchId = makeEventId("replay-import");
    const replayedEvents: AgentScopeEvent[] = events.map((event, index) => ({
      ...event,
      id: `${batchId}-${index}-${event.id}`
    }));

    for (const event of replayedEvents) {
      dispatch({ type: "event", event });
    }

    const lastEventId = replayedEvents.at(-1)?.id ?? null;
    if (lastEventId) {
      setSelectedTimelineId(lastEventId);
      updateTimelineState({
        selectedEventId: lastEventId,
        scrollAnchorId: lastEventId
      });
    }
  };

  const clearCurrentRun = () => {
    dispatch({ type: "clearRun" });
    emitSafetyAudit("session_action", "current run", "deleted", "Cleared the browser run timeline.", "write");
  };

  const commandItems = createCoreCommandPaletteItems({
    newSession: () => connectionRef.current?.send({ type: "resetSession" }),
    refreshDoctor: () => void loadDoctor(),
    copySession
  })
    .concat(createPanelCommandPaletteItems({ openPanel }))
    .concat(createSkillCommandPaletteItems(skillsAgentsSnapshot?.skills ?? [], {
      invokeSkill: (skill) => blockUnsupportedSkillsAgentsAction("invoke-skill", skill)
    }));

  const errors = [
    ...state.server.errors,
    ...state.errors.map((error) => error.message)
  ];
  const cockpitDensity =
    browserStorageState.ui.density === "compact" || grokCompactModeEnabled(configOverviewSnapshot)
      ? "compact"
      : "comfortable";
  const cockpitTheme = grokLightThemeEnabled(configOverviewSnapshot) ? "light" : "dark";
  const permissionRules = permissionRulesFromConfig(configOverviewSnapshot);
  const recentSessionCount =
    localStateSnapshot?.state.recentSessions.length ?? browserStorageState.recentSessions.length;
  const savedRunCount = localStateSnapshot?.state.replayEvents.length ?? 0;
  const doctorStatus = doctorLoading
    ? "loading"
    : doctorReport === null
      ? "pending"
      : doctorReport.ok
        ? "ready"
        : "attention";
  const navigateLeftRail = (target: BrowserSelectedPanel) => {
    rememberSelectedPanel(target);
    focusPanelTarget(target);
  };

  return (
    <ErrorBoundary label="App shell">
      <AppShell
      density={cockpitDensity}
      theme={cockpitTheme}
      header={
        <ErrorBoundary label="System bar">
          <SessionHeader
            state={state.server}
            copied={copied}
            onCopySession={copySession}
          />
        </ErrorBoundary>
      }
      leftRail={
        <ErrorBoundary label="Left rail">
          <LeftRailNav
            state={state.server}
            templates={templates}
            recentSessionCount={recentSessionCount}
            recentWorkspaces={browserStorageState.recentWorkspaces}
            savedRunCount={savedRunCount}
            commandCount={commandItems.length}
            doctorStatus={doctorStatus}
            onNavigate={navigateLeftRail}
            onRunTemplate={(template) => submitPromptText(template.body, { templateId: template.id })}
          />
          <div data-panel-target="command-palette" tabIndex={-1}>
            <CommandPalette
              items={commandItems}
              commandHistory={browserStorageState.commandHistory}
              onCommandRun={rememberCommandRun}
            />
          </div>
          <SafetyBanner state={state.server} />
          <div data-panel-target="setup-doctor" tabIndex={-1}>
            <SetupDoctor
              report={doctorReport}
              loading={doctorLoading}
              error={doctorError}
              onRefresh={() => void loadDoctor()}
            />
          </div>
          <div data-panel-target="sessions" tabIndex={-1}>
            <SessionControls
              state={state.server}
              onNewSession={() => connectionRef.current?.send({ type: "resetSession" })}
              onLoadSession={loadSessionFromUi}
              onCopySession={copySession}
            />
            <SessionsPanel
              state={state.server}
              localState={localStateSnapshot}
              grokSessions={grokSessionsSnapshot}
              grokSessionReplay={grokSessionReplaySnapshot}
              loading={localStateLoading}
              error={localStateError}
              grokSessionsLoading={grokSessionsLoading}
              grokSessionReplayLoadingKey={grokSessionReplayLoadingKey}
              grokSessionsError={grokSessionsError}
              grokSessionReplayError={grokSessionReplayError}
              onRefresh={() => void loadLocalState()}
              onRefreshGrokSessions={() => void loadGrokSessions()}
              onReplayGrokSession={(session) => void loadGrokSessionReplay(session)}
              onGrokRewindPoint={blockUnsupportedGrokRewindPoint}
              onClearHistory={() => void clearLocalStateHistoryFromUi()}
              onDelete={() => void clearLocalState()}
              onLoadSession={loadSessionFromUi}
              onUnsupportedSessionAction={blockUnsupportedSessionAction}
            />
          </div>
        </ErrorBoundary>
      }
      timeline={
        <ErrorBoundary label="Run timeline">
          <RunTimeline
            events={state.events}
            selectedId={selectedTimelineEntry?.id ?? null}
            query={timelineQuery}
            filters={timelineFilters}
            followStream={followStream}
            scrollAnchorId={scrollAnchorId}
            debugRaw={state.server.debugRaw}
            onSelect={selectTimelineEntry}
            onQueryChange={changeTimelineQuery}
            onFilterChange={changeTimelineFilter}
            onFollowStreamChange={changeFollowStream}
            onScrollAnchorChange={changeScrollAnchor}
          />
        </ErrorBoundary>
      }
      inspector={
        <>
          <ErrorBoundary label="Inspector">
            <InspectorRail
              entry={selectedTimelineEntry}
              entries={timelineEntries}
              debugRaw={state.server.debugRaw}
              onCopy={copySelectedEvent}
            />
          </ErrorBoundary>
          <ErrorBoundary label="Inspector panels">
          <div data-panel-target="plan" tabIndex={-1}>
            <PanelBoundary label="Plan panel">
              <PlanPanel entries={state.plan} />
            </PanelBoundary>
          </div>
          <PanelBoundary label="Tool timeline panel">
            <ToolCallTimeline
              tools={state.tools}
              debugRaw={state.server.debugRaw}
              onCopyToolValue={copyEventExport}
            />
          </PanelBoundary>
          <PanelBoundary label="Background tasks panel">
            <BackgroundTasksPanel
              tools={state.tools}
              onUnsupportedAction={blockUnsupportedTaskAction}
            />
          </PanelBoundary>
          <PanelBoundary label="Thought panel">
            <ThoughtPanel thoughts={state.thoughts} />
          </PanelBoundary>
          <div className="feature-grid">
            <PanelBoundary label="Permission cockpit panel">
              <div data-panel-target="permissions" tabIndex={-1}>
                <PermissionCockpit
                  permissions={state.permissions}
                  debugRaw={state.server.debugRaw}
                  rules={permissionRules}
                  onDecision={(requestId, decision) => {
                    connectionRef.current?.send({ type: "permission", requestId, decision });
                    emitSafetyAudit(
                      "permission_decision",
                      String(requestId),
                      decision === "approved" ? "approved" : "denied",
                      `Permission request ${decision}.`
                    );
                  }}
                />
              </div>
            </PanelBoundary>
            <div data-panel-target="mcps" tabIndex={-1}>
              <PanelBoundary label="MCP explorer panel">
                <McpExplorer
                  servers={mcpSnapshot?.servers ?? []}
                  loading={mcpLoading}
                  error={mcpError}
                  onRefresh={() => void loadMcpServers()}
                  onUnsupportedAction={blockUnsupportedMcpAction}
                />
              </PanelBoundary>
            </div>
            <PanelBoundary label="Config panel">
              <ConfigPanel
                snapshot={configOverviewSnapshot}
                loading={configOverviewLoading}
                error={configOverviewError}
                onRefresh={() => void loadConfigOverview()}
                onUnsupportedAction={blockUnsupportedConfigAction}
              />
            </PanelBoundary>
            <PanelBoundary label="Rules inspector panel">
              <RulesInspector
                rules={configOverviewSnapshot?.projectRules ?? []}
                loading={configOverviewLoading}
                error={configOverviewError}
                onRefresh={() => void loadConfigOverview()}
              />
            </PanelBoundary>
            <div data-panel-target="theme" tabIndex={-1}>
              <PanelBoundary label="Theme settings panel">
                <ThemeSettings
                  snapshot={configOverviewSnapshot}
                  loading={configOverviewLoading}
                  error={configOverviewError}
                  onRefresh={() => void loadConfigOverview()}
                  onSwitchTheme={(theme) => blockUnsupportedConfigAction("switch-theme", theme)}
                />
              </PanelBoundary>
            </div>
            <div data-panel-target="terminal-setup" tabIndex={-1}>
              <PanelBoundary label="Terminal diagnostics panel">
                <TerminalDiagnosticsPanel
                  diagnostics={configOverviewSnapshot?.terminal ?? []}
                  loading={configOverviewLoading}
                  error={configOverviewError}
                  onRefresh={() => void loadConfigOverview()}
                />
              </PanelBoundary>
            </div>
            <PanelBoundary label="Headless lab panel">
              <HeadlessLab
                onCopyCommand={copyHeadlessCommand}
                onRunCommand={(options) => void runHeadlessCommand(options)}
                onUnsupportedAction={blockUnsupportedHeadlessAction}
                runLoading={headlessRunLoading}
                runError={headlessRunError}
                runResult={headlessRunResult}
              />
            </PanelBoundary>
            <PanelBoundary label="Performance diagnostics panel">
              <PerformanceDiagnosticsPanel
                snapshot={performanceSnapshot}
                loading={diagnosticsLoading}
                error={diagnosticsError}
                onRefresh={() => void loadDiagnostics()}
                onResetBrowserState={resetBrowserState}
              />
            </PanelBoundary>
            <PanelBoundary label="Connection recovery panel">
              <ConnectionRecoveryPanel
                state={state.server}
                diagnostics={diagnosticsSnapshot}
                loading={diagnosticsLoading}
                error={diagnosticsError}
                onRefresh={() => void loadDiagnostics()}
              />
            </PanelBoundary>
            <PanelBoundary label="Sandbox panel">
              <SandboxPanel
                config={configOverviewSnapshot}
                doctor={doctorReport}
                loading={configOverviewLoading || doctorLoading}
                error={configOverviewError || doctorError}
                onRefresh={() => {
                  void loadConfigOverview();
                  void loadDoctor();
                }}
              />
            </PanelBoundary>
            <div data-panel-target="memory" tabIndex={-1}>
              <PanelBoundary label="Memory browser panel">
                <MemoryBrowser
                  snapshot={memorySnapshot}
                  loading={memoryLoading}
                  error={memoryError}
                  runtimeEvents={memoryRuntimeEvents}
                  previews={memoryPreviews}
                  previewLoadingId={memoryPreviewLoadingId}
                  previewErrors={memoryPreviewErrors}
                  onPreview={(item) => void loadMemoryPreview(item)}
                  onRefresh={() => void loadMemory()}
                  onUnsupportedAction={blockUnsupportedMemoryAction}
                />
              </PanelBoundary>
            </div>
            <div data-panel-target="hooks plugins" tabIndex={-1}>
              <PanelBoundary label="Hook/plugin inspector panel">
                <HookPluginInspector
                  snapshot={hookPluginSnapshot}
                  loading={hookPluginLoading}
                  error={hookPluginError}
                  onRefresh={() => void loadHookPlugins()}
                  onUnsupportedAction={blockUnsupportedHookPluginAction}
                />
              </PanelBoundary>
            </div>
            <PanelBoundary label="Subagents panel">
              <SubagentsPanel
                snapshot={skillsAgentsSnapshot}
                tools={state.tools}
                previews={skillPreviews}
                previewLoadingId={skillPreviewLoadingId}
                previewErrors={skillPreviewErrors}
                loading={skillsAgentsLoading}
                error={skillsAgentsError}
                onRefresh={() => void loadSkillsAgents()}
                onPreviewSkill={(skill) => void loadSkillPreview(skill)}
                onUnsupportedAction={blockUnsupportedSkillsAgentsAction}
                onLoadSession={loadSessionFromUi}
              />
            </PanelBoundary>
            <PanelBoundary label="DAD panel">
              <DadPanel state={dadUnavailable} />
            </PanelBoundary>
            <ExtensionPanelHost />
          </div>
          <PanelBoundary label="Event log panel">
            <div data-panel-target="events" tabIndex={-1}>
              <EventLog
                events={state.events}
                debugRaw={state.server.debugRaw}
                state={state.server}
                onCopyExport={copyEventExport}
                onReplayImport={importReplayEvents}
                onClearRun={clearCurrentRun}
                onAudit={emitSafetyAudit}
              />
            </div>
          </PanelBoundary>
          </ErrorBoundary>
        </>
      }
      promptDock={
        <ErrorBoundary label="Prompt dock">
          <PromptDock state={state.server}>
            <PromptComposer
              templates={templates}
              disabled={state.server.connection !== "connected"}
              running={state.server.promptStatus === "running"}
              safetyContext={{
                workspace: state.server.session.workspace,
                localOnly: state.server.localOnly,
                debugRaw: state.server.debugRaw,
                yoloWarning: state.server.yoloWarning
              }}
              initialTemplateId={browserStorageState.promptDraft?.templateId}
              initialText={browserStorageState.promptDraft?.text}
              promptHistory={browserStorageState.promptHistory}
              slashCommands={slashCommands}
              draftPersistenceWarning={storageWarning}
              lastPrompt={lastPromptText}
              onDraftChange={(draft) =>
                commitBrowserStorage({
                  ...browserStorageRef.current,
                  promptDraft: {
                    ...draft,
                    updatedAt: new Date().toISOString()
                  }
                })
              }
              onDraftClear={() =>
                commitBrowserStorage({
                  ...browserStorageRef.current,
                  promptDraft: null
                })
              }
              onSubmit={submitPromptText}
              onCancel={() => connectionRef.current?.send({ type: "cancelPrompt" })}
              onRetry={retryLastPrompt}
            />
          </PromptDock>
        </ErrorBoundary>
      }
      status={
        <ErrorBoundary label="Status bar">
          <StatusBar state={state.server} errors={errors} />
        </ErrorBoundary>
      }
      />
    </ErrorBoundary>
  );
}

function PanelBoundary({ label, children }: { label: string; children: ReactNode }) {
  return <ErrorBoundary label={label}>{children}</ErrorBoundary>;
}

function focusPanelTarget(target: BrowserSelectedPanel) {
  if (target === "timeline") {
    return;
  }
  const panel = document.querySelector<HTMLElement>(`[data-panel-target~="${target}"]`);
  panel?.scrollIntoView?.({ block: "start" });
  panel?.focus({ preventScroll: true });
}

function formatMcpAction(action: McpUnsupportedAction): string {
  return action.replace("-", " ");
}

function formatConfigAction(action: ConfigOverviewUnsupportedAction): string {
  return action.replace("-", " ");
}

function formatHeadlessAction(action: HeadlessLabUnsupportedAction): string {
  return action.replace("-", " ");
}

function formatHookPluginAction(action: HookPluginUnsupportedAction): string {
  return action.replace("-", " ");
}

function formatHookPluginTarget(target: PluginMetadata | HookMetadata | null): string {
  if (!target) {
    return "global hook/plugin controls";
  }
  if ("name" in target) {
    return target.name;
  }
  return target.pluginName ?? target.event;
}

function formatSkillsAgentsAction(action: SkillsAgentsUnsupportedAction): string {
  return action.replace("-", " ");
}

function formatSkillsAgentsTarget(
  target: SkillMetadata | AgentRoleMetadata | PersonaMetadata | SubagentTaskNode | null
): string {
  if (!target) {
    return "global skill/subagent controls";
  }
  return "name" in target ? target.name : target.description;
}
