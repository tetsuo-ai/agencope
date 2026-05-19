import type { AgentScopeEvent } from "./events";
import type { BrowserStorageState } from "./browserStorage";
import type { LocalStateApiSnapshot } from "./localState";
import type { AgentScopeDiagnosticsSnapshot } from "./observability";

export const AGENTSCOPE_PERFORMANCE_SCHEMA_VERSION = 1;

export const PERFORMANCE_BUDGETS = {
  firstPaintMs: 1500,
  initialConnectionMs: 3000,
  promptSubmitMs: 250,
  eventIngestionMs: 16,
  timelineAppendMs: 16,
  filterSearchMs: 50,
  sessionReplayMs: 2000,
  exportMs: 1000,
  importMs: 1000,
  memoryMb: 128
} as const;

export const PERFORMANCE_LIMITS = {
  dashboardEvents: 200,
  messageEvents: 200,
  thoughtEvents: 200,
  toolEvents: 200,
  renderedTimelineItems: 150,
  permissionEvents: 25,
  auditEvents: 50,
  processEvents: 50,
  errorEvents: 20,
  eventLogRows: 50,
  sessionListRows: 100,
  replayDetailRows: 50,
  maxTextPreviewChars: 4_000,
  rawJsonPreviewChars: 8_000,
  websocketBackpressureBytes: 512 * 1024
} as const;

export type RenderStrategy = "standard" | "bounded" | "virtualized-recommended";

export interface PerformanceSnapshot {
  schemaVersion: typeof AGENTSCOPE_PERFORMANCE_SCHEMA_VERSION;
  generatedAt: string;
  budgets: typeof PERFORMANCE_BUDGETS;
  limits: typeof PERFORMANCE_LIMITS;
  eventBacklog: number;
  retainedEvents: number;
  estimatedEventBytes: number;
  renderStrategy: RenderStrategy;
  localState: {
    enabled: boolean;
    recentSessions: number;
    replayEvents: number;
    warnings: number;
  };
  browserStorage: {
    recentSessions: number;
    recentWorkspaces: number;
    promptHistory: number;
    commandHistory: number;
    promptDraftChars: number;
    demoFixtures: boolean;
    storageWarning: string | null;
  };
  reliability: {
    connection: string;
    activeClients: number;
    reconnectAttempts: number;
    rejectedMessages: number;
    droppedMessages: number;
  };
  warnings: string[];
}

interface PerformanceSnapshotInput {
  events: AgentScopeEvent[];
  localState: LocalStateApiSnapshot | null;
  browserStorage: BrowserStorageState;
  diagnostics: AgentScopeDiagnosticsSnapshot | null;
  storageWarning: string | null;
  now?: string;
}

export function createPerformanceSnapshot({
  events,
  localState,
  browserStorage,
  diagnostics,
  storageWarning,
  now = new Date().toISOString()
}: PerformanceSnapshotInput): PerformanceSnapshot {
  const estimatedEventBytes = estimateJsonBytes(events);
  const renderStrategy = renderStrategyForEventCount(events.length);
  const warnings = [
    ...(events.length >= PERFORMANCE_LIMITS.dashboardEvents
      ? ["Dashboard event history is at its bounded retention limit."]
      : []),
    ...(estimatedEventBytes > PERFORMANCE_BUDGETS.memoryMb * 1024 * 1024
      ? ["Estimated event memory exceeds the configured budget."]
      : []),
    ...(storageWarning ? [storageWarning] : []),
    ...((localState?.warnings ?? []).map((warning) => `Local state: ${warning}`))
  ];

  return {
    schemaVersion: AGENTSCOPE_PERFORMANCE_SCHEMA_VERSION,
    generatedAt: now,
    budgets: PERFORMANCE_BUDGETS,
    limits: PERFORMANCE_LIMITS,
    eventBacklog: events.length,
    retainedEvents: Math.min(events.length, PERFORMANCE_LIMITS.dashboardEvents),
    estimatedEventBytes,
    renderStrategy,
    localState: {
      enabled: localState?.enabled ?? false,
      recentSessions: localState?.state.recentSessions.length ?? 0,
      replayEvents: localState?.state.replayEvents.length ?? 0,
      warnings: localState?.warnings.length ?? 0
    },
    browserStorage: {
      recentSessions: browserStorage.recentSessions.length,
      recentWorkspaces: browserStorage.recentWorkspaces.length,
      promptHistory: browserStorage.promptHistory.length,
      commandHistory: browserStorage.commandHistory.length,
      promptDraftChars: browserStorage.promptDraft?.text.length ?? 0,
      demoFixtures: browserStorage.demoFixtures,
      storageWarning: storageWarning || null
    },
    reliability: {
      connection: diagnostics?.process.connection ?? "unknown",
      activeClients: diagnostics?.websocket.activeClients ?? 0,
      reconnectAttempts: diagnostics?.process.reconnectAttempts ?? 0,
      rejectedMessages: diagnostics?.websocket.rejectedMessages ?? 0,
      droppedMessages: diagnostics?.websocket.droppedMessages ?? 0
    },
    warnings
  };
}

export function appendBoundedEvents<T>(events: T[], next: T, limit: number = PERFORMANCE_LIMITS.dashboardEvents): T[] {
  return [...events, next].slice(-limit);
}

export function truncatePreviewText(value: string, limit: number = PERFORMANCE_LIMITS.maxTextPreviewChars): string {
  return value.length > limit ? `${value.slice(0, limit)}...[truncated]` : value;
}

export function renderStrategyForEventCount(count: number): RenderStrategy {
  if (count > PERFORMANCE_LIMITS.dashboardEvents) {
    return "virtualized-recommended";
  }
  if (count > PERFORMANCE_LIMITS.renderedTimelineItems) {
    return "bounded";
  }
  return "standard";
}

export function estimateJsonBytes(value: unknown): number {
  try {
    return JSON.stringify(value).length;
  } catch {
    return PERFORMANCE_LIMITS.maxTextPreviewChars;
  }
}
