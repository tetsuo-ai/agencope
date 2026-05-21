import { useCallback, useMemo, useState, type Dispatch, type RefObject } from "react";
import type { BackgroundTaskUnsupportedAction } from "../components/BackgroundTasksPanel";
import type { ConfigOverviewUnsupportedAction } from "../components/ConfigPanel";
import type { HeadlessLabUnsupportedAction } from "../components/HeadlessLab";
import type { HookPluginUnsupportedAction } from "../components/HookPluginInspector";
import type { McpUnsupportedAction } from "../components/McpExplorer";
import type { MemoryUnsupportedAction } from "../components/MemoryBrowser";
import type { SessionUnsupportedAction } from "../components/SessionBrowser";
import type {
  SkillsAgentsUnsupportedAction,
  SubagentTaskNode
} from "../components/SubagentsPanel";
import type { TimelineEntry } from "../components/TimelineItem";
import type { ModelMetadata, ThemeMetadata } from "../../server/configOverview";
import type { HookMetadata, PluginMetadata } from "../../server/hooksPlugins";
import type { MemoryMetadataItem } from "../../server/memory";
import type {
  AgentRoleMetadata,
  PersonaMetadata,
  SkillMetadata
} from "../../server/skillsAgents";
import type { BackgroundTaskSummary } from "./backgroundTasks";
import type { BrowserSelectedPanel } from "./browserStorage";
import type { AppBrowserStateController } from "./appBrowserState";
import type { AppDataSources, SafetyAuditEmitter } from "./appDataSources";
import type { DashboardAction } from "./appState";
import type { AgenCopeConnection } from "./client";
import {
  createCoreCommandPaletteItems,
  createPanelCommandPaletteItems,
  createSkillCommandPaletteItems,
  type PanelCommandTarget
} from "./commandRegistry";
import { makeEventId, type ToolRisk } from "./events";
import type { GrokSessionReplaySnapshot, GrokSessionRewindPoint } from "./grokSessions";
import type { HeadlessCommandPreview } from "./headlessLab";
import type { LocalStateSessionRecord } from "./localState";
import { parsePromptInput, type SlashCommandDefinition } from "./slashCommands";

interface UseAppActionsOptions {
  dispatch: Dispatch<DashboardAction>;
  connectionRef: RefObject<AgenCopeConnection | null>;
  browser: AppBrowserStateController;
  data: AppDataSources;
  slashCommands: SlashCommandDefinition[];
  activeSessionId: string | null;
  emitSafetyAudit: SafetyAuditEmitter;
}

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

export function useAppActions({
  dispatch,
  connectionRef,
  browser,
  data,
  slashCommands,
  activeSessionId,
  emitSafetyAudit
}: UseAppActionsOptions) {
  const [copied, setCopied] = useState(false);
  const [lastPromptText, setLastPromptText] = useState("");

  const copySession = useCallback(() => {
    const copiedSession = copySessionToClipboard(activeSessionId);
    setCopied(copiedSession);
    window.setTimeout(() => setCopied(false), Number(copiedSession) * 1200);
  }, [activeSessionId]);

  const copySelectedEvent = useCallback((value: string) => {
    void navigator.clipboard?.writeText(value);
  }, []);

  const copyHeadlessCommand = useCallback((value: string) => {
    void navigator.clipboard?.writeText(value);
    emitSafetyAudit("headless_command", "grok -p command", "copied", "Copied headless command preview.");
  }, [emitSafetyAudit]);

  const copyEventExport = useCallback((_label: string, value: string) => {
    void navigator.clipboard?.writeText(value);
  }, []);

  const openPanel = useCallback((target: PanelCommandTarget) => {
    browser.rememberSelectedPanel(target);
    focusPanelTarget(target);
  }, [browser]);

  const navigateLeftRail = useCallback((target: Parameters<typeof browser.rememberSelectedPanel>[0]) => {
    browser.rememberSelectedPanel(target);
    focusPanelTarget(target);
  }, [browser]);

  const loadSessionFromUi = useCallback((sessionId: string) => {
    connectionRef.current?.send({ type: "loadSession", sessionId });
    emitSafetyAudit("session_load", sessionId, "requested", `Requested ACP session load for ${sessionId}.`);
  }, [connectionRef, emitSafetyAudit]);

  const resetBrowserState = useCallback(() => {
    browser.resetBrowserStorageState();
    dispatch({ type: "clearRun" });
    data.resetBrowserCachedData();
    emitSafetyAudit("browser_state_reset", "browser storage", "deleted", "Reset AgenCope browser state.");
  }, [browser, data, dispatch, emitSafetyAudit]);

  const blockUnsupportedMcpAction = useCallback((
    serverName: string,
    action: McpUnsupportedAction,
    toolName?: string
  ) => {
    const target = toolName ? `${serverName}/${toolName}` : serverName;
    const summary = `MCP ${formatMcpAction(action)} is unsupported for ${target}. AgenCope keeps live MCP actions fail-closed until ACP exposes a safe control surface.`;
    dispatchError(dispatch, summary, "MCP_ACTION_UNSUPPORTED", "mcp-action");
    emitSafetyAudit("mcp_action", target, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedConfigAction = useCallback((
    action: ConfigOverviewUnsupportedAction,
    target: ModelMetadata | ThemeMetadata
  ) => {
    const summary = `Config ${formatConfigAction(action)} is unsupported for ${target.label}. AgenCope keeps model and theme mutation fail-closed until Grok exposes a safe control surface.`;
    dispatchError(dispatch, summary, "CONFIG_ACTION_UNSUPPORTED", "config-action");
    emitSafetyAudit("config_action", target.label, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedHeadlessAction = useCallback((
    action: HeadlessLabUnsupportedAction,
    preview: HeadlessCommandPreview
  ) => {
    const summary = `Headless ${formatHeadlessAction(action)} is unsupported for ${preview.executionMode}. AgenCope keeps browser-started headless commands fail-closed until a safe backend run contract exists.`;
    dispatchError(dispatch, summary, "HEADLESS_ACTION_UNSUPPORTED", "headless-action");
    emitSafetyAudit("headless_command", preview.executionMode, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedMemoryAction = useCallback((
    item: MemoryMetadataItem,
    action: MemoryUnsupportedAction
  ) => {
    const operation: ToolRisk = action === "open" ? "read" : "write";
    const summary = `Memory ${action} is unsupported for ${item.title}. AgenCope requires explicit redacted open, edit, and delete workflows and keeps unsafe memory actions fail-closed until a safe trust workflow is implemented.`;
    dispatchError(dispatch, summary, "MEMORY_ACTION_UNSUPPORTED", "memory-action");
    emitSafetyAudit("memory_action", item.title, "blocked", summary, operation);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedHookPluginAction = useCallback((
    action: HookPluginUnsupportedAction,
    target: PluginMetadata | HookMetadata | null
  ) => {
    const auditTarget = formatHookPluginTarget(target);
    const summary = `Hook/plugin ${formatHookPluginAction(action)} is unsupported for ${auditTarget}. AgenCope keeps hook and plugin mutations fail-closed until a safe trust workflow is implemented.`;
    dispatchError(dispatch, summary, "HOOK_PLUGIN_ACTION_UNSUPPORTED", "hook-plugin-action");
    emitSafetyAudit("hook_plugin_action", auditTarget, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedSkillsAgentsAction = useCallback((
    action: SkillsAgentsUnsupportedAction,
    target: SkillMetadata | AgentRoleMetadata | PersonaMetadata | SubagentTaskNode | null
  ) => {
    const auditTarget = formatSkillsAgentsTarget(target);
    const summary = `Skill/subagent ${formatSkillsAgentsAction(action)} is unsupported for ${auditTarget}. AgenCope keeps skill invocation, subagent spawning, and worktree mutation fail-closed until Grok exposes a safe control surface.`;
    dispatchError(dispatch, summary, "SKILLS_AGENTS_ACTION_UNSUPPORTED", "skills-agents-action");
    emitSafetyAudit("skill_subagent_action", auditTarget, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedSessionAction = useCallback((
    action: SessionUnsupportedAction,
    session: LocalStateSessionRecord
  ) => {
    const summary = `Session ${action} is unsupported for ${session.sessionId}. AgenCope keeps session ${action} fail-closed until Grok exposes a safe session extension method.`;
    dispatchError(dispatch, summary, "SESSION_ACTION_UNSUPPORTED", "session-action");
    emitSafetyAudit("session_action", session.sessionId, "blocked", summary);
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedGrokRewindPoint = useCallback((
    point: GrokSessionRewindPoint,
    replay: GrokSessionReplaySnapshot
  ) => {
    const summary = `Session rewind is unsupported for ${replay.sessionId} at replay line ${point.line}. AgenCope shows rewind points as destructive actions and keeps the mutation fail-closed until Grok exposes a safe rewind control surface.`;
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
  }, [dispatch, emitSafetyAudit]);

  const blockUnsupportedTaskAction = useCallback((
    action: BackgroundTaskUnsupportedAction,
    task: BackgroundTaskSummary
  ) => {
    const summary = `Task ${action.replace("-", " ")} is unsupported for ${task.taskId ?? task.id}. AgenCope keeps browser task controls fail-closed until Grok exposes a safe task control surface.`;
    dispatchError(dispatch, summary, "TASK_ACTION_UNSUPPORTED", "task-action");
    emitSafetyAudit("session_action", task.taskId ?? task.id, "blocked", summary, task.risk);
  }, [dispatch, emitSafetyAudit]);

  const submitPromptText = useCallback((text: string, metadata?: { templateId: string }) => {
    const parsed = parsePromptInput(text, slashCommands);
    switch (parsed.kind) {
      case "prompt":
        setLastPromptText(parsed.text);
        browser.rememberPromptHistory(parsed.text, metadata?.templateId);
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
        void data.loadDoctor();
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
        dispatchError(dispatch, parsed.reason, "SLASH_COMMAND_UNSUPPORTED", "slash");
    }
  }, [
    browser,
    connectionRef,
    copySession,
    data,
    dispatch,
    loadSessionFromUi,
    openPanel,
    slashCommands
  ]);

  const retryLastPrompt = useCallback(() => {
    if (lastPromptText) {
      connectionRef.current?.send({
        type: "prompt",
        text: lastPromptText,
        parts: [{ type: "text", text: lastPromptText }]
      });
    }
  }, [connectionRef, lastPromptText]);

  const selectTimelineEntry = useCallback((entry: TimelineEntry) => {
    browser.setSelectedTimelineId(entry.id);
    browser.updateTimelineState({
      selectedEventId: entry.id,
      scrollAnchorId: entry.id
    });
  }, [browser]);

  const clearCurrentRun = useCallback(() => {
    dispatch({ type: "clearRun" });
    emitSafetyAudit("session_action", "current run", "deleted", "Cleared the browser run timeline.", "write");
  }, [dispatch, emitSafetyAudit]);

  const commandItems = useMemo(() =>
    createCoreCommandPaletteItems({
      newSession: () => connectionRef.current?.send({ type: "resetSession" }),
      refreshDoctor: () => void data.loadDoctor(),
      copySession
    })
      .concat(createPanelCommandPaletteItems({ openPanel }))
      .concat(createSkillCommandPaletteItems(data.skillsAgentsSnapshot?.skills ?? [], {
        invokeSkill: (skill) => blockUnsupportedSkillsAgentsAction("invoke-skill", skill)
      })),
  [
    blockUnsupportedSkillsAgentsAction,
    connectionRef,
    copySession,
    data,
    openPanel
  ]);

  return {
    connectionRef,
    copied,
    lastPromptText,
    commandItems,
    copySession,
    copySelectedEvent,
    copyHeadlessCommand,
    copyEventExport,
    openPanel,
    navigateLeftRail,
    loadSessionFromUi,
    resetBrowserState,
    blockUnsupportedMcpAction,
    blockUnsupportedConfigAction,
    blockUnsupportedHeadlessAction,
    blockUnsupportedMemoryAction,
    blockUnsupportedHookPluginAction,
    blockUnsupportedSkillsAgentsAction,
    blockUnsupportedSessionAction,
    blockUnsupportedGrokRewindPoint,
    blockUnsupportedTaskAction,
    submitPromptText,
    retryLastPrompt,
    selectTimelineEntry,
    clearCurrentRun
  };
}

export type AppActions = ReturnType<typeof useAppActions>;

function dispatchError(
  dispatch: Dispatch<DashboardAction>,
  message: string,
  code: string,
  idPrefix: string
): void {
  dispatch({
    type: "event",
    event: {
      id: `${idPrefix}-${Date.now()}`,
      type: "error",
      timestamp: new Date().toISOString(),
      message,
      code,
      recoverable: true
    }
  });
}

export function emitSafetyAuditEvent(
  dispatch: Dispatch<DashboardAction>,
  action: Parameters<SafetyAuditEmitter>[0],
  target: string,
  status: Parameters<SafetyAuditEmitter>[2],
  summary: string,
  risk: ToolRisk
): void {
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
}

export function focusPanelTarget(target: PanelCommandTarget | BrowserSelectedPanel) {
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
