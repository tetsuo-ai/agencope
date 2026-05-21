import { useCallback, useRef, useState } from "react";
import type { ConfigOverviewSnapshot } from "../../server/configOverview";
import type { HookPluginApiSnapshot } from "../../server/hooksPlugins";
import type { MemoryApiSnapshot, MemoryMetadataItem, MemoryPreviewApiResponse } from "../../server/memory";
import type {
  AgentRoleMetadata,
  PersonaMetadata,
  SkillMetadata,
  SkillPreviewApiResponse,
  SkillsAgentsApiSnapshot
} from "../../server/skillsAgents";
import { fetchConfigOverviewSnapshot } from "./configOverview";
import {
  fetchGrokSessionReplaySnapshot,
  fetchGrokSessionsSnapshot,
  type GrokSessionReplaySnapshot,
  type GrokSessionsApiSnapshot,
  type GrokSessionSummary
} from "./grokSessions";
import {
  runSafeHeadlessCommand,
  type HeadlessCommandOptions,
  type HeadlessRunApiResponse
} from "./headlessLab";
import { httpApiUrl } from "./client";
import { fetchHookPluginSnapshot } from "./hooksPlugins";
import {
  clearLocalStateHistory,
  deleteLocalStateSnapshot,
  fetchLocalStateSnapshot,
  type LocalStateApiSnapshot
} from "./localState";
import { fetchMcpSnapshot, type McpApiSnapshot } from "./mcp";
import { fetchMemoryPreview, fetchMemorySnapshot } from "./memory";
import {
  fetchDiagnosticsSnapshot,
  type AgenCopeDiagnosticsSnapshot
} from "./observability";
import { fetchSkillPreview, fetchSkillsAgentsSnapshot } from "./skillsAgents";
import type {
  AgenCopeEvent,
  ToolRisk
} from "./events";
import type {
  SafetyAuditAction,
  SafetyAuditStatus
} from "./security";
import type { DoctorReport } from "./setupDoctor";

export type SafetyAuditEmitter = (
  action: SafetyAuditAction,
  target: string,
  status: SafetyAuditStatus,
  summary: string,
  risk?: ToolRisk
) => void;

interface AppDataSourceOptions {
  importReplayEvents: (events: AgenCopeEvent[]) => void;
  emitSafetyAudit: SafetyAuditEmitter;
}

export function useAppDataSources({
  importReplayEvents,
  emitSafetyAudit
}: AppDataSourceOptions) {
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
  const [diagnosticsSnapshot, setDiagnosticsSnapshot] = useState<AgenCopeDiagnosticsSnapshot | null>(null);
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
  const diagnosticsRequestIdRef = useRef(0);

  const loadDoctor = useCallback(async () => {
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
  }, []);

  const loadLocalState = useCallback(async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      setLocalStateSnapshot(await fetchLocalStateSnapshot());
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state could not be loaded.");
    } finally {
      setLocalStateLoading(false);
    }
  }, []);

  const loadGrokSessions = useCallback(async () => {
    setGrokSessionsLoading(true);
    setGrokSessionsError("");
    try {
      setGrokSessionsSnapshot(await fetchGrokSessionsSnapshot());
    } catch (error) {
      setGrokSessionsError(error instanceof Error ? error.message : "Grok sessions could not be loaded.");
    } finally {
      setGrokSessionsLoading(false);
    }
  }, []);

  const loadGrokSessionReplay = useCallback(async (session: GrokSessionSummary) => {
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
  }, [emitSafetyAudit, importReplayEvents]);

  const loadDiagnostics = useCallback(async () => {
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
  }, []);

  const loadMcpServers = useCallback(async () => {
    setMcpLoading(true);
    setMcpError("");
    try {
      setMcpSnapshot(await fetchMcpSnapshot());
    } catch (error) {
      setMcpError(error instanceof Error ? error.message : "MCP config could not be loaded.");
    } finally {
      setMcpLoading(false);
    }
  }, []);

  const loadConfigOverview = useCallback(async () => {
    setConfigOverviewLoading(true);
    setConfigOverviewError("");
    try {
      setConfigOverviewSnapshot(await fetchConfigOverviewSnapshot());
    } catch (error) {
      setConfigOverviewError(error instanceof Error ? error.message : "Config overview could not be loaded.");
    } finally {
      setConfigOverviewLoading(false);
    }
  }, []);

  const loadMemory = useCallback(async () => {
    setMemoryLoading(true);
    setMemoryError("");
    try {
      setMemorySnapshot(await fetchMemorySnapshot());
    } catch (error) {
      setMemoryError(error instanceof Error ? error.message : "Memory metadata could not be loaded.");
    } finally {
      setMemoryLoading(false);
    }
  }, []);

  const loadMemoryPreview = useCallback(async (item: MemoryMetadataItem) => {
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
  }, [emitSafetyAudit]);

  const loadHookPlugins = useCallback(async () => {
    setHookPluginLoading(true);
    setHookPluginError("");
    try {
      setHookPluginSnapshot(await fetchHookPluginSnapshot());
    } catch (error) {
      setHookPluginError(error instanceof Error ? error.message : "Hook and plugin metadata could not be loaded.");
    } finally {
      setHookPluginLoading(false);
    }
  }, []);

  const loadSkillsAgents = useCallback(async () => {
    setSkillsAgentsLoading(true);
    setSkillsAgentsError("");
    try {
      setSkillsAgentsSnapshot(await fetchSkillsAgentsSnapshot());
    } catch (error) {
      setSkillsAgentsError(error instanceof Error ? error.message : "Skill and subagent metadata could not be loaded.");
    } finally {
      setSkillsAgentsLoading(false);
    }
  }, []);

  const loadSkillPreview = useCallback(async (skill: SkillMetadata) => {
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
  }, []);

  const clearLocalState = useCallback(async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      await deleteLocalStateSnapshot();
      setLocalStateSnapshot(await fetchLocalStateSnapshot());
      emitSafetyAudit("local_state_delete", ".agencope", "deleted", "Deleted workspace AgenCope local state.");
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state could not be deleted.");
      emitSafetyAudit("local_state_delete", ".agencope", "failed", "Local state deletion failed.");
    } finally {
      setLocalStateLoading(false);
    }
  }, [emitSafetyAudit]);

  const clearLocalStateHistoryFromUi = useCallback(async () => {
    setLocalStateLoading(true);
    setLocalStateError("");
    try {
      const cleared = await clearLocalStateHistory();
      setLocalStateSnapshot({
        schemaVersion: 1,
        enabled: true,
        state: cleared.state,
        warnings: cleared.warnings
      });
      emitSafetyAudit(
        "local_state_clear_history",
        ".agencope/history",
        "deleted",
        "Cleared current workspace AgenCope recent sessions and replay events."
      );
    } catch (error) {
      setLocalStateError(error instanceof Error ? error.message : "Local state history could not be cleared.");
      emitSafetyAudit(
        "local_state_clear_history",
        ".agencope/history",
        "failed",
        "Local state history clear failed."
      );
    } finally {
      setLocalStateLoading(false);
    }
  }, [emitSafetyAudit]);

  const runHeadlessCommand = useCallback(async (options: HeadlessCommandOptions) => {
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
  }, [emitSafetyAudit]);

  const refreshInitialData = useCallback(() => {
    void loadDoctor();
    void loadLocalState();
    void loadGrokSessions();
    void loadDiagnostics();
    void loadMcpServers();
    void loadConfigOverview();
    void loadMemory();
    void loadHookPlugins();
    void loadSkillsAgents();
  }, [
    loadConfigOverview,
    loadDiagnostics,
    loadDoctor,
    loadGrokSessions,
    loadHookPlugins,
    loadLocalState,
    loadMcpServers,
    loadMemory,
    loadSkillsAgents
  ]);

  const resetBrowserCachedData = useCallback(() => {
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
  }, []);

  return {
    doctorReport,
    doctorLoading,
    doctorError,
    localStateSnapshot,
    localStateLoading,
    localStateError,
    grokSessionsSnapshot,
    grokSessionReplaySnapshot,
    grokSessionsLoading,
    grokSessionReplayLoadingKey,
    grokSessionsError,
    grokSessionReplayError,
    diagnosticsSnapshot,
    diagnosticsLoading,
    diagnosticsError,
    mcpSnapshot,
    mcpLoading,
    mcpError,
    configOverviewSnapshot,
    configOverviewLoading,
    configOverviewError,
    memorySnapshot,
    memoryLoading,
    memoryError,
    memoryPreviews,
    memoryPreviewErrors,
    memoryPreviewLoadingId,
    headlessRunLoading,
    headlessRunError,
    headlessRunResult,
    hookPluginSnapshot,
    hookPluginLoading,
    hookPluginError,
    skillsAgentsSnapshot,
    skillsAgentsLoading,
    skillsAgentsError,
    skillPreviews,
    skillPreviewErrors,
    skillPreviewLoadingId,
    loadDoctor,
    loadLocalState,
    loadGrokSessions,
    loadGrokSessionReplay,
    loadDiagnostics,
    loadMcpServers,
    loadConfigOverview,
    loadMemory,
    loadMemoryPreview,
    loadHookPlugins,
    loadSkillsAgents,
    loadSkillPreview,
    clearLocalState,
    clearLocalStateHistoryFromUi,
    runHeadlessCommand,
    refreshInitialData,
    resetBrowserCachedData
  };
}

export type AppDataSources = ReturnType<typeof useAppDataSources>;

export type AppSkillAgentTarget =
  | SkillMetadata
  | AgentRoleMetadata
  | PersonaMetadata;
