import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { AppCockpit } from "./components/AppCockpit";
import { timelineEntriesFromEvents } from "./components/RunTimeline";
import {
  copySessionToClipboard,
  emitSafetyAuditEvent,
  focusPanelTarget,
  useAppActions
} from "./lib/appActions";
import { useAppBrowserState } from "./lib/appBrowserState";
import { useAppDataSources } from "./lib/appDataSources";
import {
  appReducer,
  grokCompactModeEnabled,
  grokLightThemeEnabled,
  isMemoryRuntimeEvent,
  permissionRulesFromConfig
} from "./lib/appState";
import { connectAgenCope, type AgenCopeConnection } from "./lib/client";
import { initialDashboardState } from "./lib/dashboardState";
import {
  createSlashCommandDefinitions
} from "./lib/slashCommands";
import {
  makeEventId,
  type AgenCopeEvent,
  type ToolRisk
} from "./lib/events";
import { getPromptTemplates } from "./lib/extensions";
import { createPerformanceSnapshot } from "./lib/performance";
import {
  safetyAuditRisk,
  type SafetyAuditAction,
  type SafetyAuditStatus
} from "./lib/security";

export { copySessionToClipboard };

export function App() {
  const [state, dispatch] = useReducer(appReducer, initialDashboardState);
  const browser = useAppBrowserState();
  const connectionRef = useRef<AgenCopeConnection | null>(null);
  const restoredSessionIdsRef = useRef<Set<string>>(new Set());
  const { setSelectedTimelineId, updateTimelineState } = browser;

  const emitSafetyAudit = useCallback((
    action: SafetyAuditAction,
    target: string,
    status: SafetyAuditStatus,
    summary: string,
    risk: ToolRisk = safetyAuditRisk(action)
  ) => {
    emitSafetyAuditEvent(dispatch, action, target, status, summary, risk);
  }, []);

  const importReplayEvents = useCallback((events: AgenCopeEvent[]) => {
    if (events.length === 0) {
      return;
    }

    const batchId = makeEventId("replay-import");
    const replayedEvents: AgenCopeEvent[] = events.map((event, index) => ({
      ...event,
      id: `${batchId}-${index}-${event.id}`
    }));

    for (const event of replayedEvents) {
      dispatch({ type: "event", event });
    }

    const lastEventId = replayedEvents[replayedEvents.length - 1].id;
    setSelectedTimelineId(lastEventId);
    updateTimelineState({
      selectedEventId: lastEventId,
      scrollAnchorId: lastEventId
    });
  }, [setSelectedTimelineId, updateTimelineState]);

  const data = useAppDataSources({
    importReplayEvents,
    emitSafetyAudit
  });

  const templates = useMemo(() => getPromptTemplates(), []);
  const slashCommands = useMemo(
    () => createSlashCommandDefinitions(data.skillsAgentsSnapshot?.skills ?? []),
    [data.skillsAgentsSnapshot]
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
    timelineEntries.find((entry) => entry.id === browser.selectedTimelineId) ??
    timelineEntries.at(-1) ??
    null;
  const performanceSnapshot = useMemo(
    () => createPerformanceSnapshot({
      events: state.events,
      localState: data.localStateSnapshot,
      browserStorage: browser.browserStorageState,
      diagnostics: data.diagnosticsSnapshot,
      storageWarning: browser.storageWarning
    }),
    [
      browser.browserStorageState,
      browser.storageWarning,
      data.diagnosticsSnapshot,
      data.localStateSnapshot,
      state.events
    ]
  );

  const actions = useAppActions({
    dispatch,
    connectionRef,
    browser,
    data,
    slashCommands,
    activeSessionId: state.server.session.sessionId,
    emitSafetyAudit
  });

  useEffect(() => {
    let disposed = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      connectionRef.current = connectAgenCope({
        onState: (serverState) => dispatch({ type: "state", state: serverState }),
        onEvent: (event) => dispatch({ type: "event", event }),
        onClose: () => {
          if (disposed) {
            return;
          }
          dispatchRecoverableError("WebSocket connection closed.", "WS_CLOSED", "ws-closed");
          reconnectTimer = window.setTimeout(connect, 500);
        },
        onError: (message) => {
          if (!disposed) {
            dispatchRecoverableError(message, "WS_ERROR", "ws-error");
          }
        }
      });
    };

    const dispatchRecoverableError = (message: string, code: string, idPrefix: string) => {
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

  useEffect(() => {
    data.refreshInitialData();
  }, [data.refreshInitialData]);

  useEffect(() => {
    const refreshReliabilityState = () => {
      void data.loadDiagnostics();
      void data.loadLocalState();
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
  }, [data.loadDiagnostics, data.loadLocalState]);

  useEffect(() => {
    const selectedPanel = browser.browserStorageRef.current.ui.selectedPanel;
    if (selectedPanel !== "timeline") {
      window.requestAnimationFrame(() => focusPanelTarget(selectedPanel));
    }
  }, [browser.browserStorageRef]);

  useEffect(() => {
    const sessionId = state.server.session.sessionId;
    if (sessionId) {
      browser.rememberRecentSession(sessionId);
      void data.loadLocalState();
      void data.loadGrokSessions();
    }
  }, [
    browser.rememberRecentSession,
    data.loadGrokSessions,
    data.loadLocalState,
    state.server.session.sessionId
  ]);

  useEffect(() => {
    const workspace = state.server.session.workspace;
    if (workspace && workspace !== "unknown") {
      browser.rememberRecentWorkspace(
        workspace,
        state.server.session.sessionId
      );
    }
  }, [
    browser.rememberRecentWorkspace,
    state.server.session.sessionId,
    state.server.session.workspace
  ]);

  useEffect(() => {
    if (
      state.server.connection !== "connected" ||
      state.server.session.sessionId ||
      state.server.promptStatus === "running"
    ) {
      return;
    }

    const lastSessionId = browser.browserStorageRef.current.recentSessions[0];
    if (!lastSessionId || restoredSessionIdsRef.current.has(lastSessionId)) {
      return;
    }

    restoredSessionIdsRef.current.add(lastSessionId);
    connectionRef.current?.send({ type: "loadSession", sessionId: lastSessionId });
  }, [
    browser.browserStorageRef,
    state.server.connection,
    state.server.promptStatus,
    state.server.session.sessionId
  ]);

  const errors = [
    ...state.server.errors,
    ...state.errors.map((error) => error.message)
  ];
  const cockpitDensity =
    browser.browserStorageState.ui.density === "compact" || grokCompactModeEnabled(data.configOverviewSnapshot)
      ? "compact"
      : "comfortable";
  const cockpitTheme = grokLightThemeEnabled(data.configOverviewSnapshot) ? "light" : "dark";
  const permissionRules = permissionRulesFromConfig(data.configOverviewSnapshot);
  const recentSessionCount =
    data.localStateSnapshot?.state.recentSessions.length ?? browser.browserStorageState.recentSessions.length;
  const savedRunCount = data.localStateSnapshot?.state.replayEvents.length ?? 0;
  const doctorStatus = data.doctorLoading
    ? "loading"
    : data.doctorReport === null
      ? "pending"
      : data.doctorReport.ok
        ? "ready"
        : "attention";

  return (
    <AppCockpit
      state={state}
      data={data}
      browser={browser}
      actions={actions}
      templates={templates}
      slashCommands={slashCommands}
      timelineEntries={timelineEntries}
      selectedTimelineEntry={selectedTimelineEntry}
      memoryRuntimeEvents={memoryRuntimeEvents}
      performanceSnapshot={performanceSnapshot}
      errors={errors}
      cockpitDensity={cockpitDensity}
      cockpitTheme={cockpitTheme}
      permissionRules={permissionRules}
      recentSessionCount={recentSessionCount}
      savedRunCount={savedRunCount}
      doctorStatus={doctorStatus}
      onReplayImport={importReplayEvents}
      onAudit={emitSafetyAudit}
    />
  );
}
