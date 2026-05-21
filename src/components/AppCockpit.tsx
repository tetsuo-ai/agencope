import type { ReactNode } from "react";
import type { MemoryRuntimeEvent } from "../lib/events";
import { AppShell } from "./AppShell";
import { BackgroundTasksPanel } from "./BackgroundTasksPanel";
import { CommandPalette } from "./CommandPalette";
import { ConfigPanel } from "./ConfigPanel";
import { ConnectionRecoveryPanel } from "./ConnectionRecoveryPanel";
import { DadPanel } from "./DadPanel";
import { ErrorBoundary } from "./ErrorBoundary";
import { EventLog } from "./EventLog";
import { ExtensionPanelHost } from "./ExtensionPanelHost";
import { HeadlessLab } from "./HeadlessLab";
import { HookPluginInspector } from "./HookPluginInspector";
import { InspectorRail } from "./InspectorRail";
import { LeftRailNav } from "./LeftRailNav";
import { McpExplorer } from "./McpExplorer";
import { MemoryBrowser } from "./MemoryBrowser";
import { PerformanceDiagnosticsPanel } from "./PerformanceDiagnosticsPanel";
import { PermissionCockpit } from "./PermissionCockpit";
import type { PermissionRuleSummary } from "./PermissionPanel";
import { PlanPanel } from "./PlanPanel";
import { PromptComposer } from "./PromptComposer";
import { PromptDock } from "./PromptDock";
import { RunTimeline } from "./RunTimeline";
import { RulesInspector } from "./RulesInspector";
import { SafetyBanner } from "./SafetyBanner";
import { SandboxPanel } from "./SandboxPanel";
import { SessionControls } from "./SessionControls";
import { SessionHeader } from "./SessionHeader";
import { SessionsPanel } from "./SessionsPanel";
import { SetupDoctor } from "./SetupDoctor";
import { StatusBar } from "./StatusBar";
import { SubagentsPanel } from "./SubagentsPanel";
import { TerminalDiagnosticsPanel } from "./TerminalDiagnosticsPanel";
import { ThemeSettings } from "./ThemeSettings";
import { ThoughtPanel } from "./ThoughtPanel";
import { ToolCallTimeline } from "./ToolCallTimeline";
import type { TimelineEntry } from "./TimelineItem";
import type { DashboardState } from "../lib/dashboardState";
import type { AppActions } from "../lib/appActions";
import type { AppBrowserStateController } from "../lib/appBrowserState";
import type { AppDataSources, SafetyAuditEmitter } from "../lib/appDataSources";
import { dadUnavailable } from "../lib/featureFixtures";
import type { AgenCopeEvent } from "../lib/events";
import type { PerformanceSnapshot } from "../lib/performance";
import type { PromptTemplate } from "../lib/promptTemplates";
import type { SlashCommandDefinition } from "../lib/slashCommands";

interface AppCockpitProps {
  state: DashboardState;
  data: AppDataSources;
  browser: AppBrowserStateController;
  actions: AppActions;
  templates: PromptTemplate[];
  slashCommands: SlashCommandDefinition[];
  timelineEntries: TimelineEntry[];
  selectedTimelineEntry: TimelineEntry | null;
  memoryRuntimeEvents: MemoryRuntimeEvent[];
  performanceSnapshot: PerformanceSnapshot;
  errors: string[];
  cockpitDensity: "compact" | "comfortable";
  cockpitTheme: "light" | "dark";
  permissionRules: PermissionRuleSummary;
  recentSessionCount: number;
  savedRunCount: number;
  doctorStatus: "pending" | "loading" | "ready" | "attention";
  onReplayImport: (events: AgenCopeEvent[]) => void;
  onAudit: SafetyAuditEmitter;
}

export function AppCockpit({
  state,
  data,
  browser,
  actions,
  templates,
  slashCommands,
  timelineEntries,
  selectedTimelineEntry,
  memoryRuntimeEvents,
  performanceSnapshot,
  errors,
  cockpitDensity,
  cockpitTheme,
  permissionRules,
  recentSessionCount,
  savedRunCount,
  doctorStatus,
  onReplayImport,
  onAudit
}: AppCockpitProps) {
  return (
    <ErrorBoundary label="App shell">
      <AppShell
        density={cockpitDensity}
        theme={cockpitTheme}
        header={
          <ErrorBoundary label="System bar">
            <SessionHeader
              state={state.server}
              copied={actions.copied}
              onCopySession={actions.copySession}
            />
          </ErrorBoundary>
        }
        leftRail={
          <ErrorBoundary label="Left rail">
            <LeftRailNav
              state={state.server}
              templates={templates}
              recentSessionCount={recentSessionCount}
              recentWorkspaces={browser.browserStorageState.recentWorkspaces}
              savedRunCount={savedRunCount}
              commandCount={actions.commandItems.length}
              doctorStatus={doctorStatus}
              onNavigate={actions.navigateLeftRail}
              onRunTemplate={(template) => actions.submitPromptText(template.body, { templateId: template.id })}
            />
            <div data-panel-target="command-palette" tabIndex={-1}>
              <CommandPalette
                items={actions.commandItems}
                commandHistory={browser.browserStorageState.commandHistory}
                onCommandRun={browser.rememberCommandRun}
              />
            </div>
            <SafetyBanner state={state.server} />
            <div data-panel-target="setup-doctor" tabIndex={-1}>
              <SetupDoctor
                report={data.doctorReport}
                loading={data.doctorLoading}
                error={data.doctorError}
                onRefresh={() => void data.loadDoctor()}
              />
            </div>
            <div data-panel-target="sessions" tabIndex={-1}>
              <SessionControls
                state={state.server}
                onNewSession={() => actions.connectionRef.current?.send({ type: "resetSession" })}
                onLoadSession={actions.loadSessionFromUi}
                onCopySession={actions.copySession}
              />
              <SessionsPanel
                state={state.server}
                localState={data.localStateSnapshot}
                grokSessions={data.grokSessionsSnapshot}
                grokSessionReplay={data.grokSessionReplaySnapshot}
                loading={data.localStateLoading}
                error={data.localStateError}
                grokSessionsLoading={data.grokSessionsLoading}
                grokSessionReplayLoadingKey={data.grokSessionReplayLoadingKey}
                grokSessionsError={data.grokSessionsError}
                grokSessionReplayError={data.grokSessionReplayError}
                onRefresh={() => void data.loadLocalState()}
                onRefreshGrokSessions={() => void data.loadGrokSessions()}
                onReplayGrokSession={(session) => void data.loadGrokSessionReplay(session)}
                onGrokRewindPoint={actions.blockUnsupportedGrokRewindPoint}
                onClearHistory={() => void data.clearLocalStateHistoryFromUi()}
                onDelete={() => void data.clearLocalState()}
                onLoadSession={actions.loadSessionFromUi}
                onUnsupportedSessionAction={actions.blockUnsupportedSessionAction}
              />
            </div>
          </ErrorBoundary>
        }
        timeline={
          <ErrorBoundary label="Run timeline">
            <RunTimeline
              events={state.events}
              selectedId={selectedTimelineEntry?.id ?? null}
              query={browser.timelineQuery}
              filters={browser.timelineFilters}
              followStream={browser.followStream}
              scrollAnchorId={browser.scrollAnchorId}
              debugRaw={state.server.debugRaw}
              onSelect={actions.selectTimelineEntry}
              onQueryChange={browser.changeTimelineQuery}
              onFilterChange={browser.changeTimelineFilter}
              onFollowStreamChange={browser.changeFollowStream}
              onScrollAnchorChange={browser.changeScrollAnchor}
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
                onCopy={actions.copySelectedEvent}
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
                  onCopyToolValue={actions.copyEventExport}
                />
              </PanelBoundary>
              <PanelBoundary label="Background tasks panel">
                <BackgroundTasksPanel
                  tools={state.tools}
                  onUnsupportedAction={actions.blockUnsupportedTaskAction}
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
                        actions.connectionRef.current?.send({ type: "permission", requestId, decision });
                        onAudit(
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
                      servers={data.mcpSnapshot?.servers ?? []}
                      loading={data.mcpLoading}
                      error={data.mcpError}
                      onRefresh={() => void data.loadMcpServers()}
                      onUnsupportedAction={actions.blockUnsupportedMcpAction}
                    />
                  </PanelBoundary>
                </div>
                <PanelBoundary label="Config panel">
                  <ConfigPanel
                    snapshot={data.configOverviewSnapshot}
                    loading={data.configOverviewLoading}
                    error={data.configOverviewError}
                    onRefresh={() => void data.loadConfigOverview()}
                    onUnsupportedAction={actions.blockUnsupportedConfigAction}
                  />
                </PanelBoundary>
                <PanelBoundary label="Rules inspector panel">
                  <RulesInspector
                    rules={data.configOverviewSnapshot?.projectRules ?? []}
                    loading={data.configOverviewLoading}
                    error={data.configOverviewError}
                    onRefresh={() => void data.loadConfigOverview()}
                  />
                </PanelBoundary>
                <div data-panel-target="theme" tabIndex={-1}>
                  <PanelBoundary label="Theme settings panel">
                    <ThemeSettings
                      snapshot={data.configOverviewSnapshot}
                      loading={data.configOverviewLoading}
                      error={data.configOverviewError}
                      onRefresh={() => void data.loadConfigOverview()}
                      onSwitchTheme={(theme) => actions.blockUnsupportedConfigAction("switch-theme", theme)}
                    />
                  </PanelBoundary>
                </div>
                <div data-panel-target="terminal-setup" tabIndex={-1}>
                  <PanelBoundary label="Terminal diagnostics panel">
                    <TerminalDiagnosticsPanel
                      diagnostics={data.configOverviewSnapshot?.terminal ?? []}
                      loading={data.configOverviewLoading}
                      error={data.configOverviewError}
                      onRefresh={() => void data.loadConfigOverview()}
                    />
                  </PanelBoundary>
                </div>
                <PanelBoundary label="Headless lab panel">
                  <HeadlessLab
                    onCopyCommand={actions.copyHeadlessCommand}
                    onRunCommand={(options) => void data.runHeadlessCommand(options)}
                    onUnsupportedAction={actions.blockUnsupportedHeadlessAction}
                    runLoading={data.headlessRunLoading}
                    runError={data.headlessRunError}
                    runResult={data.headlessRunResult}
                  />
                </PanelBoundary>
                <PanelBoundary label="Performance diagnostics panel">
                  <PerformanceDiagnosticsPanel
                    snapshot={performanceSnapshot}
                    loading={data.diagnosticsLoading}
                    error={data.diagnosticsError}
                    onRefresh={() => void data.loadDiagnostics()}
                    onResetBrowserState={actions.resetBrowserState}
                  />
                </PanelBoundary>
                <PanelBoundary label="Connection recovery panel">
                  <ConnectionRecoveryPanel
                    state={state.server}
                    diagnostics={data.diagnosticsSnapshot}
                    loading={data.diagnosticsLoading}
                    error={data.diagnosticsError}
                    onRefresh={() => void data.loadDiagnostics()}
                  />
                </PanelBoundary>
                <PanelBoundary label="Sandbox panel">
                  <SandboxPanel
                    config={data.configOverviewSnapshot}
                    doctor={data.doctorReport}
                    loading={data.configOverviewLoading || data.doctorLoading}
                    error={data.configOverviewError || data.doctorError}
                    onRefresh={() => {
                      void data.loadConfigOverview();
                      void data.loadDoctor();
                    }}
                  />
                </PanelBoundary>
                <div data-panel-target="memory" tabIndex={-1}>
                  <PanelBoundary label="Memory browser panel">
                    <MemoryBrowser
                      snapshot={data.memorySnapshot}
                      loading={data.memoryLoading}
                      error={data.memoryError}
                      runtimeEvents={memoryRuntimeEvents}
                      previews={data.memoryPreviews}
                      previewLoadingId={data.memoryPreviewLoadingId}
                      previewErrors={data.memoryPreviewErrors}
                      onPreview={(item) => void data.loadMemoryPreview(item)}
                      onRefresh={() => void data.loadMemory()}
                      onUnsupportedAction={actions.blockUnsupportedMemoryAction}
                    />
                  </PanelBoundary>
                </div>
                <div data-panel-target="hooks plugins" tabIndex={-1}>
                  <PanelBoundary label="Hook/plugin inspector panel">
                    <HookPluginInspector
                      snapshot={data.hookPluginSnapshot}
                      loading={data.hookPluginLoading}
                      error={data.hookPluginError}
                      onRefresh={() => void data.loadHookPlugins()}
                      onUnsupportedAction={actions.blockUnsupportedHookPluginAction}
                    />
                  </PanelBoundary>
                </div>
                <PanelBoundary label="Subagents panel">
                  <SubagentsPanel
                    snapshot={data.skillsAgentsSnapshot}
                    tools={state.tools}
                    previews={data.skillPreviews}
                    previewLoadingId={data.skillPreviewLoadingId}
                    previewErrors={data.skillPreviewErrors}
                    loading={data.skillsAgentsLoading}
                    error={data.skillsAgentsError}
                    onRefresh={() => void data.loadSkillsAgents()}
                    onPreviewSkill={(skill) => void data.loadSkillPreview(skill)}
                    onUnsupportedAction={actions.blockUnsupportedSkillsAgentsAction}
                    onLoadSession={actions.loadSessionFromUi}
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
                    onCopyExport={actions.copyEventExport}
                    onReplayImport={onReplayImport}
                    onClearRun={actions.clearCurrentRun}
                    onAudit={onAudit}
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
                initialTemplateId={browser.browserStorageState.promptDraft?.templateId}
                initialText={browser.browserStorageState.promptDraft?.text}
                promptHistory={browser.browserStorageState.promptHistory}
                slashCommands={slashCommands}
                draftPersistenceWarning={browser.storageWarning}
                lastPrompt={actions.lastPromptText}
                onDraftChange={browser.savePromptDraft}
                onDraftClear={browser.clearPromptDraft}
                onSubmit={actions.submitPromptText}
                onCancel={() => actions.connectionRef.current?.send({ type: "cancelPrompt" })}
                onRetry={actions.retryLastPrompt}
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
