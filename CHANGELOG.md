# Changelog

All notable changes to AgenCope will be documented in this file.

## Unreleased

- Added the AgenCope project foundation, ACP bridge, dashboard panels, docs,
  tests, and mocked demo smoke path.
- Fixed real Grok ACP streaming compatibility for unknown JSON-RPC responses,
  documented `sessionUpdate` payloads, and long-running prompt turns.
- Added backend integration coverage with a fake Grok stdio fixture, app-level
  React coverage, stricter Playwright e2e checks, coverage thresholds,
  `test:all`, and a local `test:real-grok` gate.
- Added runtime failure-mode coverage, validation contract checks, desktop and
  mobile browser e2e coverage, raw-debug browser coverage, and port-conflict
  regression tests.
- Added deterministic mock Grok all-event/error fixture coverage and an
  exhaustive replay fixture check for every normalized AgenCope event type.
- Expanded the real Grok smoke gate to cover setup, prompt streaming,
  permission decisions, session load, reconnect, MCP status, memory state
  probes, and fail-closed unsupported browser requests.
- Tightened permission-decision handling so unknown request IDs are audited
  locally without writing stray JSON-RPC responses to Grok.
- Added an executable documented Grok extension method contract so every
  `x.ai/*` host extension remains classified, schema-labelled, documented, and
  fail-closed until AgenCope owns a safe implementation.
- Added executable TODO, Grok-doc, E2E coverage, schema, docs, and setup doctor
  contract gates for the completion system.
- Added CI completion evidence that keeps the hosted workflow aligned with the
  local `test:all` gate and production dependency audit.
- Tightened the TODO completion contract so each section must document required
  edge cases, category-specific manual verification, and fail completion on
  fixture-only evidence or TODO/FIXME comments in required implementation files.
- Added a surface-state contract for every user-visible component, covering
  loading, empty, success, error, disconnected, denied, unsupported, and
  raw-debug-off states.
- Added a dedicated left rail navigator for workspace/session state, prompt
  templates, command palette, saved runs, setup doctor, and primary navigation.
- Added a bounded `user_prompt` event and expanded the center run timeline to
  cover prompt, message, thought, tool, plan, permission, file, terminal,
  background, MCP, memory, hook, plugin, session, and error activity.
- Added typed permission operation and scope-support metadata, deny-precedence
  display, and a blocked policy editor for allow/deny rules until Grok exposes
  a safe mutation contract.
- Added responsive cockpit breakpoints for tablet collapsed navigation,
  inspector drawer behavior, mobile timeline-first ordering, secondary mobile
  panels, a full-width inspector sheet, and compact sticky prompt dock.
- Reskinned the cockpit with AgenC brand assets, Space Grotesk and Geist Mono
  fonts, electric-purple/warm-orange tokens, glow elevation, sectioned timeline
  cards, a viewport-level command palette, and refreshed visual baselines.
- Added one-shot browser reconnect restoration for the last safe stored session
  when the server reconnects without an active session.
- Added heading-level Grok documentation inventory snapshots and feature matrix
  validation, plus a CI snapshot freshness check for vendored Grok docs.
- Tightened Grok documentation coverage so local source hash drift, heading
  additions/removals, and generic UI/server mappings fail the coverage gate.
- Added versioned WebSocket message and AgenCope event envelopes with shared
  client/server boundary validators.
- Added explicit event, replay bundle, and markdown transcript migration helpers
  so legacy replay/export data upgrades into current AgenCope schemas.
- Added a typed frontend command registry and versioned extension API with
  capability negotiation, duplicate-registration conflicts, deprecation
  warnings, and custom timeline renderer registration.
- Added runtime event sequence/source metadata, command correlation IDs, and
  target-client WebSocket event routing.
- Added versioned HTTP route envelopes and fail-closed load-session request
  validation for malformed, oversized, unknown-field, and unsupported-version
  bodies.
- Added JSON-RPC transport cancellation, max-line protection, and stdin
  backpressure queuing, with regression coverage for split stdout lines,
  non-UTF-looking output, duplicate IDs, late responses, unknown responses, and
  spawn errors.
- Added persisted ACP initialize negotiation metadata with protocol, server,
  capability, and compatibility-warning state.
- Added ACP `session/new` setup metadata coverage so new sessions preserve
  workspace, sanitized MCP launch descriptors, active model metadata, and
  initial session state through runtime, WebSocket, and UI boundaries.
- Added typed `session/prompt` text parts, placeholder attachment rejection,
  immediate running-state snapshots, final `prompt_result` events, debug-gated
  prompt results, best-effort JSON-RPC cancellation notifications, and stable
  WebSocket client IDs for reconnecting to in-flight prompt streams.
- Added explicit prompt queue policy state for reject-while-running behavior,
  one in-flight prompt, manual retry, and active-state restore after reconnect.
- Added normalization for session/update tool-call updates, permission request
  updates, error updates, session notifications, x.ai/session_notification, and
  unknown update session metadata.
- Added runtime activity normalization for file changes, diffs, terminal and
  background tasks, MCP, hooks, plugins, subagents, model changes, compaction,
  rewind, sharing, and telemetry/status updates.
- Added a typed Grok `x.ai/*` extension router that classifies documented host
  method categories while keeping unsupported extension requests fail-closed.
- Added extension router capability discovery, method allowlists, schema
  labels, and blocked-extension audit events.
- Added prompt duplicate-submit prevention and `cancelPrompt` stop handling
  across the browser, WebSocket route, runtime, and ACP request layer.
- Added versioned local slash-command parsing with prompt-dock suggestions,
  local routing for `/new`, `/load`, `/doctor`, `/copy-session`, and `/stop`,
  plus visible fail-closed errors for unsupported commands.
- Tightened the permission panel so unsupported host requests render as blocked
  with no approve or deny action path.
- Added display sanitization for raw debug payloads and normalized tool
  arguments with redaction, size limits, and truncation metadata.
- Added process lifecycle events for Grok spawn, ready, stderr, exit, crash,
  reconnect, restart, and shutdown transitions with sanitized stderr display.
- Added graceful SIGINT/SIGTERM shutdown for HTTP, WebSockets, runtime prompt
  cancellation, pending JSON-RPC rejection, background poller cleanup, and Grok
  child process disposal.
- Added Setup Doctor compatibility checks for stale Grok versions, ACP protocol
  and required capability gaps, and Grok extension method mismatches.
- Reconciled completed ACP runtime TODO coverage for initialize negotiation,
  session load recovery, raw-debug gating, redaction/truncation, fail-closed
  unsupported host requests, multi-client routing, and real-Grok lifecycle
  smoke tests.
- Added schema-versioned browser storage for safe prompt drafts, UI
  preferences, selected panel state, demo fixture state, and recent sessions.
- Added optional schema-versioned `.agencope/` local state with redacted replay
  metadata, retention limits, legacy migration, corruption backups, export, and
  safe deletion through the local API.
- Added a validated browser local-state client plus Sessions panel controls for
  local-state refresh, safe deletion, replay counts, warnings, and loading
  persisted recent sessions.
- Added local-state session indexing, workspace-scoped privacy metadata, and a
  confirm-only clear-history flow that removes recent sessions/replay metadata
  without deleting `.agencope/backups/`.
- Added read-only Grok session summary discovery from `~/.grok/sessions/`,
  browser-validated `/api/grok-sessions` loading, cross-workspace filters, and
  Sessions panel metadata for titles, models, timestamps, parent sessions,
  message/turn counts, token usage, warnings, and disk footprint.
- Added explicit Grok session replay from bounded `updates.jsonl` with opaque
  session keys, deterministic timeline event IDs, legacy event migration,
  redaction, malformed-entry quarantine, huge-file progress, chat history,
  plan state, compaction checkpoint rendering, recoverable corruption warnings,
  and confirm-only fail-closed rewind points.
- Added a versioned Setup Doctor contract shared by `npm run doctor`,
  `/api/doctor`, and the React panel, with remediation metadata for Grok,
  workspace, safety, MCP, local-state, platform, Playwright, and validation
  prerequisites.
- Expanded Setup Doctor coverage for npm/package integrity, filesystem
  permissions, disk space, Grok version and ACP startup, auth freshness,
  unsafe host/env values, sandbox readiness, browser support, Playwright
  browser cache, Vite port conflicts, and non-spawning UI refresh behavior.
- Added a typed Setup Doctor check inventory with unit, route integration,
  component/app, and Playwright coverage for every doctor outcome.
- Reconciled completed Setup Doctor TODO coverage for the CLI JSON report,
  persistent React diagnostics surface, local prerequisite checks, safe
  remediation text, auth/privacy checks, port conflict checks, envrc detection,
  unsafe config detection, and CI-facing output.
- Added the timeline-first cockpit shell with a left setup rail, center run
  timeline, right inspector rail, sticky prompt dock, command palette, app-level
  error boundaries, per-panel containment, and extension UI containment.
- Expanded the cockpit inspector and prompt dock with related/audit metadata,
  redacted selected-event JSON, prompt mode controls, plan loading, and retry.
- Reconciled completed Core UI Component TODO coverage for the implemented
  cockpit timeline, inspector rail, event inspector, prompt dock, command
  palette, diff viewer, setup doctor, diagnostics, connection recovery, MCP,
  memory, hook/plugin, background task, session browser, local-state manager,
  permission cockpit, sandbox panel, rules inspector, subagent, config,
  headless, export dialog, and event-log panels.
- Reconciled completed Interaction Model TODO coverage for timeline selection,
  filters, search, follow-scroll behavior, prompt and panel state persistence,
  transcript export, stop, and retry.
- Added a keyboard-path contract that keeps source-level click handlers on
  native buttons so mouse actions remain keyboard-activatable.
- Reconciled completed Sessions And Replay TODO coverage for ACP session load
  by ID, browser load-session failure states, subagent child-session links, and
  fail-closed session share/rename controls.
- Added an executable session lifecycle completion contract covering session
  create, load, inspect, replay, export, and reconnect-recovery evidence across
  runtime, routes, browser UI, docs, and tests.
- Added an executable product-surface completion contract for permissions,
  sandbox, yolo, raw debug, MCP, hooks, plugins, memory, subagents, background
  tasks, terminal diagnostics, config, auth, rules, themes, and DAD.
- Added an executable quality completion contract for performance, reliability,
  privacy, security, data retention, release, dependency, and compatibility
  evidence across implementation, tests, docs, matrices, and CI.
- Added missing test-repair and docs-update prompt templates and reconciled
  completed prompt/slash-command TODO coverage for backend routing,
  unsupported commands, multiline prompts, `/btw` fail-closed behavior,
  built-in plus skill command palette entries, slash autocomplete metadata,
  qualified skill commands, panel-opening slash actions, text-only `@file`
  references, prompt safety preview, draft clear/restore, large-paste handling,
  and command tests.
- Reconciled completed Permissions, Safety, And Sandbox TODO coverage for
  supported permission decisions, unsupported request fail-closed handling,
  permission/safety audit events, redacted permission audit exports with
  correlation IDs, redacted CLI allow/deny rule display, yolo warnings,
  yolo-off defaults, and redacted sandbox profile/event-log summaries.
- Reconciled completed Tools, Terminal, Background Tasks, And Scheduler TODO
  coverage for normalized tool events, sanitized tool output, task IDs, the
  background/scheduler queue pane, and dedicated terminal diagnostics for
  truecolor, tmux, SSH, clipboard, OSC 52, alternate screen, Zellij, Byobu, and
  known terminal brands.
- Added distinct tool cards, file/diff/git/apply-patch detail rendering,
  command output preview/expanded/inspector tabs, foreground command lifecycle
  tags, background output-poll history, confirmed kill controls, monitor and
  volume-stop runtime events, `/loop` tasks, and fail-closed scheduler
  list/delete controls.
- Reconciled completed MCP Explorer TODO coverage for config discovery,
  source priority, redaction, transports, OAuth, tool/resource/prompt/schema
  display, safe validation, fail-closed live controls, and malformed-config
  tests.
- Added explicit MCP `search_tool` and `use_tool` normalization plus
  timeline, inspector, and tools-panel coverage.
- Reconciled completed Skills, Agents, Subagents, And Personas TODO coverage
  for skill discovery, priority, metadata rendering, redacted previews,
  bundled/plugin skills, roles, personas, subagent task lineage, depth warnings,
  child sessions, worktree fail-closed controls, and coverage tests.
- Reconciled completed Hooks, Plugins, Marketplace, And DAD TODO coverage for
  hook discovery, trust requirements, fail-closed hook/plugin actions, and
  plugin discovery from project/user/CLI/extra/marketplace sources.
- Added complete Hooks & Plugins display coverage for hook event/matcher/type,
  target, timeout, source, enablement, status/result fallback, and plugin
  name/version/scope/description/components/conflicts/trust/source metadata.
- Rendered redacted hook annotations on tool-call timeline entries, including
  hook label, decision/status, and compact output text.
- Added hook runtime-policy metadata for stdin envelopes, stdout decisions,
  exit-code behavior, fail-open errors, reload state, and trust state without
  exposing hook environment values.
- Normalized hook runtime errors as redacted `hook_failure` events with
  `fail-open` status so they do not appear as permission approvals.
- Added the plugin reload action to the Hooks & Plugins fail-closed control
  surface alongside install, update, uninstall, trust, and untrust.
- Added marketplace state metadata for unavailable/offline sources, duplicate
  plugins, unsigned or untrusted executable components, version mismatches, and
  update conflicts.
- Expanded the optional DAD panel with install status, doctor checks, `/dad`
  commands, modes, runtime data, event traces, evidence gates, fail-closed
  pause/resume/repair/stop controls, safety boundaries, validation, and
  unavailable/available state coverage.
- Reconciled completed Memory Browser TODO coverage for force-disabled states,
  redacted global/workspace/session metadata, and no automatic memory previews.
- Added metadata-only memory staleness detection and UI warnings without
  reading memory file contents.
- Rendered memory file watcher state from the browser-validated memory settings
  snapshot.
- Added metadata-only memory search result rows with source, score, recency, and
  snippets derived from memory metadata rather than file contents.
- Added normalized memory runtime events for enablement, first-turn injection,
  post-compaction search, `/flush`, and `/dream` output paths.
- Added explicit bounded redacted previews for discovered memory file metadata
  items without adding arbitrary file-read endpoints.
- Added malformed memory session-log metadata warnings and explicit delete
  confirmation coverage.
- Added Memory Browser retention, disabled-by-policy, stale-index rebuild,
  clear, metadata-only export, and import operation states while keeping unsafe
  controls fail-closed.
- Added explicit Memory Browser open/edit/delete action states: open uses the
  redacted preview path, and edit/delete require confirmation before blocked
  safety-audited failures.
- Added Headless Lab `run-safe` execution through `/api/headless/run` for
  structured read-risk `grok -p` commands in the configured workspace, with
  fail-closed validation for malformed, write/execute-capable, yolo, and
  cross-workspace requests.
- Reconciled completed Configuration, Auth, Models, Rules, And Themes TODO
  coverage for read-only precedence, redaction, auth metadata, model catalog,
  project rules, dedicated rules inspection, `.grok/` features, themes,
  dedicated theme settings, notifications, terminal support, browser settings,
  fail-closed model/theme controls, and coverage tests.
- Reconciled completed Headless Lab And Automation TODO coverage for the
  structured command builder, plain/JSON/streaming output display, session and
  CI examples, tool/permission controls, yolo warnings, copy/dry-run modes,
  safe read-risk `run-safe` execution, confirmation state, and
  parser/component/server tests.
- Reconciled completed Observability, Debugging, And Export TODO coverage for
  searchable normalized logs, raw-debug gating, redaction tests, diagnostics,
  bounded retention, Markdown and JSON exports, versioned import validation,
  replay import into the live timeline, static replay HTML, and deterministic
  event fixtures.
- Reconciled completed Performance, Reliability, And Local Data TODO coverage
  for shared performance budgets and `.agencope/` corruption recovery,
  schema migration, unsupported-version fallback, and safe deletion.
- Added bounded message/thought/tool retention, raw JSON and Grok replay-detail
  preview limits, WebSocket buffered-send backpressure, disabled/private/quota
  browser-storage warnings, multi-tab browser-state sync, and reset invalidation
  for cached diagnostics and replay imports.
- Reconciled completed Security, Privacy, And Abuse Resistance TODO coverage
  for the threat model, security review checklist, local browser hardening,
  payload limits, safety audit trail entries, and disclosure/private-data docs.
- Reconciled completed Open Source Reference App TODO coverage for architecture,
  event-map, safety, extending, AGENTS, changelog, npm/Node/CI, and release
  compatibility/migration documentation.
- Added fork recipes plus release and dependency-governance details, then
  reconciled completed release/distribution TODO coverage for versioning,
  health/UI metadata, validation steps, artifact policy, fork upgrades, and
  dependency update workflow.
- Added deterministic demo and screenshot documentation with README baselines,
  local fixture screenshot paths, and docs-contract checks.
- Added a cross-surface redaction contract covering normalized events, raw
  payloads, tool data, command output, MCP config, auth state, memory metadata,
  exports, screenshots, logs, errors, fixtures, and headless output.
- Updated MCP runtime status to the required running, stopped, disabled, auth
  error, crashed, and unknown states across server parsing, browser validation,
  docs, and UI rendering.
- Reconciled completed Accessibility TODO coverage for responsive overflow
  prevention, zoom/mobile/touch/high-contrast/reduced-motion support, risk
  label accessibility, and automated accessibility smoke checks.
- Added command-palette modal focus looping, arrow-key command navigation,
  explicit close control, and focusable/copyable Event Log rows with arrow-key
  row navigation, plus unique accessible names for session load/replay actions.
- Added a tablet Chromium Playwright project and fail-closed E2E workflow/state
  coverage evidence for every shipped browser workflow and required UI state,
  including explicit accessible labels and visible command search in collapsed
  tablet rail navigation, plus mobile rail overflow protection at
  zoom-equivalent widths.
- Reconciled completed Testing Contract TODO coverage for 100% coverage
  thresholds, unit and integration gates, responsive/artifact E2E checks,
  accessibility/visual/performance/security scripts, failure-mode tests, and
  safety assertions.
- Reconciled completed Required Validation Commands TODO coverage after passing
  the full local validation suite, real-Grok smoke test, and production audit.
- Reconciled completed Definition Of Done coverage for source/TODO/E2E mapping
  gates, cockpit UI evidence, setup doctor remediation, schema/docs drift
  checks, accessibility/visual testing, 100% coverage enforcement, real-Grok
  smoke, and committed-main hygiene.
- Reconciled completed Non-Negotiables coverage for local-main workflow,
  attribution hygiene, MIT/npm/Node/React/Vite/Express/ws/Vitest/Playwright
  invariants, localhost/raw/yolo/Grok defaults, fail-closed unsupported
  requests, E2E mapping, credential metadata-only handling, schema versioning,
  and API validation.
- Reconciled completed Completion Contract drift-check coverage for AGENTS,
  TODO, docs, package scripts, CI, and validation command synchronization.
- Reconciled completed ACP runtime TODO coverage for the JSON-RPC transport and
  persisted ACP negotiation metadata.
- Added persisted timeline controls for run search, category filters,
  follow-stream state, selected entries, scroll anchors, and browser-storage v1
  migration to schema v2.
- Added typed tool event categories, task IDs, and sanitized tool-output
  rendering for terminal, background, scheduler, and built-in tool activity.
- Added a task queue panel that groups terminal, background, scheduler, and task
  tool events by task ID with event counts, next fire times, and output previews.
- Added read-only MCP config discovery from `AGENCOPE_MCP_SERVERS_JSON`,
  user/project Claude-compatible JSON, workspace `.mcp.json`, global
  `~/.grok/config.toml`, and workspace `.grok/config.toml` with documented
  source priority, timeout/OAuth metadata, tool summaries, and credential
  redaction.
- Added browser-validated MCP metadata loading with refresh, loading, and error
  states in the MCP panel.
- Added MCP tool schema, resource, prompt, and capability summaries with
  browser validation before rendering.
- Added fail-closed MCP live action controls for enable, disable, status
  refresh, and tool-use attempts.
- Added browser-validated Grok memory metadata loading with CLI/env/config
  enablement, redacted file stats, metadata-only search, and fail-closed
  reveal/delete controls.
- Added browser-validated hook/plugin metadata loading with redacted hook
  targets, plugin component summaries, marketplace sources, trust labels, and
  fail-closed mutation controls.
- Added browser-validated skills/agents metadata loading with documented skill
  priority, `.gitignore` filtering, redacted explicit skill previews,
  built-in/custom agents and personas, subagent task lineage, and fail-closed
  skill/spawn/worktree controls.
- Added browser-validated config overview loading with read-only Grok config
  precedence, effective settings, auth freshness, model catalog, project rules,
  `.grok/` features, themes, notifications, terminal support, and fail-closed
  model/theme controls.
- Added Headless Lab with structured `grok -p` command previews, copy-only and
  dry-run modes, output-format parsing examples, session extraction, permission
  rule display, yolo warnings, and safe read-risk browser-started execution.
- Added versioned observability/export support with searchable Event Log
  metadata, raw-debug-gated details, runtime diagnostics, redacted Markdown
  transcripts, JSON replay bundles, static replay HTML, replay import
  validation, and deterministic all-event fixtures.
- Added performance and reliability diagnostics with shared retention limits,
  event-memory estimates, diagnostics validation, and browser-state reset.
- Added browser security hardening with CSP/security headers, HTTP/WebSocket and
  replay-import payload limits, and `safety_audit` events for safety-sensitive
  browser actions.
- Added release and compatibility metadata for health output and the cockpit
  header, including AgenCope version, build mode, raw-debug state, ACP
  protocol, and Grok ACP server version.
- Added deterministic Playwright visual regression baselines for the cockpit
  and command palette across desktop, tablet, and mobile viewports.
- Added browser smoke coverage that enforces accessible labels and tooltip
  titles for every icon-only button.
- Added browser smoke coverage for visible focus outlines on keyboard-reachable
  command controls.
- Added browser smoke coverage that verifies reduced-motion mode disables
  spinner animations.
- Added browser smoke coverage that verifies risk indicators include text and
  do not rely on color alone.
- Added browser smoke coverage for the visual-system rule that cards and panels
  keep border radii at 8px or less.
- Added browser smoke coverage for the required semantic CSS design tokens.
- Added browser smoke coverage that verifies the shell uses a neutral dark
  responsive cockpit instead of a brown panel grid.
- Added browser smoke coverage for semantic color roles across live, safe,
  caution, destructive, and unknown states.
- Added browser smoke coverage for visual-discipline rules covering 1px borders,
  dense spacing, restrained shadows, heading hierarchy, and no decorative
  gradient/blob/orb CSS.
- Added required `lucide-react` icons for core cockpit surfaces and browser
  smoke coverage that verifies every required icon role is rendered.
- Added browser smoke coverage for monospace font semantics across code-like
  surfaces while keeping prose UI text sans-serif.
- Added reusable syntax and diff highlighting styles with browser smoke coverage
  for distinct token and diff line treatments.
- Added browser smoke coverage for visual interaction states including hover,
  selected, disabled, loading, empty, and error styling.
- Added light cockpit theme support mapped from GrokDay/light theme metadata,
  with React and browser smoke coverage for readable inverted surfaces.
- Added compact cockpit density mapped from browser storage and Grok compact-mode
  metadata, with React and browser smoke coverage.
- Added visual accessibility CSS for forced colors, coarse-pointer touch
  targets, reduced transparency, zoom-equivalent reflow, and small-screen code
  wrapping, with browser smoke coverage.
- Added print/export transcript styles for Markdown transcripts, JSON previews,
  and local static replay HTML, with unit and browser smoke coverage.
- Added a local-only HTTP CORS guard so browser API calls can reach the bridge
  across dev ports while rejecting non-local origins.
- Tightened ACP MCP session setup so only Grok-compatible stdio launch
  descriptors cross the `session/new` boundary while UI metadata remains in the
  read-only browser API.
- Added repository governance documentation for maintainer responsibilities,
  issue triage, support boundaries, release ownership, and sensitive data that
  users should never share.
- Added prompt keyboard shortcuts for `Ctrl+Enter` submit and `/` slash-command
  focus, with existing command-palette `Ctrl+K` and `Esc` behavior documented.
- Added icon-backed risk labels for permission requests and tool calls so risk
  state is conveyed by icon, text, and color together.
- Added tool timeline copy actions for tool arguments, tool results, and
  redacted raw payloads alongside the existing session, event, and transcript
  copy paths.
- Added explicit MCP env-expansion metadata across config parsing, browser
  validation, docs, and the MCP panel.
- Expanded the docs drift contract to catch stale public-doc commands, local
  paths, package script paths, CI/template references, and event names.
- Added browser accessibility coverage for WCAG AA contrast on core text,
  buttons, badges, and risk labels across dark and light themes.
