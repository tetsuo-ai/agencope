# AgentScope TODO: Complete Product Build

AgentScope is a complete local Grok Build ACP cockpit and forkable reference app.
It embeds Grok through `grok agent stdio`, streams ACP and Grok extension activity
into a browser UI, and gives developers a polished surface for watching,
steering, auditing, replaying, testing, and forking Grok-powered agent apps.

This file is the source of truth for the full build. Do not describe the product
as an MVP, public alpha, demo shell, or roadmap-only prototype. Build AgentScope.

## Non-Negotiables

- [x] Work only on local `main`; do not create branches or worktrees for this
  repository.
- [x] Commit each completed section locally to `main`.
- [x] Do not add AI attribution to commits, docs, comments, PR text, issues, or
  generated files.
- [x] Keep the project MIT licensed.
- [x] Keep npm, Node 20 LTS, Express, `ws`, Vite, React, TypeScript, plain CSS,
  Vitest, and Playwright.
- [x] Keep local-only binding by default.
- [x] Start Grok with `grok agent stdio`.
- [x] Never enable `--yolo` by default.
- [x] Keep raw ACP payloads disabled unless `AGENTSCOPE_DEBUG_RAW=1`.
- [x] Fail closed on every unsupported ACP or Grok extension request and render
  the denial visibly in the UI.
- [x] Keep 100% statements, branches, functions, and lines coverage thresholds.
- [x] Never lower coverage thresholds, exclude app code to pass coverage, or add
  test-only production paths.
- [x] Keep 100% end-to-end user-flow coverage: every user-visible workflow,
  state, safety boundary, failure mode, and responsive layout must be mapped to
  Playwright coverage or an explicit non-browser contract test.
- [x] Redact secrets everywhere: config, env, headers, MCP credentials, auth
  state, tool args, logs, raw payloads, exports, screenshots, and test fixtures.
- [x] Do not read or expose private Grok credential files such as
  `~/.grok/auth.json` or `~/.grok/mcp_credentials.json`; only show presence,
  health, and redacted metadata.
- [x] Do not silently defer any item in this TODO. If Grok changes or a behavior
  cannot be implemented, add a failing contract row with the reason and tests.
- [x] Every user-visible surface must define loading, empty, success, error,
  disconnected, permission-denied, unsupported, and raw-debug-off states.
- [x] Every persisted, imported, exported, cached, or replayed data shape must
  be schema-versioned, redacted, validated, migratable, and deletable.
- [x] Every browser/server API boundary must validate input shape, reject
  unknown fields safely where appropriate, and fail closed on unsupported
  commands.

## Completion Contract

Every section below is incomplete until implementation, tests, docs, manual
verification, and contract coverage exist together.

- [x] Create a section-level contract matrix that maps every TODO row to
  source docs, target files, UI surfaces, backend surfaces, tests, docs, manual
  verification, status, and notes.
- [x] Create `docs/e2e-coverage.md` and `docs/e2e-coverage-matrix.json` mapping
  every user-facing TODO row to Playwright projects, viewport coverage, mock
  Grok fixture coverage, raw-debug coverage, real-Grok coverage when required,
  accessibility coverage, visual coverage, and manual verification.
- [x] Create `scripts/check-todo-contract.ts` to fail when any TODO row lacks a
  mapped implementation path, test path, documentation path, or explicit
  failing/blocked contract reason.
- [x] Add `npm run check:todo` and include it in `npm run test:all`.
- [x] Create `scripts/check-e2e-coverage.ts`, add
  `npm run check:e2e-coverage`, and fail when any user-facing TODO row lacks
  end-to-end coverage or an explicit non-browser contract test.
- [x] Create schema contract files for AgentScope events, WebSocket messages,
  HTTP endpoints, export bundles, replay bundles, local state, and extension
  APIs.
- [x] Create `scripts/check-schema-contract.ts`, add `npm run check:schemas`,
  and include it in `npm run test:all`.
- [x] Create `scripts/check-docs-contract.ts`, add `npm run check:docs`, and
  fail when README, docs, AGENTS, TODO, `.env.example`, package scripts, or CI
  reference stale paths, commands, event names, env vars, or safety claims.
- [x] Require each product surface to document edge cases separately from
  happy-path behavior: malformed input, huge input, missing local files,
  permission denial, disconnected Grok, reconnect, stale data, redaction, and
  unsupported extension methods.
- [x] Require row-level manual verification notes for UI flows, local process
  behavior, raw-debug behavior, real Grok behavior, and safety-sensitive
  actions.
- [x] Block completion when implementation uses placeholder fixtures, static
  fake data, unrendered registry entries, or TODO comments for a required
  product surface.
- [x] Keep `AGENTS.md`, `TODO.md`, docs, package scripts, CI, and validation
  commands synchronized through an executable drift check.

## Source Documentation Coverage

Every documented Grok feature must map to an AgentScope surface, backend path,
test path, and user-facing documentation. The coverage matrix must be executable
so new Grok docs cannot be ignored.

- [x] Create `docs/grok-doc-coverage.md` with a row for every heading in each
  source document below.
- [x] Create `docs/grok-feature-matrix.json` with fields for `source`,
  `heading`, `requiredBehavior`, `uiSurface`, `serverSurface`, `tests`,
  `docs`, `status`, and `notes`.
- [x] Create `scripts/check-grok-doc-coverage.ts` to fail when any source
  heading has no mapped AgentScope behavior, tests, and docs.
- [x] Add `npm run check:grok-docs` and include it in `npm run test:all`.
- [x] Snapshot the local Grok docs inventory with file path, line count, hash,
  and Grok version when available.
- [x] Re-run the inventory in CI when docs are vendored or fixtures change.
- [x] Document how maintainers update the matrix when Grok adds features.
- [x] Fail the coverage check when a source heading disappears, changes hash,
  gains unmapped child headings, or maps only to placeholder UI.
- [x] Record source availability and fallback behavior when local Grok docs are
  missing, partially installed, or from an unsupported Grok version.
- [x] Keep a compatibility matrix for AgentScope version, Grok version, ACP
  protocol version, Node version, browser targets, and supported OS families.

### Required Local Grok Sources

- [x] Cover `~/.grok/README.md`: install, auth, TUI, headless mode, ACP SDK,
  config, AGENTS.md, skills, agent profiles, subagents, plugins, hooks, custom
  models, MCP, memory, sandbox, introspection, compatibility, built-in tools,
  sessions, file locations, env vars, completions, and troubleshooting.
- [x] Cover `~/.grok/CHANGELOG.md`: version notes and compatibility checks.
- [x] Cover `~/.grok/docs/user-guide/01-getting-started.md`: install, first
  launch, prompt use, file references, permissions, sessions, scrollback, tools,
  slash commands, headless mode, and project rules.
- [x] Cover `~/.grok/docs/user-guide/02-authentication.md`: browser login,
  reauth, API key, OIDC, external auth provider, device code, token refresh,
  hot reload, auth precedence, debug logging, and common fixes.
- [x] Cover `~/.grok/docs/user-guide/03-keyboard-shortcuts.md`: simple mode,
  Vim mode, scrollback navigation, folding, copying, focus, model picker,
  cancel, auto-approve, session picker, command palette, welcome screen,
  shortcuts bar, mouse support, and destructive double-confirmation.
- [x] Cover `~/.grok/docs/user-guide/04-slash-commands.md`: `/new`, `/load`,
  `/compact`, `/context`, `/session-info`, `/exit`, `/home`, `/share`,
  `/rename`, `/model`, `/always-approve`, `/yolo`, `/multiline`,
  `/compact-mode`, `/plan`, `/flush`, `/dream`, `/hooks`, `/plugins`,
  `/imagine`, `/imagine-video`, `/loop`, `/theme`, `/feedback`, `/btw`,
  `/mcps`, `/terminal-setup`, skill commands, qualified skill names, and
  autocomplete.
- [x] Cover `~/.grok/docs/user-guide/05-configuration.md`: precedence, CLI
  flags, env vars, `config.toml`, `pager.toml`, tool timeouts, auth, custom
  models, MCP, memory, subagents, skills, plugins, notifications, telemetry,
  enterprise config, keyboard limitations, file locations, and project-scoped
  config.
- [x] Cover `~/.grok/docs/user-guide/06-theming.md`: built-in themes, live
  theme switching, truecolor detection, quantization, cursor color, compact
  mode, syntax highlighting, scrollback layout, scrollbars, folding, animation,
  block styling, prompt styling, todo badges, terminal behavior, and plugin UI.
- [x] Cover `~/.grok/docs/user-guide/07-mcp-servers.md`: stdio MCP, HTTP/SSE
  MCP, streamable HTTP session headers, CLI management, project-scoped MCP,
  source priority, tool naming, live enable/disable, tool discovery, OAuth,
  env expansion, static bearer headers, timeouts, troubleshooting, and debug
  logging.
- [x] Cover `~/.grok/docs/user-guide/08-skills.md`: skill discovery order,
  `.gitignore` filtering, extra paths, `SKILL.md` frontmatter, `/skillify`,
  `/create-skill`, skill slash commands, automatic invocation, `grok inspect`,
  bundled/plugin skills, and best practices.
- [x] Cover `~/.grok/docs/user-guide/09-plugins.md`: plugin layout, locations,
  modal tabs, marketplace sources, install/update/uninstall/reload,
  enable/disable, conflicts, trust model, disabled plugins UI, `grok inspect`,
  and keyboard controls.
- [x] Cover `~/.grok/docs/user-guide/10-hooks.md`: hook locations, trust,
  events, JSON format, matchers, command hooks, HTTP hooks, stdin envelope,
  stdout decisions, exit codes, fail-open hook errors, env vars, modal
  management, slash commands, annotations, reload, security notes, and
  troubleshooting.
- [x] Cover `~/.grok/docs/user-guide/11-project-rules.md`: supported rule
  filenames, discovery order, precedence, auto-loading, directory scoping,
  `--rules`, size limits, `.gitignore` behavior, `.grok/` project directory,
  and `grok inspect`.
- [x] Cover `~/.grok/docs/user-guide/12-memory.md`: enable/disable priority,
  memory file locations, SQLite index, automatic saves, `/flush`, remember,
  forget, recall, direct editing, `/memory` modal, notifications, `/dream`,
  first-turn injection, post-compaction search, memory tools, hybrid scoring,
  temporal decay, MMR, CLI commands, config reference, staleness warnings, file
  watcher, and troubleshooting.
- [x] Cover `~/.grok/docs/user-guide/13-headless-mode.md`: `-p`, model, cwd,
  sessions, output formats, tool allowlists, disallowed tools, max turns,
  effort, permission mode, allow/deny rules, JSON, streaming JSON, stdin,
  CI patterns, exit codes, env vars, and yolo risk.
- [x] Cover `~/.grok/docs/user-guide/14-agent-mode.md`: ACP lifecycle,
  `initialize`, `session/new`, `session/load`, `session/prompt`,
  `session/update`, permissions, rich updates, multi-client routing, stdio
  transport, server mode, relay mode, SDK references, compatible clients, and
  every documented `x.ai/*` extension category.
- [x] Cover `~/.grok/docs/user-guide/15-subagents.md`: enable/disable,
  `task` tool, built-in types, personas, IO contracts, capability modes,
  context inheritance, resume, worktree isolation, config, task pane, catalog,
  depth limits, and appropriate use.
- [x] Cover `~/.grok/docs/user-guide/16-sessions.md`: storage layout, session
  metadata, updates JSONL, chat history, plan state, rewind points, signals,
  feedback, compaction checkpoints, subagent sessions, `/new`, `/exit`, `/load`,
  `/rewind`, `/compact`, `/session-info`, headless session flags, ACP session
  methods, `grok sessions`, sharing, worktree sessions, disk usage, and tips.
- [x] Cover `~/.grok/docs/user-guide/17-sandbox.md`: built-in profiles,
  sensitive path protection, custom profiles, platform support, network
  restrictions, irreversible startup enforcement, event logs, trade-offs, and
  when each profile is appropriate.
- [x] Cover `~/.grok/docs/user-guide/18-plan-mode.md`: plan mode entry,
  plan-only write constraints, plan file location, approval dialog, review
  comments, lifecycle states, auto-approval of plan edits, compaction behavior,
  and when plan mode applies.
- [x] Cover `~/.grok/docs/user-guide/19-background-tasks.md`: background
  commands, task IDs, output polling, blocking waits, kill, Ctrl+G demotion,
  `/loop`, monitor tool, persistent monitors, volume control, scheduler create,
  scheduler list, scheduler delete, queue pane, and best practices.
- [x] Cover `~/.grok/docs/user-guide/20-terminal-support.md`: truecolor
  checks, tmux settings, terminal diagnostics, detected terminals, clipboard
  behavior, OSC 52, SSH, alternate screen, Zellij conflicts, Byobu limitations,
  and terminal setup guidance.
- [x] Cover `~/.grok/hooks/README.md`: installed hooks, reload behavior,
  extension guidance, logs, markers, and hook philosophy.
- [x] Cover `~/.grok/bundled/agents/general-purpose.md`,
  `~/.grok/bundled/agents/explore.md`, and `~/.grok/bundled/agents/plan.md`:
  built-in role descriptions, capabilities, and how they appear in AgentScope.
- [x] Cover `~/.grok/installed-plugins/dad-c158600c/README.md`: DAD install,
  commands, modes, runtime data, safety boundaries, doctor checks, validation,
  and evidence-gated supervision.

## Product Architecture

- [x] Keep the browser as a client only; Node owns the Grok stdio process.
- [x] Split server modules into process management, JSON-RPC transport,
  protocol client, extension method router, session store, config reader,
  redaction layer, diagnostics, and WebSocket API.
- [x] Split frontend modules into normalized event store, timeline selectors,
  command registry, panel registry, fixture/demo mode, and UI components.
- [x] Define a stable AgentScope event schema for all ACP and Grok extension
  events.
- [x] Version the AgentScope event schema and provide migrations for replay
  bundles, exported transcripts, local state, and older saved sessions.
- [x] Validate every WebSocket, HTTP, JSON-RPC, import, export, and local-state
  payload at the boundary before it reaches app logic.
- [x] Preserve original event ordering and causal links while allowing filtered
  and grouped UI views.
- [x] Assign monotonic sequence numbers, correlation IDs, parent IDs, target
  client IDs, session IDs, and source labels wherever the source data supports
  them.
- [x] Store enough metadata to replay sessions deterministically without Grok.
- [x] Define `.agentscope/` local state schemas, migrations, retention policy,
  corruption recovery, backup/export behavior, and safe deletion behavior.
- [x] Define browser storage policy for prompt drafts, UI preferences, selected
  panels, recent sessions, and demo fixtures without storing secrets.
- [x] Define performance budgets for startup, prompt send, event ingestion,
  timeline rendering, session replay, export, import, and memory usage.
- [x] Provide a typed extension API for forked apps to register panels, prompt
  templates, event handlers, and custom timeline renderers.
- [x] Provide typed extension API versioning, capability negotiation, conflict
  handling, and deprecation behavior.
- [x] Document every fork point with examples.

## ACP And Grok Runtime

- [x] Implement a complete JSON-RPC 2.0 transport with request IDs,
  notifications, response correlation, parse failures, stderr capture,
  shutdown, restart, timeouts, cancellation, and backpressure.
- [x] Handle huge lines, split lines, non-UTF-8-looking output, invalid JSON,
  duplicate IDs, late responses, unknown responses, process spawn errors, and
  child stdin backpressure without crashing.
- [x] Implement `initialize` capability negotiation and persist negotiated
  capabilities.
- [x] Persist protocol version, server info, capability flags, compatibility
  warnings, and negotiated extension support.
- [x] Implement `session/new` with workspace, MCP server config, model metadata,
  and initial state.
- [x] Implement `session/load` with explicit session ID, workspace validation,
  failure states, and UI recovery.
- [x] Implement `session/prompt` with text parts, future attachments, in-flight
  state, cancellation, final result, and reconnect behavior.
- [x] Add prompt queue policy, duplicate submit prevention, stop/cancel
  semantics, retry semantics, and idempotent recovery after reconnect.
- [x] Normalize every documented `session/update` type: agent message chunks,
  thought chunks, tool calls, plan entries, permission requests, errors,
  session notifications, and unknown updates.
- [x] Normalize file changes, diffs, terminal tasks, background tasks, MCP tool
  calls, memory events, hook events, plugin events, subagent events, model
  changes, compaction, rewind, sharing, and telemetry/status events when Grok
  exposes them.
- [x] Preserve raw payloads only when `AGENTSCOPE_DEBUG_RAW=1`.
- [x] Apply size limits, truncation metadata, redaction, and copy/export guards
  to raw payloads, normalized args, command output, stderr, and tool results.
- [x] Add a typed router for every documented Grok `x.ai/*` extension category:
  filesystem, git, git worktree, search, terminal, code navigation, session,
  conversation/history, rewind, compaction, auth, feedback, telemetry, and
  share session.
- [x] Add extension-router capability discovery, method allowlists, request
  schemas, response schemas, error schemas, and audit events.
- [x] For extension methods AgentScope cannot safely execute yet, fail closed
  with a visible timeline event, inspector details, and test coverage.
- [x] Add multi-client routing support for `_meta.targetClientId`.
- [x] Ensure multi-client routing prevents cross-client leaks of prompts,
  permission requests, raw payloads, and session metadata.
- [x] Add process lifecycle events for spawn, ready, stderr, exit, crash,
  reconnect, restart, and shutdown.
- [x] Add graceful shutdown for HTTP, WebSocket, runtime, pending prompts,
  pending JSON-RPC requests, background polling, and child process cleanup.
- [x] Add real Grok compatibility tests for the ACP lifecycle.

## Setup Doctor

- [x] Add `npm run doctor`.
- [x] Build `SetupDoctor.tsx` as a first-run and persistent diagnostics surface.
- [x] Check Node version, npm version, package install, Grok binary path,
  `grok --version`, `grok agent stdio` startup, auth presence, workspace path,
  port availability, local bind address, env vars, raw debug mode, and sandbox
  availability.
- [x] Check supported OS, browser support, filesystem permissions, workspace
  readability, `.agentscope/` writability when local state is enabled, disk
  space, lockfile/package integrity, Playwright browser install, and CI/runtime
  parity.
- [x] Detect missing Grok install and render the official install command from
  the local docs.
- [x] Detect missing or expired auth without exposing tokens.
- [x] Detect port conflicts for Vite and the WebSocket server with clear
  remediation.
- [x] Detect stale or incompatible Grok versions, unsupported ACP protocol
  versions, missing required capabilities, and extension-method mismatches.
- [x] Detect unsafe public bind addresses.
- [x] Detect unsupported OS/platform sandbox status.
- [x] Detect `.envrc` and environment loading behavior.
- [x] Detect unsafe env/config values such as raw debug enabled, yolo args,
  public hostnames, secret-looking values in displayable config, and invalid
  MCP JSON.
- [x] Add doctor JSON output for tests and CI.
- [x] Add doctor remediation actions with copyable commands and docs links for
  every failed check.
- [x] Add unit, integration, and Playwright tests for every doctor outcome.

## UI Vision

AgentScope must feel like a Grok Build ACP cockpit: a dense, beautiful local
operations console for live agent runs. The center timeline is the product. The
side panels explain, steer, and audit the timeline.

- [x] Replace the current two-column panel stack with a three-pane cockpit.
- [x] Add a top system bar with identity, connection, model, workspace, session,
  sandbox, memory, raw debug, and yolo state.
- [x] Add a left rail for sessions, workspace, prompt templates, command
  palette, saved runs, setup doctor, and primary navigation.
- [x] Add a center run timeline for user prompts, assistant messages, thoughts,
  tool calls, plans, permissions, file changes, terminal tasks, background
  tasks, MCP calls, memory events, hooks, plugin events, session events, and
  errors.
- [x] Add a right inspector rail for the selected timeline item with summary,
  payload, audit, related events, copy actions, and redacted raw JSON.
- [x] Add a sticky bottom prompt dock with templates, slash autocomplete, mode
  toggles, safety profile, send, stop, retry, and plan controls.
- [x] Add tablet layout with collapsed icon rail and inspector drawer.
- [x] Add mobile layout with timeline first, prompt dock sticky bottom,
  full-screen inspector sheet, and tabbed secondary panels.
- [x] Add polished deterministic demo mode for screenshots, docs, and tests
  without needing Grok.
- [x] Add app-level error boundaries for shell, timeline, inspector, panels, and
  extension-rendered content.
- [x] Add timeline virtualization or equivalent rendering strategy for huge
  sessions, high-frequency token streams, large command outputs, and imported
  replay bundles.
- [x] Preserve selected item, filters, scroll position, prompt draft, and panel
  state across reconnects and responsive layout changes without storing
  secrets.
- [x] Ensure no mobile or desktop overflow, overlapping text, or unreadable
  button labels.

## Visual Design System

- [x] Replace the current brown panel grid with a modern neutral dark cockpit.
- [x] Use semantic tokens for `surface`, `surfaceRaised`, `border`, `text`,
  `muted`, `accent`, `success`, `warning`, `danger`, `info`, and `unknown`.
- [x] Use cyan for live/streaming, green for read/safe, amber for caution/write,
  red for destructive/blocked, and violet only for unknown/system.
- [x] Keep cards and panels at 8px radius or less.
- [x] Use restrained shadows, 1px borders, strong hierarchy, dense spacing, and
  no decorative blobs or gradients.
- [x] Use `lucide-react` icons for tools, plans, permissions, sessions, memory,
  MCP, terminal, plugins, hooks, sandbox, errors, search, copy, stop, retry,
  settings, and export.
- [x] Use monospace only for code, commands, paths, IDs, JSON, logs, and diffs.
- [x] Add light theme support if the Grok theme matrix requires it.
- [x] Add compact density mode mapped to Grok compact-mode behavior.
- [x] Add syntax highlighting styles for code blocks and diffs.
- [x] Add accessible focus rings, hover states, selected states, disabled states,
  loading states, empty states, and error states.
- [x] Respect `prefers-reduced-motion`.
- [x] Add visual regression screenshots for desktop, tablet, and mobile.
- [x] Support 200% browser zoom, high-contrast mode, touch targets, reduced
  transparency needs, and readable code blocks on small screens.
- [x] Define print/export transcript styles for Markdown, JSON preview, and
  local static replay views.

## Core UI Components

- [x] Build `RunTimeline.tsx`.
- [x] Build `TimelineItem.tsx`.
- [x] Build `InspectorRail.tsx`.
- [x] Build `PromptDock.tsx`.
- [x] Build `CommandPalette.tsx`.
- [x] Build `SetupDoctor.tsx`.
- [x] Build `SessionBrowser.tsx`.
- [x] Build `PermissionCockpit.tsx`.
- [x] Build `EventInspector.tsx`.
- [x] Build `DiffViewer.tsx`.
- [x] Build `ConnectionRecoveryPanel.tsx`.
- [x] Build `LocalStateManager.tsx`.
- [x] Build `PerformanceDiagnosticsPanel.tsx`.
- [x] Build `McpExplorer.tsx` from real config and runtime status.
- [x] Build `MemoryBrowser.tsx` from real memory metadata and search results.
- [x] Build `HookPluginInspector.tsx` from real inspect/config data.
- [x] Build `BackgroundTasksPanel.tsx`.
- [x] Build `SubagentsPanel.tsx`.
- [x] Build `SandboxPanel.tsx`.
- [x] Build `ConfigPanel.tsx`.
- [x] Build `TerminalDiagnosticsPanel.tsx`.
- [x] Build `HeadlessLab.tsx`.
- [x] Build `RulesInspector.tsx`.
- [x] Build `ThemeSettings.tsx`.
- [x] Build `ExportDialog.tsx`.
- [x] Keep `EventLog.tsx` as an advanced/debug table, not the primary UI.

## Interaction Model

- [x] Clicking any timeline item selects it and opens the inspector.
- [x] Add filters for thoughts, tools, permissions, raw debug, terminal, MCP,
  memory, hooks, plugins, sessions, plans, background tasks, and errors.
- [x] Add timeline search across text, tool names, paths, IDs, commands, and
  normalized payload fields.
- [x] Add follow-stream toggle.
- [x] Pause auto-scroll when the user scrolls upward.
- [x] Add copy actions for session ID, event JSON, tool args, tool result,
  markdown transcript, and redacted raw payload.
- [x] Add export transcript as Markdown and JSON.
- [x] Add stop current turn.
- [x] Add retry prompt.
- [x] Add reconnect and restore last session state.
- [x] Add prompt draft persistence, prompt history, command history, recent
  sessions, recent workspaces, and user-reset controls without storing secrets.
- [x] Add undo/restore affordances where actions are reversible, and clear
  irreversible warnings where they are not.
- [x] Add double-confirmation for destructive actions: rewind, kill task,
  clear run, discard, worktree apply/remove, memory delete, plugin uninstall,
  and hook remove.
- [x] Add keyboard shortcuts: `Ctrl+K` command palette, `Ctrl+Enter` send,
  `Esc` close modal/drawer, `/` focus command autocomplete, and documented
  navigation shortcuts.
- [x] Ensure every mouse action has a keyboard path.

## Sessions And Replay

- [x] Read session summaries from `~/.grok/sessions/` without exposing secrets.
- [x] List recent sessions across workspaces.
- [x] Filter sessions by workspace, title, model, date, status, and parent.
- [x] Load a session by ID through ACP.
- [x] Load a session from the browser UI with clear failure states.
- [x] Render session metadata: title, model, timestamps, message count, parent,
  turn count, token usage, and disk footprint.
- [x] Replay `updates.jsonl` into the AgentScope timeline.
- [x] Replay sessions with stable ordering, deterministic IDs, schema
  migrations, redaction, malformed-entry quarantine, and progress reporting for
  large files.
- [x] Show chat history and plan state when present.
- [x] Show rewind points as destructive actions requiring confirmation.
- [x] Show session corruption, missing files, unsupported schema versions,
  permission gaps, and redaction warnings as recoverable UI states.
- [x] Support compaction checkpoint events.
- [x] Support session sharing through the documented method when available.
- [x] Support rename if the extension method is available; otherwise fail closed.
- [x] Support subagent child session links.
- [x] Add local session indexing, refresh, retention, clear-history, and
  workspace-scoped privacy controls.
- [x] Add tests for malformed, partial, huge, unknown, migrated, redacted,
  corrupted, and unsupported-version session files.

## Prompt, Slash Commands, And Command Palette

- [x] Implement slash-command autocomplete with command name, description,
  argument hint, source, and conflict handling.
- [x] Show built-in commands and skill commands in one palette.
- [x] Support qualified skill names such as `/local:name` and `/user:name`.
- [x] Route commands that ACP supports to the backend.
- [x] Render unsupported commands as blocked with a clear reason.
- [x] Add prompt templates for repo exploration, code review, security audit,
  migration plan, release checklist, test repair, and docs update.
- [x] Add multiline mode.
- [x] Add attachments/file reference UI for future `@file` support.
- [x] Add prompt safety preview that shows workspace, mode, raw-debug state,
  yolo state, likely tool risk, and whether the prompt is read-only guidance or
  enforced policy.
- [x] Add draft autosave, clear draft, restore last draft, and paste-large-text
  handling.
- [x] Add `/btw` behavior if ACP exposes it; otherwise record as unsupported.
- [x] Add `/theme`, `/mcps`, `/hooks`, `/plugins`, `/memory`, `/plan`, and
  `/terminal-setup` palette actions that open AgentScope panels.
- [x] Add tests for autocomplete, command routing, unsupported commands, and
  keyboard behavior.

## Permissions, Safety, And Sandbox

- [x] Build a complete permission request model for read, write, execute,
  network, MCP, terminal, filesystem, git, worktree, memory, hook, plugin, and
  unknown operations.
- [x] Render risk labels with icon, text, and color.
- [x] Approve/deny supported permission requests.
- [x] Fail closed on unsupported permission requests.
- [x] Record every permission request and decision in an audit trail.
- [x] Add permission policy editor for allow/deny rules when Grok exposes safe
  support; otherwise render policy editing as unsupported and blocked.
- [x] Support one-time, session-scoped, workspace-scoped, and time-bounded
  approvals only when the underlying permission model supports them.
- [x] Export the permission audit trail with redaction and correlation IDs.
- [x] Show permission rules from `--allow` and `--deny` when available.
- [x] Detect and warn on yolo mode.
- [x] Keep yolo off by default.
- [x] Show sandbox profile, profile fields, sensitive path protection, network
  restrictions, platform support, and event log status.
- [x] Read sandbox events from `~/.grok/sandbox-events.jsonl` when present.
- [x] Show custom sandbox profile summaries from sandbox config without secrets.
- [x] Add tests for unsupported requests, deny precedence, redaction, yolo
  warnings, sandbox unavailable state, and sandbox violations.

## Tools, Terminal, Background Tasks, And Scheduler

- [x] Normalize tool calls for built-in tools and MCP tools.
- [x] Render read, edit, write, grep, web, todo, task, memory, terminal, and
  unknown tool calls with distinct timeline cards.
- [x] Render file changes, diffs, created/deleted/renamed files, git status,
  git diff, and apply-patch-like operations with risk labels and inspector
  detail.
- [x] Render command output with truncation, copy, expand, and inspector tabs.
- [x] Sanitize ANSI, control characters, binary-looking output, secret-looking
  output, and extremely long lines before display or export.
- [x] Track foreground command lifecycle.
- [x] Track background command lifecycle and task IDs.
- [x] Poll and display background task output.
- [x] Implement kill task with confirmation.
- [x] Render monitor events and volume-stop warnings.
- [x] Render `/loop` and scheduler-created tasks.
- [x] Support scheduler list/delete where available.
- [x] Build queue pane parity for active background tasks, monitors, scheduled
  tasks, next fire time, and event count.
- [x] Build terminal diagnostics for truecolor, tmux, SSH, clipboard, OSC 52,
  alternate screen, Zellij, Byobu, and known terminal brands.
- [x] Add tests for long output, binary-looking output, ANSI output, failures,
  timeout, cancellation, and background completion.

## MCP Explorer

- [x] Discover MCP servers from native Grok config, project `.grok/config.toml`,
  `.claude.json`, and `.mcp.json`.
- [x] Preserve documented source priority.
- [x] Redact env, headers, tokens, URLs with credentials, and connection strings.
- [x] Show stdio, HTTP/SSE, and streamable HTTP transports.
- [x] Show enabled/disabled state, startup timeout, tool timeout, per-tool
  timeouts, env expansion, and source path.
- [x] Show runtime status: running, stopped, disabled, auth error, crashed, and
  unknown.
- [x] Show OAuth required/authenticated/failed state without exposing tokens.
- [x] Show namespaced tools and descriptions.
- [x] Show MCP resources, prompts, sampling capabilities, tool input schemas,
  output schemas, and per-server capability summaries when discoverable.
- [x] Validate MCP config without launching unsafe commands unless the user
  explicitly runs a safe diagnostic.
- [x] Support live enable/disable where ACP exposes it; otherwise fail closed.
- [x] Add `search_tool` and `use_tool` events to timeline and inspector.
- [x] Add tests for config precedence, redaction, OAuth state, duplicate names,
  disabled servers, tool naming, and malformed config.

## Skills, Agents, Subagents, And Personas

- [x] Discover skills from local, repo, user, Claude-compatible, and plugin
  locations.
- [x] Respect documented priority and `.gitignore` filtering.
- [x] Parse skill frontmatter and render name, description, path, scope,
  arguments, allowed tools, user-invocable state, and plugin source.
- [x] Render skill content previews only after explicit user action and with
  secret/path redaction.
- [x] Render `/skillify` and `/create-skill` flows when observable.
- [x] Render bundled and plugin skills.
- [x] Discover built-in agents and roles.
- [x] Discover custom roles and personas from config and `.grok/` files.
- [x] Render subagent task tree with parent/child lineage.
- [x] Render subagent capability mode, model, persona, fork context, resume
  source, status, output, and child session link.
- [x] Render subagent depth warnings.
- [x] Represent worktree-isolated subagent sessions without creating worktrees
  from AgentScope by default.
- [x] Add tests for priority, conflicts, missing persona fail-closed behavior,
  task completion, task failure, and nested task display.

## Hooks, Plugins, Marketplace, And DAD

- [x] Discover hooks from global, project, Claude-compatible, plugin, and custom
  locations.
- [x] Show trust requirements for project hooks and plugins.
- [x] Render hook event, matcher, type, command or URL, timeout, source, enabled
  state, status, and last result.
- [x] Render hook annotations in the timeline.
- [x] Render hook stdin envelopes, stdout decisions, exit code behavior,
  fail-open errors, reload state, and trust state without leaking env secrets.
- [x] Support reload, enable/disable, add, remove, trust, and untrust when safe
  and available; otherwise fail closed.
- [x] Show hook errors as fail-open hook failures, not as permission approvals.
- [x] Discover plugins from project, user, CLI, extra paths, and marketplace
  sources.
- [x] Support marketplace unavailable, offline, duplicate plugin, unsigned or
  untrusted plugin, version mismatch, and update conflict states.
- [x] Render plugin name, version, scope, description, skills, agents, hooks,
  MCP servers, LSP servers, conflicts, trust, enabled state, and marketplace
  source.
- [x] Support plugin install/update/uninstall/reload/trust actions when safe and
  available; otherwise fail closed.
- [x] Build DAD panel for install status, doctor checks, `/dad` commands,
  modes, runtime data, event traces, evidence gates, pause/resume/repair/stop,
  safety boundaries, and validation.
- [x] Add tests for hook matching, malformed hook JSON, HTTP hook display,
  plugin conflicts, untrusted executable components, marketplace failures, and
  DAD unavailable/available states.

## Memory Browser

- [x] Detect memory enablement from flags, env, config, and runtime events.
- [x] Show force-disabled state from `--no-memory` or `GROK_MEMORY=0`.
- [x] Render global, workspace, and session memory metadata without exposing
  sensitive contents by default.
- [x] Add explicit user-controlled preview for memory files with redaction.
- [x] Add memory search UI for query, source, score, recency, and snippet.
- [x] Never preview memory contents automatically; require explicit reveal,
  redaction, and clear source labeling.
- [x] Render first-turn injection and post-compaction memory events.
- [x] Render `/flush` and `/dream` events and output paths.
- [x] Render staleness warnings.
- [x] Render file watcher state.
- [x] Support opening/editing/deleting memory only through explicit safe actions
  with confirmation and redaction.
- [x] Add memory retention, clear, export, import, stale-index rebuild, and
  disabled-by-policy states.
- [x] Add tests for disabled memory, missing files, malformed session logs,
  stale entries, redaction, search scoring display, and delete confirmation.

## Configuration, Auth, Models, Rules, And Themes

- [x] Build a read-only config overview with precedence: CLI flags, env,
  `config.toml`, remote settings, defaults.
- [x] Show effective settings for model, UI, features, session, tools, MCP,
  memory, subagents, skills, plugins, notifications, telemetry, and enterprise
  deployment.
- [x] Redact every secret-like value.
- [x] Show auth method: browser, API key, OIDC, external provider, device code,
  automatic refresh, hot reload, and failure states without tokens.
- [x] Show auth freshness, token-source precedence, reauth-needed state, and
  configured provider metadata without reading private token files.
- [x] Show model catalog, built-in/custom model metadata, context window, and
  active model.
- [x] Support model switch through ACP when available; otherwise fail closed.
- [x] Inspect project rules from supported filenames and show discovery order,
  token counts, precedence, truncation warnings, and `.gitignore` filtering.
- [x] Render `.grok/` project directory features: config, skills, plugins,
  agents, hooks, LSP, sandbox.
- [x] Add theme settings for GrokNight, GrokDay, TokyoNight, RosePineMoon,
  custom web themes, compact mode, syntax styles, and density.
- [x] Add notification config overview and terminal support mapping.
- [x] Add browser/support settings for density, theme, reduced motion, raw-debug
  visibility, default panel layout, and local state reset.
- [x] Add tests for precedence, secret redaction, missing config, invalid TOML,
  rule discovery, theme switching, compact mode, and auth states.

## Headless Lab And Automation

- [x] Add a Headless Lab that documents and optionally runs safe `grok -p`
  commands from the UI.
- [x] Headless Lab must be command-builder driven; do not add arbitrary shell
  execution.
- [x] Support plain, JSON, and streaming JSON output display.
- [x] Show session ID extraction and resume examples.
- [x] Show tool allowlist, disallowed tools, max turns, effort, permission mode,
  allow rules, and deny rules.
- [x] Warn strongly before any yolo headless run.
- [x] Add dry-run/copy-only mode for risky headless commands and explicit
  confirmation before any command that can write, execute tools, or use yolo.
- [x] Provide CI/pre-commit/script examples in docs.
- [x] Add tests for output parsing, malformed streaming JSON, nonzero exit,
  yolo warning, and permission rule display.

## Observability, Debugging, And Export

- [x] Add a normalized event log with filters, search, timestamps, durations,
  sequence numbers, source, severity, and correlation IDs.
- [x] Add raw payload inspector gated by `AGENTSCOPE_DEBUG_RAW=1`.
- [x] Add redaction tests for raw payloads.
- [x] Add server diagnostics for stdio, WebSocket, HTTP health, process state,
  reconnect attempts, and active clients.
- [x] Add client diagnostics for render errors, reconnect attempts, dropped
  messages, event backlog, current filters, selected item, and storage state.
- [x] Add bounded in-memory diagnostics so debugging large sessions does not
  leak or retain private content indefinitely.
- [x] Add export to Markdown transcript.
- [x] Add export to JSON replay bundle.
- [x] Add import/replay of JSON replay bundle.
- [x] Version exported bundles, validate imports before rendering, redact
  secrets by default, and show warnings for unsupported bundle versions.
- [x] Add shareable local static replay viewer if feasible without secrets.
- [x] Add deterministic fixtures for all event types.

## Performance, Reliability, And Local Data

- [x] Define performance budgets for first paint, initial connection, prompt
  submit, event ingestion, timeline append, filter/search, session replay,
  export, import, and memory usage.
- [x] Virtualize or incrementally render timelines, event logs, inspectors,
  terminal output, raw JSON, and session lists for large data sets.
- [x] Add backpressure handling from Grok stdio through runtime fanout to
  WebSocket clients and React state updates.
- [x] Add bounded retention for in-memory events, local state, debug logs,
  exports, screenshots, and replay fixtures.
- [x] Add user controls to clear local AgentScope state, prompt history, recent
  workspaces, cached diagnostics, demo state, and replay imports.
- [x] Add `.agentscope/` corruption recovery, schema migration, version
  rollback handling, and safe deletion.
- [x] Add browser storage migration, reset, disabled-storage, private browsing,
  quota exceeded, and multi-tab behavior.
- [x] Add network/process reliability handling for reload, sleep/wake, lost
  WebSocket, server restart, Grok crash, slow Grok startup, and duplicate
  clients.
- [x] Add tests and smoke fixtures for huge timelines, bursty token streams,
  large command output, huge session replay, storage corruption, quota errors,
  reconnect storms, and process crash recovery.

## Security, Privacy, And Abuse Resistance

- [x] Maintain a threat model for local process ownership, browser bridge,
  WebSocket origins, ACP host requests, MCP credentials, hooks, plugins,
  memory, exports, screenshots, and replay bundles.
- [x] Add a security review checklist for every change that expands local
  process, filesystem, network, MCP, permission, hook, plugin, memory,
  export/import, or headless behavior.
- [x] Add tests that secrets are redacted from normalized events, raw payloads,
  tool args/results, command output, MCP config, auth state, memory previews,
  exports, screenshots, logs, errors, and fixtures.
- [x] Add CSP and browser hardening appropriate for a local Vite/production
  build without blocking the WebSocket bridge.
- [x] Add request-size limits, payload-size limits, output truncation limits,
  import-size limits, and clear errors when limits are exceeded.
- [x] Add audit trail entries for every safety-sensitive action: permission
  decision, session load, replay import, export, memory reveal, hook/plugin
  action, MCP action, headless command, and destructive confirmation.
- [x] Document security disclosure, private-data handling, local-only limits,
  and safe demo guidance in README, SECURITY, and docs.

## Open Source Reference App

- [x] Keep README current with install, safety, quick start, doctor, demo mode,
  architecture, screenshots, and test commands.
- [x] Update architecture docs for every server and UI subsystem.
- [x] Update ACP event map for every normalized event.
- [x] Update safety docs for permissions, sandbox, raw payloads, redaction,
  yolo, hooks, plugins, MCP, memory, and headless runs.
- [x] Update extending docs for panel registry, event handlers, prompt
  templates, and timeline renderers.
- [x] Add example fork recipes for code review console, migration assistant,
  security audit dashboard, release checklist, and plugin demo shell.
- [x] Add screenshots and short demo script.
- [x] Keep `AGENTS.md` aligned with local-main-only project rules.
- [x] Keep changelog updated after each completed section.
- [x] Keep `package-lock.json`, Node engine docs, npm install instructions, and
  CI `npm ci` behavior aligned.
- [x] Add release notes, upgrade notes, compatibility notes, and migration notes
  for every release.
- [x] Add dependency governance: npm audit triage, license review, stale
  dependency review, security update policy, and lockfile integrity checks.
- [x] Add repository governance docs for maintainers, issue triage, support
  boundaries, release ownership, and what data users should never share.
- [x] Add demo assets and screenshots that are deterministic, redacted, and
  reproducible from local fixtures.

## Release, Distribution, And Compatibility

- [x] Define AgentScope versioning, release branch/tag policy, changelog format,
  compatibility matrix, and rollback guidance.
- [x] Display AgentScope version, Grok version, ACP protocol version, build
  mode, and debug/raw state in health output and the UI.
- [x] Add `docs/release.md` steps for deterministic validation, real-Grok
  smoke, screenshots, audit, changelog, tags, GitHub release notes, and
  post-release verification.
- [x] Add release artifact policy for static build output, replay fixtures,
  screenshots, coverage, Playwright artifacts, and what must not be published.
- [x] Add upgrade guidance for forked apps, including stable extension APIs,
  event schema migrations, breaking changes, and deprecation windows.
- [x] Add dependency update workflow for React, Vite, Express, `ws`, Playwright,
  Vitest, TypeScript, and Grok compatibility.
- [x] Add tests or checks that public docs, templates, package scripts, CI, and
  `AGENTS.md` do not reference removed commands or stale paths.

## Accessibility

- [x] Meet WCAG AA contrast.
- [x] Add landmarks for header, nav, main, aside, and footer.
- [x] Give every icon button an accessible label and tooltip.
- [ ] Support keyboard-only operation for every command.
- [x] Add visible focus states.
- [x] Use `aria-live` for high-level streaming status, not every token.
- [x] Ensure color is never the only risk indicator.
- [ ] Make tables/logs navigable and copyable.
- [x] Respect reduced motion.
- [x] Prevent text overflow in buttons, cards, panes, and mobile layouts.
- [ ] Test screen reader names, descriptions, live-region behavior, modal focus
  traps, drawer focus traps, table navigation, and inspector keyboard flow.
- [x] Support 200% zoom, narrow mobile, coarse pointer/touch, high contrast,
  reduced motion, and colorblind-safe risk labels.
- [x] Add automated accessibility checks and manual keyboard smoke tests.

## Testing Contract

- [x] Preserve 100% coverage thresholds for statements, branches, functions,
  and lines.
- [x] Expand unit tests for every new reducer, selector, parser, redactor,
  router, and component state.
- [x] Expand integration tests for Grok process lifecycle, ACP lifecycle,
  WebSocket behavior, reconnect, session load, permission decisions, MCP config,
  hooks/plugins, memory metadata, and setup doctor.
- [ ] Expand Playwright tests for desktop, tablet, mobile, demo mode, real
  WebSocket streaming, prompt send, stop, retry, command palette, inspector,
  filters, session browser, permissions, and export.
- [ ] Maintain 100% E2E coverage for every shipped user workflow: first run,
  setup doctor, connect, reconnect, new session, load session, prompt send,
  streaming, stop, retry, command palette, slash commands, timeline filters,
  timeline search, inspector, permissions, raw-debug off/on, MCP, memory,
  hooks/plugins, DAD, sessions, replay, import, export, settings, local-state
  clear, error recovery, unsupported requests, and safe demo mode.
- [ ] Maintain 100% E2E state coverage for loading, empty, success, running,
  disconnected, reconnecting, error, permission denied, unsupported, redacted,
  raw-debug disabled, raw-debug enabled, degraded capability, and recovery
  states.
- [x] Maintain 100% E2E responsive coverage for desktop, tablet, mobile, 200%
  zoom, reduced motion, high contrast, keyboard-only navigation, and touch/coarse
  pointer flows.
- [x] Maintain 100% E2E artifact coverage: every screenshot, visual diff,
  export, replay bundle, raw-debug panel, and error report used in tests must be
  deterministic and redacted.
- [x] Add visual regression screenshots for key screens and states.
- [x] Add accessibility tests.
- [x] Add keyboard navigation tests.
- [x] Add `npm run test:a11y`, `npm run test:visual`,
  `npm run test:performance`, and `npm run test:security`, and include them in
  `npm run test:all` once stable.
- [ ] Add real-Grok smoke tests for setup, prompt, permission request handling,
  session load, reconnect, MCP status, memory disabled/enabled state, and
  unsupported request fail-closed behavior.
- [ ] Add deterministic mock-Grok fixtures for every normalized event type and
  every error path.
- [x] Add tests for malformed JSON-RPC, unknown methods, unknown notifications,
  partial lines, process crash, port conflict, timeout, backpressure, and
  redaction.
- [x] Add tests for event schema compatibility, replay migrations, export/import
  validation, local-state migrations, storage corruption, and retention/clear
  controls.
- [x] Add performance tests or assertions for huge timelines, large command
  output, session replay, filter/search, raw JSON rendering, and export/import.
- [x] Add security/privacy tests for CSP, origin rejection, payload limits,
  import limits, redaction, audit trail coverage, and no secrets in artifacts.
- [x] Add tests for no skipped or focused tests.
- [x] Add tests that assert no raw payloads appear when debug is disabled.
- [x] Add tests that assert yolo is not used by default.
- [x] Add tests that assert local-only bind by default.
- [x] Add tests that assert unsupported ACP permissions fail closed.

## Required Validation Commands

These commands must pass before any section is called complete:

- [x] `npm run check:grok-docs`
- [x] `npm run check:todo`
- [x] `npm run check:e2e-coverage`
- [x] `npm run check:surface-states`
- [x] `npm run check:schemas`
- [x] `npm run check:docs`
- [x] `npm run doctor`
- [x] `npm run lint`
- [x] `npm run test`
- [x] `npm run test:coverage`
- [x] `npm run test:integration`
- [x] `npm run test:a11y`
- [x] `npm run test:visual`
- [x] `npm run test:performance`
- [x] `npm run test:security`
- [x] `npm run test:e2e`
- [x] `npm run test:e2e:raw`
- [x] `npm run test:real-grok`
- [x] `npm run build`
- [x] `npm run test:all`
- [x] `npm audit --omit=dev`

## Definition Of Done

- [x] Every local Grok source document listed above is mapped in
  `docs/grok-feature-matrix.json`.
- [x] Every mapped source row has an AgentScope UI surface, backend surface,
  tests, and docs.
- [ ] Every ACP and documented Grok extension behavior is either implemented or
  fails closed with visible UI and tests.
- [x] Every TODO row is mapped in the section-level contract matrix with
  implementation, tests, docs, manual verification, and current status.
- [x] Every user-facing TODO row is mapped in the E2E coverage matrix with
  Playwright coverage or an explicit non-browser contract test.
- [x] The UI is a polished timeline-first cockpit, not a panel grid.
- [x] Setup doctor gives clear local remediation for missing Grok, auth, ports,
  workspace, unsafe bind, and sandbox limitations.
- [ ] Sessions can be created, loaded, replayed, inspected, exported, and
  recovered after reconnect.
- [x] Event schemas, local state, exports, imports, replay bundles, and docs
  coverage are versioned, migratable, validated, and drift-checked.
- [ ] Permissions, sandbox, yolo, raw debug, MCP, hooks, plugins, memory,
  subagents, background tasks, terminal diagnostics, config, auth, rules,
  themes, and DAD are all real product surfaces.
- [ ] Performance, reliability, privacy, security, data retention, release,
  dependency, and compatibility requirements are implemented and tested.
- [x] Accessibility, responsive behavior, keyboard control, visual states, and
  error states are tested.
- [x] 100% coverage remains enforced.
- [ ] 100% end-to-end user-flow coverage remains enforced.
- [x] Real Grok smoke tests pass locally.
- [ ] CI passes.
- [x] Changelog and docs reflect the completed section.
- [x] Work is committed locally to `main` with no attribution.
