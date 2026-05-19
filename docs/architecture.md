# Architecture

AgentScope is a local React + Node app for building ACP-powered Grok Build
agent apps.

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

The browser does not spawn or control a local process. The Node bridge owns
`grok agent stdio`, speaks JSON-RPC over stdin/stdout, normalizes ACP updates,
and forwards app-safe events to the browser.

## ACP Lifecycle

The bridge follows the documented Grok Build ACP lifecycle:

1. Send `initialize`.
2. Create a session with `session/new` or load one with `session/load`.
3. Send prompts with `session/prompt`.
4. Receive `session/update` notifications.
5. Handle permission/request messages fail-closed unless the request type is
   deliberately implemented.

Source basis: `Agent Mode`, lines 1-15 and 67-108 in the local Grok docs.

## Server Modules

- `server/config.ts`: environment parsing, local-only defaults, origin checks,
  secret redaction, display-size sanitization, and read-only MCP config
  discovery from `AGENTSCOPE_MCP_SERVERS_JSON`, user/project Claude-compatible
  JSON, project `.mcp.json`, global `~/.grok/config.toml`, and project
  `.grok/config.toml`. Native Grok TOML entries preserve documented source
  priority and expose redacted source, transport, timeout, and OAuth metadata.
- `server/configOverview.ts`: read-only Grok configuration overview. It
  reports config source precedence, effective settings, auth freshness without
  reading private credential contents, model metadata, project rule discovery,
  `.grok/` feature presence, theme settings, notifications, terminal support
  for truecolor, tmux, SSH, clipboard, OSC 52, alternate screen, Zellij, Byobu,
  known terminal brands, and `TERM`, browser support defaults, and fail-closed
  mutation policies.
- `server/app.ts`: Express app construction, shared browser security headers,
  bounded JSON parsing, local-only HTTP CORS guard for browser calls to the
  bridge API, and WebSocket server ownership for shutdown.
- `server/acp/JsonRpcStream.ts`: child process ownership and JSON-RPC request,
  response, notification, timeout, cancellation, stdin backpressure, max-line,
  split-line, malformed/non-UTF-looking stdout, unknown response, stderr, and
  shutdown handling. Disposing the stream rejects pending JSON-RPC requests and
  terminates the child process.
- `server/acp/AcpClient.ts`: ACP lifecycle, sanitized stderr handling, process
  lifecycle events for spawn, ready, stderr, exit, crash, and shutdown, and
  session methods. New sessions send the documented workspace and sanitized MCP
  stdio launch descriptors, then capture ACP or configured model metadata in
  the initial AgentScope session state.
- `server/acp/normalizeUpdate.ts`: raw ACP update to AgentScope event mapping
  with redacted, size-limited raw/debug payloads, tool arguments, and sanitized
  tool output. Tool calls are classified into stable display categories and
  expose task IDs when terminal, background, scheduler, or task updates provide
  them. Documented session/update variants for messages, thoughts, tool calls,
  tool-call updates, runtime activity, plans, permission requests, errors,
  session notifications, and unknown updates normalize into typed AgentScope
  events before reaching React.
- `server/acp/ExtensionRouter.ts`: typed classifier for documented Grok
  `x.ai/*` host extension methods. It categorizes filesystem, Git, worktree,
  search, terminal, code navigation, session, conversation/history, rewind,
  compaction, auth, feedback, telemetry, and share-session requests, exposes
  method allowlists plus request/response/error schema labels, discovers
  extension support from ACP initialize capabilities, and emits audit events
  while the bridge keeps unsupported host methods fail-closed.
- `server/routes/health.ts`: health, session, local-state, Grok session
  summaries and replay, setup-doctor, MCP, config overview, memory metadata,
  hooks/plugins metadata, and skills/agents metadata endpoints.
- `server/grokSessions.ts`: read-only Grok session summary discovery for
  `~/.grok/sessions/`. It walks workspace/session directories, reads only
  bounded `summary.json` and `signals.json` metadata, computes bounded disk
  footprint stats without following symlink directories, redacts display
  fields, and never reads `updates.jsonl` or `chat_history.jsonl` for the
  summary list. Explicit replay requests use a stable opaque session key,
  rediscover the matching local session without exposing the encoded workspace
  directory, replay bounded `updates.jsonl` entries into deterministic
  AgentScope events, migrate legacy AgentScope event rows, redact replayed
  content, quarantine malformed or unsupported lines, report progress for huge
  files, surface missing/corrupt/permission warnings, derive current plan state,
  show chat-history summaries, and expose rewind points as confirm-only
  fail-closed actions.
- `server/memory.ts`: read-only Grok memory metadata inspection for
  `--experimental-memory`, `--no-memory`, `GROK_MEMORY`, `[memory]` config, and
  `~/.grok/memory/` file stats without reading memory file bodies by default;
  explicit previews are bounded, redacted, and limited to discovered memory item
  IDs. The same snapshot exposes retention, disabled-by-policy, stale-index,
  clear, export, import, and rebuild states without adding mutation endpoints.
- `server/hooksPlugins.ts`: read-only hook and plugin metadata inspection for
  global/project hook JSON, Claude-compatible settings hooks, user/project/CLI
  plugin directories, config plugin paths, installed plugins, marketplace
  sources, trust requirements, and fail-closed mutation policies without
  reading hook script bodies or running plugin code.
- `server/skillsAgents.ts`: read-only skill, agent, persona, and subagent
  settings inspection. It discovers local/repo/user/Claude-compatible/plugin/
  bundled/extra skills, respects `.gitignore` and configured ignore paths,
  parses skill frontmatter, discovers built-in/custom agents and personas, and
  exposes explicit redacted skill previews without invoking skills or spawning
  subagents.
- `server/setupDoctor.ts`: shared setup diagnostics for CLI, `/api/doctor`, and
  the React Setup Doctor panel. Reports are versioned, include remediation
  metadata, check Grok version, ACP protocol/capabilities, extension method
  mismatches, and auth presence/freshness without reading credentials, and keep
  direct Grok process probes scoped to the CLI doctor. Every current doctor
  check ID is part of the shared typed inventory and has unit, route
  integration, component/app, and Playwright evidence.
- `server/routes/httpSchemas.ts`: versioned HTTP request/response envelopes,
  request validators, and JSON body parser error handling.
- `server/release.ts`: release and compatibility metadata for health output and
  WebSocket state, including AgentScope package version, build mode, raw-debug
  state, ACP protocol version, and Grok ACP server version.
- `server/routes/websocket.ts`: local WebSocket bridge for prompt/session
  messages and streamed events. It accepts a stable local `clientId` query
  parameter so browser reconnects keep the same prompt event target, emits a
  running state snapshot immediately after prompt submission, and uses the shared validators in
  `src/lib/events.ts` so unsupported message or event schema versions fail
  closed before reaching React panels, and it applies the shared WebSocket
  payload cap from `src/lib/security.ts`. It also updates bounded runtime
  diagnostics for active clients, rejected client messages, and dropped sends.
- `server/runtime.ts`: server state, session lifecycle, restart/reconnect
  lifecycle events, active prompt shutdown cancellation, background poller
  cleanup, and event broadcast.
  Runtime fanout assigns monotonic event sequence numbers, preserves ACP source
  metadata, attaches command correlation IDs, and keeps target-client events
  scoped to the matching WebSocket connection. Session state includes the
  configured workspace, session ID, created timestamp, loaded-from-env flag, and
  active model metadata. Prompt lifecycle policy rejects duplicate submissions
  while running, allows one in-flight prompt, exposes `cancelPrompt` for stop
  actions, records complete/error prompt state, emits bounded redacted
  `UserPromptEvent` entries for submitted prompts, emits `PromptResultEvent`
  for final ACP prompt results, cancellations, and failures, and publishes the
  queue policy in state so reconnect and retry behavior stay visible.
  `runtime.diagnostics()` exposes versioned process, WebSocket, HTTP, and
  local-state counters through `/api/diagnostics` and health output.
- `server/localState.ts`: optional `.agentscope/state.json` persistence for
  redacted replay metadata and recent sessions. It owns schema migrations,
  retention limits, derived workspace session indexes, workspace-scoped privacy
  metadata, corrupt-state backups, JSON export, clear-history, and deletion of
  only the workspace `.agentscope/` directory.
- `src/lib/localState.ts`: browser-side validator and local API client for
  `/api/local-state` and `/api/local-state/history`. It rejects unsupported
  response schemas before recent sessions, session indexes, privacy metadata,
  replay counts, warnings, refresh, clear-history, delete, or load controls
  reach the React panel.
- `src/lib/grokSessions.ts`: browser-side validator and local API client for
  `/api/grok-sessions` and `/api/grok-sessions/replay`. It rejects unsupported
  schemas before Grok session titles, workspaces, model names, timestamps,
  parent IDs, counts, token usage, disk footprint, replay events, chat history,
  plan state, rewind points, progress, quarantine rows, warnings, filters, load
  controls, or replay controls reach React.
- `src/lib/mcp.ts`: browser-side validator and local API client for `/api/mcp`.
  It rejects unsupported response schemas, malformed servers, invalid transport
  or status values, malformed timeout/OAuth metadata, and malformed
  env/header/env-expansion/tool schema/resource/prompt/capability metadata
  before MCP config reaches React panels.
- `src/lib/configOverview.ts`: browser-side validator and local API client for
  `/api/config-overview`. It rejects unsupported response schemas, malformed
  source/effective-setting/auth/model/rule/feature/theme/notification/terminal
  metadata, and unsupported action policies before configuration metadata
  reaches React panels.
- `src/lib/memory.ts`: browser-side validator and local API client for
  `/api/memory` and `/api/memory/preview`. It rejects unsupported response
  schemas, malformed settings/state metadata, malformed metadata items,
  malformed previews, and unsupported open/edit/delete/action policies before
  memory metadata reaches React panels.
- `src/lib/hooksPlugins.ts`: browser-side validator and local API client for
  `/api/hooks-plugins`. It rejects unsupported response schemas, malformed
  hooks, plugins, marketplace sources, settings, warnings, and unsupported
  action policies before hook/plugin metadata reaches React panels.
- `src/lib/skillsAgents.ts`: browser-side validator and local API client for
  `/api/skills-agents` and `/api/skills-agents/skill-preview`. It rejects
  unsupported response schemas, malformed skills, agents, personas, settings,
  warnings, preview payloads, and action policies before React renders skill or
  subagent metadata.
- `src/lib/browserStorage.ts`: schema-versioned browser storage for prompt
  drafts, prompt history, command history, recent workspaces, UI preferences,
  selected panel command targets, timeline controls, demo fixture state, and
  recent session IDs. It migrates v1 browser state to timeline defaults, migrates
  v2 state to v3 history/workspace defaults, maps legacy `mcp` panel state to
  `mcps`, and rejects unsupported versions, malformed payloads, secret-looking
  drafts/history, oversized drafts/history, and unusable browser storage before
  values reach React state. The prompt dock pairs that policy with autosave,
  prompt-history reload, clear, restore, and large-paste truncation controls.
- `src/lib/commandRegistry.ts`: typed command registry for the command palette.
  It keeps core app commands reusable and lets forks register additional
  commands with duplicate-ID conflict handling rather than wiring command
  metadata directly into React shell code.
- `src/lib/timeline.ts`: bounded timeline-control policy for search text,
  category filters, follow-stream state, selected entries, scroll anchors, and
  event-type-to-filter mapping.
- `src/lib/backgroundTasks.ts`: groups normalized terminal, background,
  scheduler, and task tool events into queue summaries without reading raw ACP
  payloads.
- `src/lib/headlessLab.ts`: versioned browser-side command-builder, run
  response validator, and output parser for documented `grok -p` automation. It
  produces structured args, shell previews, yolo/confirmation warnings,
  CI/session examples, and parsers for plain, JSON, and streaming-JSON output
  without accepting arbitrary shell text.
- `server/headlessRun.ts`: validates structured Headless Lab run requests,
  limits browser-started execution to read-risk `run-safe` commands in the
  configured workspace, blocks write/execute/yolo/cross-workspace requests
  before spawn, and summarizes redacted output, nonzero exits, and timeouts.
- `src/lib/observability.ts`: versioned event-log, diagnostics, transcript,
  replay-bundle, import/replay, static replay, deterministic fixture, and
  redaction helpers. It omits raw payloads from exports by default, redacts
  secret-looking values, bounds exported events, validates replay bundles
  against the current event schema and shared replay import byte limit, migrates
  legacy replay bundles and markdown transcripts into current envelopes, returns
  replayable event copies, and produces local static replay HTML without network
  calls.
- `src/lib/performance.ts`: versioned performance and reliability budget
  contract for dashboard retention, timeline render strategy, preview
  truncation, estimated event memory, local/browser state counters, and
  `/api/diagnostics` reliability counters.
- `src/lib/extensions.tsx`: typed fork extension API for panels, prompt
  templates, event handlers, and custom timeline renderers. The API exposes a
  version, capability negotiation, duplicate-registration conflict results,
  priority ordering, and deprecation warnings so forks can evolve without
  touching ACP transport code.
- `src/lib/security.ts`: shared browser hardening and privacy contract for
  security schema version, HTTP/WebSocket/replay byte limits, content security
  policy headers, byte counting, and safety-audit risk classification.
- `src/lib/setupDoctor.ts`: shared browser/server setup doctor report types,
  typed doctor check ID inventory, and `AGENTSCOPE_DOCTOR_SCHEMA_VERSION`.

## Frontend Modules

- `src/App.tsx`: composes the cockpit, owns the browser WebSocket connection,
  runs setup-doctor, local-state, MCP, config overview, memory, hooks/plugins,
  and skills/agents refreshes, stores safe browser draft/session/timeline
  metadata, displays release/compatibility metadata, fetches versioned
  diagnostics, restores the last safe browser-stored session when reconnecting
  without an active server session, and wires prompt, session, permission,
  safety-audit, inspector-copy, event-export, timeline-control,
  browser-state-reset, and command-palette actions.
- `src/components/AppShell.tsx`: provides the top system bar, left setup rail,
  center run stage, responsive inspector drawer/sheet, sticky prompt dock, and
  status row. Desktop uses three panes; tablet collapses the left rail to icon
  navigation and exposes the inspector as a side drawer; mobile orders the
  timeline first, then secondary navigation/panels, then a full-width inspector
  sheet with the prompt dock sticky at the bottom.
- `src/components/RunTimeline.tsx` and `TimelineItem.tsx`: convert normalized
  AgentScope events into bounded timeline entries for the latest run activity
  with search, category filters, submitted user prompts, assistant messages,
  thoughts, tool calls, plans, permissions, file changes, terminal tasks,
  background tasks, MCP calls, memory events, hooks, plugin events, session
  events, errors, follow-stream controls, and scroll anchor restoration.
- `src/components/InspectorRail.tsx`: owns the selected-event rail layout and
  delegates detail rendering to `EventInspector`.
- `src/components/EventInspector.tsx`: renders the selected timeline item's
  summary, audit metadata, related events, copy action, redacted event JSON, and
  raw JSON only when debug mode is explicitly enabled. It delegates attached
  file diff metadata to `DiffViewer` when normalized events carry it.
- `src/components/DiffViewer.tsx`: renders file change status, additions,
  deletions, and bounded diff previews for selected event payloads that already
  contain diff metadata.
- `src/components/PromptDock.tsx`: keeps the prompt composer anchored with
  visible local/raw/yolo/stop-retry safety state.
- `src/components/PromptComposer.tsx`: renders prompt templates, slash command
  suggestions, plan-first and safety-profile controls, send, stop, retry, and
  load-plan actions. `Ctrl+Enter` submits the focused prompt, `/` focuses an
  empty prompt into slash-command autocomplete, and `Esc` closes the command
  palette dialog through the palette boundary. The prompt safety preview shows
  workspace, bind mode, raw-debug/yolo state, likely risk, and whether
  read-only mode is guidance rather than an enforced policy. Text-only `@file`
  reference insertion prepares the prompt surface for future ACP attachments
  without adding a file read or upload API; placeholder attachment messages
  fail closed until a safe upload/read contract exists.
- `src/lib/slashCommands.ts`: versioned local slash-command contract for
  prompt-dock suggestions, command routing, argument validation, and
  fail-closed unsupported command errors before text is sent to Grok. Built-in
  and skill command suggestions include argument hints, sources, conflict
  warnings, and qualified skill names such as `/local:name` and `/user:name`.
- Panel commands such as `/theme`, `/mcps`, `/hooks`, `/plugins`, `/memory`,
  `/plan`, and `/terminal-setup` focus the corresponding cockpit panel from the
  command palette or prompt parser without invoking Grok.
- `src/components/CommandPalette.tsx`: exposes keyboard and mouse command
  paths for session, setup, copy, and discovered user-invocable skill actions;
  the palette is a labelled modal dialog with a close button, arrow-key command
  navigation, and a bounded tab loop. Skill invocation stays fail-closed and
  auditable until Grok exposes a safe control surface.
- `src/components/EventLog.tsx`: renders searchable normalized event metadata
  as focusable rows with arrow-key navigation and row-level JSON copy alongside
  transcript/replay export controls.
- `src/components/SessionControls.tsx`, `src/components/SessionBrowser.tsx`,
  and `src/components/GrokSessionBrowser.tsx`: keep session load/replay actions
  keyboard-native and expose unique accessible names that include the target
  session ID.
- All source-level click handlers are kept on native buttons so mouse actions
  retain browser keyboard activation semantics; `tests/contract/keyboardPaths.test.ts`
  fails if a new non-native `onClick` surface appears.
- `src/components/PermissionPanel.tsx`: renders permission requests, risk
  labels, fail-closed decision controls, raw details when debug mode is enabled,
  and redacted CLI `--allow`/`--deny` rules from config overview metadata.
- `src/components/PermissionCockpit.tsx`: owns the top-level permission cockpit
  surface and composes the permission request/rule panel.
- `src/components/SandboxPanel.tsx`: renders metadata-only sandbox profile,
  redacted `.grok/sandbox.toml` profile fields, sensitive path and network
  summaries, platform support, sandbox availability, and aggregate sandbox
  event-log status from config overview and setup-doctor checks.
- `src/components/SessionsPanel.tsx`: renders the active workspace, current
  session, explicit worktree note, `GrokSessionBrowser` summaries,
  `SessionBrowser` rows, and the `LocalStateManager` status/control surface.
- `src/components/GrokSessionBrowser.tsx`: renders bounded Grok session
  summaries across workspaces with workspace/title/model/date/status/parent
  filters, visible warnings, load/replay controls, and metadata for timestamps,
  message count, turn count, token usage, parent session, and disk footprint.
  Replay details show progress, quarantined rows, chat history, plan state, and
  confirm-only rewind points.
- `src/components/SessionBrowser.tsx`: renders bounded recent-session rows with
  workspace/model/timestamp metadata, explicit load controls, and fail-closed
  share/rename controls until Grok exposes safe session extension methods.
- `src/components/LocalStateManager.tsx`: renders local-state status, replay
  event counts, retention summaries, workspace privacy scope, session-index
  summaries, warnings, refresh, confirm-only clear-history, and safe delete
  controls for workspace `.agentscope/` metadata.
- `src/components/ErrorBoundary.tsx`: contains failures in the app shell,
  system bar, rails, timeline, inspector, prompt dock, status areas, individual
  panels, and extension-rendered content so one bad surface cannot blank the app.
- `src/components/ExtensionPanelHost.tsx`: renders registered extension panels
  behind per-panel error boundaries.
- `src/components/EventLog.tsx`: remains the advanced/debug event table rather
  than the primary run surface. It renders searchable normalized events with
  timestamps, durations, sequence/source/correlation metadata, severity filters,
  raw-debug details only when enabled, and delegates transcript/replay/static
  HTML export and replay import controls to `ExportDialog`.
- `src/components/ExportDialog.tsx`: renders versioned redacted Markdown
  transcript, JSON replay bundle, static replay HTML copy actions, safety-audit
  callbacks for export/import activity, and replay-bundle import validation
  before rendering.
- `src/components/PerformanceDiagnosticsPanel.tsx`: renders shared budget and
  retention state, estimated event memory, local-state and browser-storage
  counters, WebSocket reliability counters, diagnostics refresh, warnings, and
  a browser-state reset control.
- `src/components/ConnectionRecoveryPanel.tsx`: renders connection state,
  prompt/session status, reconnect attempts, active clients, rejected/dropped
  WebSocket counters, last errors, and diagnostics refresh controls.
- `src/components/BackgroundTasksPanel.tsx`: renders active and completed
  terminal/background/scheduler task summaries from normalized tool events,
  including event counts, task IDs, foreground/background lifecycle state,
  output-poll history, next fire times, scheduler list/delete fail-closed
  controls, kill confirmations, and sanitized output previews.
- `src/components/McpExplorer.tsx`: renders the browser-validated MCP snapshot
  with loading, empty, refresh, error, source, transport, status, redacted
  env/header counts, env-expansion status, timeout, OAuth, tool schema,
  resource, prompt, capability, and tool summary states. Live enable, disable,
  status refresh, and tool-use controls dispatch fail-closed errors instead of
  executing MCP actions.
- `src/components/ConfigPanel.tsx`: renders the browser-validated config
  overview snapshot with loading/error/empty/search states, config source
  precedence, effective settings, auth freshness and methods, model catalog,
  project rules, `.grok/` feature presence, themes, notifications, terminal
  support, browser support defaults, and fail-closed model/theme controls.
- `src/components/RulesInspector.tsx`: renders project rule discovery metadata,
  precedence, token/byte counts, ignored/truncated states, and source paths
  without showing rule file bodies.
- `src/components/TerminalDiagnosticsPanel.tsx`: renders validated terminal
  support metadata for truecolor, tmux, SSH, clipboard, OSC 52, alternate
  screen, Zellij, Byobu, detected terminal brands, and `TERM`.
- `src/components/ThemeSettings.tsx`: renders active, built-in, custom-web,
  compact, density, reduced-motion, and syntax-style metadata from the
  browser-validated config overview, with fail-closed theme switch controls.
- `src/components/HeadlessLab.tsx`: renders a structured `grok -p` command
  builder with copy-only, dry-run, and read-risk `run-safe` modes,
  output-format previews, session ID extraction, CI/pre-commit examples, tool
  filters, allow/deny rules, yolo warnings, safe run results, and fail-closed
  unsafe browser-started execution.
- `server/acp/AcpClient.ts`: strips UI-only MCP metadata before `session/new`
  and sends only Grok-compatible stdio launch descriptors so source paths,
  status labels, transport summaries, and fail-closed action state do not leak
  across the ACP wire boundary. Active model metadata comes from ACP session
  results, `--model`, `GROK_MODEL`, user Grok config, or the `grok-build`
  fallback and remains in AgentScope session state rather than adding
  undocumented ACP request fields.
- `src/components/MemoryBrowser.tsx`: renders the browser-validated memory
  metadata snapshot with enabled/disabled/unknown state, source settings,
  watcher state, runtime memory status, first-turn injection and
  post-compaction search events, `/flush` and `/dream` output paths,
  metadata-only search results with source/score/recency/snippet,
  global/workspace/session/index file metadata, stale warnings, redacted labels,
  malformed session-log metadata warnings, explicit bounded redacted previews,
  loading/error/empty states, explicit open/edit/delete operation states, and
  confirmed fail-closed edit/delete controls.
- `src/components/HookPluginInspector.tsx`: renders the browser-validated
  hooks/plugins snapshot with plugin trust, enablement, component summaries,
  conflicts, marketplace source labels, hook source/transport/status/result
  metadata, explicit marketplace unavailable/offline/duplicate/untrusted/version
  mismatch/update-conflict states, failure-policy metadata, documented
  stdin/stdout/exit-code behavior, fail-open error policy, reload/trust state,
  loading/error/empty/search states, and fail-closed hook/plugin mutation
  controls, including plugin reload/install/update/uninstall/trust actions.
- Hook annotations from ACP tool-call updates are normalized onto
  `ToolCallEvent.annotations`, redacted with the same event redaction path as
  tool output, and rendered as timeline badges with source, label, decision, and
  compact output text.
- Hook error updates normalize to `HookFailureEvent` with `status:
  "fail-open"` and `failOpen: true`, keeping them in the hooks timeline filter
  and out of permission approval state.
- `src/components/LeftRailNav.tsx`: renders workspace and session summary,
  primary cockpit navigation, prompt template launchers, saved-run counts,
  command palette access, and setup doctor status without reading local files
  from the browser.
- `src/components/DadPanel.tsx`: renders the optional DAD surface with install
  status, doctor checks, `/dad` commands, modes, runtime data, event traces,
  evidence gates, pause/resume/repair/stop control policy, safety boundaries,
  validation notes, and unavailable/fail-closed states from static feature
  metadata.
- `src/components/SubagentsPanel.tsx`: renders the browser-validated
  skills/agents snapshot with skill priority/conflict/source metadata, explicit
  redacted previews, built-in/custom agents, personas, subagent settings, task
  parent/child lineage, depth and missing-persona warnings, child-session load
  affordances, and fail-closed skill/spawn/worktree controls.

## Failure Modes

- Missing Grok binary: surfaced as a recoverable setup error.
- Missing local auth: surfaced as an authentication/setup error.
- Unsafe local setup: surfaced in `npm run doctor`, `/api/doctor`, and the
  persistent Setup Doctor panel with remediation text. The CLI doctor checks
  `grok --version`, `grok agent stdio` startup, ACP protocol/capabilities,
  extension method mismatches, Vite and bridge ports, package/lockfile
  integrity, browser/Playwright readiness, sandbox status, stale auth, and
  unsafe env values. `/api/doctor` reuses
  runtime ACP metadata and does not spawn an additional Grok process.
- Malformed, split, oversized, or non-UTF-looking JSON-RPC stdout: emitted as a
  stream error or buffered until complete without crashing the process.
- Grok process exit: pending requests reject and the UI receives disconnected
  state.
- Server shutdown: WebSockets close with a service-restart code, HTTP stops
  accepting new work, active prompts are cancelled, pending JSON-RPC requests
  reject, background pollers are cleared, and the Grok child process is
  terminated.
- Unknown host request: blocked and rendered as unsupported permission/request
  state with a typed permission operation, fail-closed scope support, and
  unsupported-request audit metadata.
- Permission scope support: current ACP approve/deny decisions are one-time.
  Session-scoped, workspace-scoped, time-bounded, and policy-edit controls stay
  visibly blocked until Grok exposes a safe permission policy mutation contract.

## Session Lifecycle

AgentScope creates a fresh session by default. `AGENTSCOPE_SESSION_ID` loads an
existing session on startup, and the UI can load another session ID through the
WebSocket bridge.

The ACP `initialize` result is retained in runtime state and health output as
protocol version, server info, capability flags, and compatibility warnings.

Session persistence is owned by Grok Build. The browser keeps a bounded recent
session list in versioned local storage so forks can build local navigation
without server-side persistence. Secret-like or malformed stored values are
dropped during normalization.

When `AGENTSCOPE_ENABLE_LOCAL_STATE=1`, AgentScope writes
`.agentscope/state.json` under the active workspace. That file stores schema
version `2`, retention policy, a derived workspace session index, workspace
privacy metadata, redacted replay event metadata, and recent ACP sessions.
Schema versions `0` and `1` are migrated, unsupported versions reset to
defaults, corrupt files are copied to `.agentscope/backups/` before reset,
`DELETE /api/local-state/history` clears recent sessions and replay metadata
while preserving backups, and `DELETE /api/local-state` removes only the
workspace `.agentscope/` directory.
