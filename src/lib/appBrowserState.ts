import { useCallback, useEffect, useRef, useState } from "react";
import {
  AGENCOPE_BROWSER_STORAGE_KEY,
  AGENCOPE_BROWSER_STORAGE_LEGACY_KEYS,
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
} from "./browserStorage";
import type { CommandPaletteItem } from "./commandRegistry";
import {
  normalizeTimelineQuery,
  type TimelineFilterKey,
  type TimelineFilterState
} from "./timeline";

export function useAppBrowserState() {
  const [browserStorageLoad] = useState(() => loadBrowserStorage());
  const [browserStorageState, setBrowserStorageState] = useState(browserStorageLoad.state);
  const [storageWarning, setStorageWarning] = useState(browserStorageLoad.warnings[0] ?? "");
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

  const commitBrowserStorage = useCallback((next: BrowserStorageState) => {
    const result = saveBrowserStorage(next);
    browserStorageRef.current = result.state;
    setBrowserStorageState(result.state);
    setStorageWarning(result.warnings[0] ?? "");
  }, []);

  const applyLoadedBrowserStorage = useCallback((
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
  }, []);

  const resetBrowserStorageState = useCallback(() => {
    deleteBrowserStorage();
    const next = defaultBrowserStorageState();
    browserStorageRef.current = next;
    setBrowserStorageState(next);
    setStorageWarning("Browser AgenCope state was reset.");
    setSelectedTimelineId(next.ui.timeline.selectedEventId);
    setTimelineQuery(next.ui.timeline.query);
    setTimelineFilters(next.ui.timeline.filters);
    setFollowStream(next.ui.timeline.followStream);
    setScrollAnchorId(next.ui.timeline.scrollAnchorId);
    return next;
  }, []);

  const updateTimelineState = useCallback((next: Partial<BrowserStorageState["ui"]["timeline"]>) => {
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
  }, [commitBrowserStorage]);

  const rememberSelectedPanel = useCallback((selectedPanel: BrowserSelectedPanel) => {
    commitBrowserStorage({
      ...browserStorageRef.current,
      ui: {
        ...browserStorageRef.current.ui,
        selectedPanel
      }
    });
  }, [commitBrowserStorage]);

  const rememberRecentSession = useCallback((sessionId: string) => {
    commitBrowserStorage(addRecentSession(browserStorageRef.current, sessionId));
  }, [commitBrowserStorage]);

  const rememberRecentWorkspace = useCallback((workspace: string, sessionId: string | null) => {
    commitBrowserStorage(addRecentWorkspace(browserStorageRef.current, workspace, sessionId));
  }, [commitBrowserStorage]);

  const rememberPromptHistory = useCallback((text: string, templateId = "custom") => {
    commitBrowserStorage(addPromptHistory(browserStorageRef.current, {
      templateId,
      text
    }));
  }, [commitBrowserStorage]);

  const rememberCommandRun = useCallback((item: CommandPaletteItem) => {
    commitBrowserStorage(addCommandHistory(browserStorageRef.current, {
      id: item.id,
      label: item.label,
      shortcut: item.shortcut,
      source: item.source
    }));
  }, [commitBrowserStorage]);

  const savePromptDraft = useCallback((draft: Omit<NonNullable<BrowserStorageState["promptDraft"]>, "updatedAt">) => {
    commitBrowserStorage({
      ...browserStorageRef.current,
      promptDraft: {
        ...draft,
        updatedAt: new Date().toISOString()
      }
    });
  }, [commitBrowserStorage]);

  const clearPromptDraft = useCallback(() => {
    commitBrowserStorage({
      ...browserStorageRef.current,
      promptDraft: null
    });
  }, [commitBrowserStorage]);

  const changeTimelineQuery = useCallback((query: string) => {
    const nextQuery = normalizeTimelineQuery(query);
    setTimelineQuery(nextQuery);
    updateTimelineState({ query: nextQuery });
  }, [updateTimelineState]);

  const changeTimelineFilter = useCallback((filter: TimelineFilterKey, enabled: boolean) => {
    const nextFilters: TimelineFilterState = {
      ...timelineFilters,
      [filter]: enabled
    };
    setTimelineFilters(nextFilters);
    updateTimelineState({ filters: nextFilters });
  }, [timelineFilters, updateTimelineState]);

  const changeFollowStream = useCallback((enabled: boolean) => {
    setFollowStream(enabled);
    updateTimelineState({ followStream: enabled });
  }, [updateTimelineState]);

  const changeScrollAnchor = useCallback((entryId: string | null) => {
    setScrollAnchorId(entryId);
    updateTimelineState({ scrollAnchorId: entryId });
  }, [updateTimelineState]);

  useEffect(() => {
    const storageKeys = new Set([
      AGENCOPE_BROWSER_STORAGE_KEY,
      ...AGENCOPE_BROWSER_STORAGE_LEGACY_KEYS
    ]);
    const syncBrowserState = (event: StorageEvent) => {
      if (event.key && !storageKeys.has(event.key)) {
        return;
      }
      applyLoadedBrowserStorage(loadBrowserStorage(), "Browser AgenCope state changed in another tab.");
    };

    window.addEventListener("storage", syncBrowserState);
    return () => window.removeEventListener("storage", syncBrowserState);
  }, [applyLoadedBrowserStorage]);

  return {
    browserStorageLoad,
    browserStorageState,
    browserStorageRef,
    storageWarning,
    selectedTimelineId,
    timelineQuery,
    timelineFilters,
    followStream,
    scrollAnchorId,
    setSelectedTimelineId,
    commitBrowserStorage,
    applyLoadedBrowserStorage,
    resetBrowserStorageState,
    updateTimelineState,
    rememberSelectedPanel,
    rememberRecentSession,
    rememberRecentWorkspace,
    rememberPromptHistory,
    rememberCommandRun,
    savePromptDraft,
    clearPromptDraft,
    changeTimelineQuery,
    changeTimelineFilter,
    changeFollowStream,
    changeScrollAnchor
  };
}

export type AppBrowserStateController = ReturnType<typeof useAppBrowserState>;
