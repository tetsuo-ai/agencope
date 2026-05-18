# AgentScope TODO: Complete Product Build

AgentScope is a complete local Grok Build ACP cockpit and forkable reference app.
It embeds Grok through `grok agent stdio`, streams ACP and Grok extension activity
into a browser UI, and gives developers a polished surface for watching,
steering, auditing, replaying, testing, and forking Grok-powered agent apps.

This file is the source of truth for the full build. Do not describe the product
as an MVP, public alpha, demo shell, or roadmap-only prototype. Build AgentScope.

## Non-Negotiables

- [ ] Work only on local `main`; do not create branches or worktrees for this
  repository.
- [ ] Commit each completed section locally to `main`.
- [ ] Do not add AI attribution to commits, docs, comments, PR text, issues, or
  generated files.
- [ ] Keep the project MIT licensed.
- [ ] Keep npm, Node 20 LTS, Express, `ws`, Vite, React, TypeScript, plain CSS,
  Vitest, and Playwright.
- [ ] Keep local-only binding by default.
- [ ] Start Grok with `grok agent stdio`.
- [ ] Never enable `--yolo` by default.
- [ ] Keep raw ACP payloads disabled unless `AGENTSCOPE_DEBUG_RAW=1`.
- [ ] Fail closed on every unsupported ACP or Grok extension request and render
  the denial visibly in the UI.
- [ ] Keep 100% statements, branches, functions, and lines coverage thresholds.
- [ ] Never lower coverage thresholds, exclude app code to pass coverage, or add
  test-only production paths.
- [ ] Keep 100% end-to-end user-flow coverage: every user-visible workflow,
  state, safety boundary, failure mode, and responsive layout must be mapped to
  Playwright coverage or an explicit non-browser contract test.
- [ ] Redact secrets everywhere: config, env, headers, MCP credentials, auth
  state, tool args, logs, raw payloads, exports, screenshots, and test fixtures.
- [ ] Do not read or expose private Grok credential files such as
  `~/.grok/auth.json` or `~/.grok/mcp_credentials.json`; only show presence,
  health, and redacted metadata.
- [ ] Do not silently defer any item in this TODO. If Grok changes or a behavior
  cannot be implemented, add a failing contract row with the reason and tests.
- [ ] Every user-visible surface must define loading, empty, success, error,
  disconnected, permission-denied, unsupported, and raw-debug-off states.
- [ ] Every persisted, imported, exported, cached, or replayed data shape must
  be schema-versioned, redacted, validated, migratable, and deletable.
- [ ] Every browser/server API boundary must validate input shape, reject
  unknown fields safely where appropriate, and fail closed on unsupported
  commands.

## Completion Contract

Every section below is incomplete until implementation, tests, docs, manual
verification, and contract coverage exist together.

- [ ] Create a section-level contract matrix that maps every TODO row to
  source docs, target files, UI surfaces, backend surfaces, tests, docs, manual
  verification, status, and notes.
- [ ] Create `docs/e2e-coverage.md` and `docs/e2e-coverage-matrix.json` mapping
  every user-facing TODO row to Playwright projects, viewport coverage, mock
  Grok fixture coverage, raw-debug coverage, real-Grok coverage when required,
  accessibility coverage, visual coverage, and manual verification.
- [ ] Create `scripts/check-todo-contract.ts` to fail when any TODO row lacks a
  mapped implementation path, test path, documentation path, or explicit
  failing/blocked contract reason.
- [ ] Add `npm run check:todo` and include it in `npm run test:all`.
- [ ] Create `scripts/check-e2e-coverage.ts`, add
  `npm run check:e2e-coverage`, and fail when any user-facing TODO row lacks
  end-to-end coverage or an explicit non-browser contract test.
- [ ] Create schema contract files for AgentScope events, WebSocket messages,
  HTTP endpoints, export bundles, replay bundles, local state, and extension
  APIs.
- [ ] Create `scripts/check-schema-contract.ts`, add `npm run check:schemas`,
  and include it in `npm run test:all`.
- [ ] Create `scripts/check-docs-contract.ts`, add `npm run check:docs`, and
  fail when README, docs, AGENTS, TODO, `.env.example`, package scripts, or CI
  reference stale paths, commands, event names, env vars, or safety claims.
- [ ] Require each product surface to document edge cases separately from
  happy-path behavior: malformed input, huge input, missing local files,
  permission denial, disconnected Grok, reconnect, stale data, redaction, and
  unsupported extension methods.
- [ ] Require row-level manual verification notes for UI flows, local process
  behavior, raw-debug behavior, real Grok behavior, and safety-sensitive
  actions.
- [ ] Block completion when implementation uses placeholder fixtures, static
  fake data, unrendered registry entries, or TODO comments for a required
  product surface.
- [ ] Keep `AGENTS.md`, `TODO.md`, docs, package scripts, CI, and validation
  commands synchronized through an executable drift check.

## Source Documentation Coverage

Every documented Grok feature must map to an AgentScope surface, backend path,
test path, and user-facing documentation. The coverage matrix must be executable
so new Grok docs cannot be ignored.

- [ ] Create `docs/grok-doc-coverage.md` with a row for every heading in each
  source document below.
- [ ] Create `docs/grok-feature-matrix.json` with fields for `source`,
  `heading`, `requiredBehavior`, `uiSurface`, `serverSurface`, `tests`,
  `docs`, `status`, and `notes`.
- [ ] Create `scripts/check-grok-doc-coverage.ts` to fail when any source
  heading has no mapped AgentScope behavior, tests, and docs.
- [ ] Add `npm run check:grok-docs` and include it in `npm run test:all`.
- [ ] Snapshot the local Grok docs inventory with file path, line count, hash,
  and Grok version when available.
- [ ] Re-run the inventory in CI when docs are vendored or fixtures change.
- [ ] Document how maintainers update the matrix when Grok adds features.
- [ ] Fail the coverage check when a source heading disappears, changes hash,
  gains unmapped child headings, or maps only to placeholder UI.
- [ ] Record source availability and fallback behavior when local Grok docs are
  missing, partially installed, or from an unsupported Grok version.
- [ ] Keep a compatibility matrix for AgentScope version, Grok version, ACP
  protocol version, Node version, browser targets, and supported OS families.

### Required Local Grok Sources

- [ ] Cover `~/.grok/README.md`: install, auth, TUI, headless mode, ACP SDK,
  config, AGENTS.md, skills, agent profiles, subagents, plugins, hooks, custom
  models, MCP, memory, sandbox, introspection, compatibility, built-in tools,
  sessions, file locations, env vars, completions, and troubleshooting.
- [ ] Cover `~/.grok/CHANGELOG.md`: version notes and compatibility checks.
- [ ] Cover `~/.grok/docs/user-guide/01-getting-started.md`: install, first
  launch, prompt use, file references, permissions, sessions, scrollback, tools,
  slash commands, headless mode, and project rules.
- [ ] Cover `~/.grok/docs/user-guide/02-authentication.md`: browser login,
  reauth, API key, OIDC, external auth provider, device code, token refresh,
  hot reload, auth precedence, debug logging, and common fixes.
- [ ] Cover `~/.grok/docs/user-guide/03-keyboard-shortcuts.md`: simple mode,
  Vim mode, scrollback navigation, folding, copying, focus, model picker,
  cancel, auto-approve, session picker, command palette, welcome screen,
  shortcuts bar, mouse support, and destructive double-confirmation.
- [ ] Cover `~/.grok/docs/user-guide/04-slash-commands.md`: `/new`, `/load`,
  `/compact`, `/context`, `/session-info`, `/exit`, `/home`, `/share`,
  `/rename`, `/model`, `/always-approve`, `/yolo`, `/multiline`,
  `/compact-mode`, `/plan`, `/flush`, `/dream`, `/hooks`, `/plugins`,
  `/imagine`, `/imagine-video`, `/loop`, `/theme`, `/feedback`, `/btw`,
  `/mcps`, `/terminal-setup`, skill commands, qualified skill names, and
  autocomplete.
- [ ] Cover `~/.grok/docs/user-guide/05-configuration.md`: precedence, CLI
  flags, env vars, `config.toml`, `pager.toml`, tool timeouts, auth, custom
  models, MCP, memory, subagents, skills, plugins, notifications, telemetry,
  enterprise config, keyboard limitations, file locations, and project-scoped
  config.
- [ ] Cover `~/.grok/docs/user-guide/06-theming.md`: built-in themes, live
  theme switching, truecolor detection, quantization, cursor color, compact
  mode, syntax highlighting, scrollback layout, scrollbars, folding, animation,
  block styling, prompt styling, todo badges, terminal behavior, and plugin UI.
- [ ] Cover `~/.grok/docs/user-guide/07-mcp-servers.md`: stdio MCP, HTTP/SSE
  MCP, streamable HTTP session headers, CLI management, project-scoped MCP,
  source priority, tool naming, live enable/disable, tool discovery, OAuth,
  env expansion, static bearer headers, timeouts, troubleshooting, and debug
  logging.
- [ ] Cover `~/.grok/docs/user-guide/08-skills.md`: skill discovery order,
  `.gitignore` filtering, extra paths, `SKILL.md` frontmatter, `/skillify`,
  `/create-skill`, skill slash commands, automatic invocation, `grok inspect`,
  bundled/plugin skills, and best practices.
- [ ] Cover `~/.grok/docs/user-guide/09-plugins.md`: plugin layout, locations,
  modal tabs, marketplace sources, install/update/uninstall/reload,
  enable/disable, conflicts, trust model, disabled plugins UI, `grok inspect`,
  and keyboard controls.
- [ ] Cover `~/.grok/docs/user-guide/10-hooks.md`: hook locations, trust,
  events, JSON format, matchers, command hooks, HTTP hooks, stdin envelope,
  stdout decisions, exit codes, fail-open hook errors, env vars, modal
  management, slash commands, annotations, reload, security notes, and
  troubleshooting.
- [ ] Cover `~/.grok/docs/user-guide/11-project-rules.md`: supported rule
  filenames, discovery order, precedence, auto-loading, directory scoping,
  `--rules`, size limits, `.gitignore` behavior, `.grok/` project directory,
  and `grok inspect`.
- [ ] Cover `~/.grok/docs/user-guide/12-memory.md`: enable/disable priority,
  memory file locations, SQLite index, automatic saves, `/flush`, remember,
  forget, recall, direct editing, `/memory` modal, notifications, `/dream`,
  first-turn injection, post-compaction search, memory tools, hybrid scoring,
  temporal decay, MMR, CLI commands, config reference, staleness warnings, file
  watcher, and troubleshooting.
- [ ] Cover `~/.grok/docs/user-guide/13-headless-mode.md`: `-p`, model, cwd,
  sessions, output formats, tool allowlists, disallowed tools, max turns,
  effort, permission mode, allow/deny rules, JSON, streaming JSON, stdin,
  CI patterns, exit codes, env vars, and yolo risk.
- [ ] Cover `~/.grok/docs/user-guide/14-agent-mode.md`: ACP lifecycle,
  `initialize`, `session/new`, `session/load`, `session/prompt`,
  `session/update`, permissions, rich updates, multi-client routing, stdio
  transport, server mode, relay mode, SDK references, compatible clients, and
  every documented `x.ai/*` extension category.
- [ ] Cover `~/.grok/docs/user-guide/15-subagents.md`: enable/disable,
  `task` tool, built-in types, personas, IO contracts, capability modes,
  context inheritance, resume, worktree isolation, config, task pane, catalog,
  depth limits, and appropriate use.
- [ ] Cover `~/.grok/docs/user-guide/16-sessions.md`: storage layout, session
  metadata, updates JSONL, chat history, plan state, rewind points, signals,
  feedback, compaction checkpoints, subagent sessions, `/new`, `/exit`, `/load`,
  `/rewind`, `/compact`, `/session-info`, headless session flags, ACP session
  methods, `grok sessions`, sharing, worktree sessions, disk usage, and tips.
- [ ] Cover `~/.grok/docs/user-guide/17-sandbox.md`: built-in profiles,
  sensitive path protection, custom profiles, platform support, network
  restrictions, irreversible startup enforcement, event logs, trade-offs, and
  when each profile is appropriate.
- [ ] Cover `~/.grok/docs/user-guide/18-plan-mode.md`: plan mode entry,
  plan-only write constraints, plan file location, approval dialog, review
  comments, lifecycle states, auto-approval of plan edits, compaction behavior,
  and when plan mode applies.
- [ ] Cover `~/.grok/docs/user-guide/19-background-tasks.md`: background
  commands, task IDs, output polling, blocking waits, kill, Ctrl+G demotion,
  `/loop`, monitor tool, persistent monitors, volume control, scheduler create,
  scheduler list, scheduler delete, queue pane, and best practices.
- [ ] Cover `~/.grok/docs/user-guide/20-terminal-support.md`: truecolor
  checks, tmux settings, terminal diagnostics, detected terminals, clipboard
  behavior, OSC 52, SSH, alternate screen, Zellij conflicts, Byobu limitations,
  and terminal setup guidance.
- [ ] Cover `~/.grok/hooks/README.md`: installed hooks, reload behavior,
  extension guidance, logs, markers, and hook philosophy.
- [ ] Cover `~/.grok/bundled/agents/general-purpose.md`,
  `~/.grok/bundled/agents/explore.md`, and `~/.grok/bundled/agents/plan.md`:
  built-in role descriptions, capabilities, and how they appear in AgentScope.
- [ ] Cover `~/.grok/installed-plugins/dad-c158600c/README.md`: DAD install,
  commands, modes, runtime data, safety boundaries, doctor checks, validation,
  and evidence-gated supervision.

## Product Architecture

- [ ] Keep the browser as a client only; Node owns the Grok stdio process.
- [ ] Split server modules into process management, JSON-RPC transport,
  protocol client, extension method router, session store, config reader,
  redaction layer, diagnostics, and WebSocket API.
- [ ] Split frontend modules into normalized event store, timeline selectors,
  command registry, panel registry, fixture/demo mode, and UI components.
- [ ] Define a stable AgentScope event schema for all ACP and Grok extension
  events.
- [ ] Version the AgentScope event schema and provide migrations for replay
  bundles, exported transcripts, local state, and older saved sessions.
- [ ] Validate every WebSocket, HTTP, JSON-RPC, import, export, and local-state
  payload at the boundary before it reaches app logic.
- [ ] Preserve original event ordering and causal links while allowing filtered
  and grouped UI views.
- [ ] Assign monotonic sequence numbers, correlation IDs, parent IDs, target
  client IDs, session IDs, and source labels wherever the source data supports
  them.
- [ ] Store enough metadata to replay sessions deterministically without Grok.
- [ ] Define `.agentscope/` local state schemas, migrations, retention policy,
  corruption recovery, backup/export behavior, and safe deletion behavior.
- [ ] Define browser storage policy for prompt drafts, UI preferences, selected
  panels, recent sessions, and demo fixtures without storing secrets.
- [ ] Define performance budgets for startup, prompt send, event ingestion,
  timeline rendering, session replay, export, import, and memory usage.
- [ ] Provide a typed extension API for forked apps to register panels, prompt
  templates, event handlers, and custom timeline renderers.
- [ ] Provide typed extension API versioning, capability negotiation, conflict
  handling, and deprecation behavior.
- [ ] Document every fork point with examples.

## ACP And Grok Runtime

- [ ] Implement a complete JSON-RPC 2.0 transport with request IDs,
  notifications, response correlation, parse failures, stderr capture,
  shutdown, restart, timeouts, cancellation, and backpressure.
- [ ] Handle huge lines, split lines, non-UTF-8-looking output, invalid JSON,
  duplicate IDs, late responses, unknown responses, process spawn errors, and
  child stdin backpressure without crashing.
- [ ] Implement `initialize` capability negotiation and persist negotiated
  capabilities.
- [ ] Persist protocol version, server info, capability flags, compatibility
  warnings, and negotiated extension support.
- [ ] Implement `session/new` with workspace, MCP server config, model metadata,
  and initial state.
- [ ] Implement `session/load` with explicit session ID, workspace validation,
  failure states, and UI recovery.
- [ ] Implement `session/prompt` with text parts, future attachments, in-flight
  state, cancellation, final result, and reconnect behavior.
- [ ] Add prompt queue policy, duplicate submit prevention, stop/cancel
  semantics, retry semantics, and idempotent recovery after reconnect.
- [ ] Normalize every documented `session/update` type: agent message chunks,
  thought chunks, tool calls, plan entries, permission requests, errors,
  session notifications, and unknown updates.
- [ ] Normalize file changes, diffs, terminal tasks, background tasks, MCP tool
  calls, memory events, hook events, plugin events, subagent events, model
  changes, compaction, rewind, sharing, and telemetry/status events when Grok
  exposes them.
- [ ] Preserve raw payloads only when `AGENTSCOPE_DEBUG_RAW=1`.
- [ ] Apply size limits, truncation metadata, redaction, and copy/export guards
  to raw payloads, normalized args, command output, stderr, and tool results.
- [ ] Add a typed router for every documented Grok `x.ai/*` extension category:
  filesystem, git, git worktree, search, terminal, code navigation, session,
  conversation/history, rewind, compaction, auth, feedback, telemetry, and
  share session.
- [ ] Add extension-router capability discovery, method allowlists, request
  schemas, response schemas, error schemas, and audit events.
- [ ] For extension methods AgentScope cannot safely execute yet, fail closed
  with a visible timeline event, inspector details, and test coverage.
- [ ] Add multi-client routing support for `_meta.targetClientId`.
- [ ] Ensure multi-client routing prevents cross-client leaks of prompts,
  permission requests, raw payloads, and session metadata.
- [ ] Add process lifecycle events for spawn, ready, stderr, exit, crash,
  reconnect, restart, and shutdown.
- [ ] Add graceful shutdown for HTTP, WebSocket, runtime, pending prompts,
  pending JSON-RPC requests, background polling, and child process cleanup.
- [ ] Add real Grok compatibility tests for the ACP lifecycle.

## Setup Doctor

- [ ] Add `npm run doctor`.
- [ ] Build `SetupDoctor.tsx` as a first-run and persistent diagnostics surface.
- [ ] Check Node version, npm version, package install, Grok binary path,
  `grok --version`, `grok agent stdio` startup, auth presence, workspace path,
  port availability, local bind address, env vars, raw debug mode, and sandbox
  availability.
- [ ] Check supported OS, browser support, filesystem permissions, workspace
  readability, `.agentscope/` writability when local state is enabled, disk
  space, lockfile/package integrity, Playwright browser install, and CI/runtime
  parity.
- [ ] Detect missing Grok install and render the official install command from
  the local docs.
- [ ] Detect missing or expired auth without exposing tokens.
- [ ] Detect port conflicts for Vite and the WebSocket server with clear
  remediation.
- [ ] Detect stale or incompatible Grok versions, unsupported ACP protocol
  versions, missing required capabilities, and extension-method mismatches.
- [ ] Detect unsafe public bind addresses.
- [ ] Detect unsupported OS/platform sandbox status.
- [ ] Detect `.envrc` and environment loading behavior.
- [ ] Detect unsafe env/config values such as raw debug enabled, yolo args,
  public hostnames, secret-looking values in displayable config, and invalid
  MCP JSON.
- [ ] Add doctor JSON output for tests and CI.
- [ ] Add doctor remediation actions with copyable commands and docs links for
  every failed check.
- [ ] Add unit, integration, and Playwright tests for every doctor outcome.

## UI Vision

AgentScope must feel like a Grok Build ACP cockpit: a dense, beautiful local
operations console for live agent runs. The center timeline is the product. The
side panels explain, steer, and audit the timeline.

- [ ] Replace the current two-column panel stack with a three-pane cockpit.
- [ ] Add a top system bar with identity, connection, model, workspace, session,
  sandbox, memory, raw debug, and yolo state.
- [ ] Add a left rail for sessions, workspace, prompt templates, command
  palette, saved runs, setup doctor, and primary navigation.
- [ ] Add a center run timeline for user prompts, assistant messages, thoughts,
  tool calls, plans, permissions, file changes, terminal tasks, background
  tasks, MCP calls, memory events, hooks, plugin events, session events, and
  errors.
- [ ] Add a right inspector rail for the selected timeline item with summary,
  payload, audit, related events, copy actions, and redacted raw JSON.
- [ ] Add a sticky bottom prompt dock with templates, slash autocomplete, mode
  toggles, safety profile, send, stop, retry, and plan controls.
- [ ] Add tablet layout with collapsed icon rail and inspector drawer.
- [ ] Add mobile layout with timeline first, prompt dock sticky bottom,
  full-screen inspector sheet, and tabbed secondary panels.
- [ ] Add polished deterministic demo mode for screenshots, docs, and tests
  without needing Grok.
- [ ] Add app-level error boundaries for shell, timeline, inspector, panels, and
  extension-rendered content.
- [ ] Add timeline virtualization or equivalent rendering strategy for huge
  sessions, high-frequency token streams, large command outputs, and imported
  replay bundles.
- [ ] Preserve selected item, filters, scroll position, prompt draft, and panel
  state across reconnects and responsive layout changes without storing
  secrets.
- [ ] Ensure no mobile or desktop overflow, overlapping text, or unreadable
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
- [ ] Add light theme support if the Grok theme matrix requires it.
- [ ] Add compact density mode mapped to Grok compact-mode behavior.
- [x] Add syntax highlighting styles for code blocks and diffs.
- [x] Add accessible focus rings, hover states, selected states, disabled states,
  loading states, empty states, and error states.
- [x] Respect `prefers-reduced-motion`.
- [x] Add visual regression screenshots for desktop, tablet, and mobile.
- [ ] Support 200% browser zoom, high-contrast mode, touch targets, reduced
  transparency needs, and readable code blocks on small screens.
- [ ] Define print/export transcript styles for Markdown, JSON preview, and
  local static replay views.

## Core UI Components

- [ ] Build `RunTimeline.tsx`.
- [ ] Build `TimelineItem.tsx`.
- [ ] Build `InspectorRail.tsx`.
- [ ] Build `PromptDock.tsx`.
- [ ] Build `CommandPalette.tsx`.
- [ ] Build `SetupDoctor.tsx`.
- [ ] Build `SessionBrowser.tsx`.
- [ ] Build `PermissionCockpit.tsx`.
- [ ] Build `EventInspector.tsx`.
- [ ] Build `DiffViewer.tsx`.
- [ ] Build `ConnectionRecoveryPanel.tsx`.
- [ ] Build `LocalStateManager.tsx`.
- [ ] Build `PerformanceDiagnosticsPanel.tsx`.
- [ ] Build `McpExplorer.tsx` from real config and runtime status.
- [ ] Build `MemoryBrowser.tsx` from real memory metadata and search results.
- [ ] Build `HookPluginInspector.tsx` from real inspect/config data.
- [ ] Build `BackgroundTasksPanel.tsx`.
- [ ] Build `SubagentsPanel.tsx`.
- [ ] Build `SandboxPanel.tsx`.
- [ ] Build `ConfigPanel.tsx`.
- [ ] Build `TerminalDiagnosticsPanel.tsx`.
- [ ] Build `HeadlessLab.tsx`.
- [ ] Build `RulesInspector.tsx`.
- [ ] Build `ThemeSettings.tsx`.
- [ ] Build `ExportDialog.tsx`.
- [ ] Keep `EventLog.tsx` as an advanced/debug table, not the primary UI.

## Interaction Model

- [ ] Clicking any timeline item selects it and opens the inspector.
- [ ] Add filters for thoughts, tools, permissions, raw debug, terminal, MCP,
  memory, hooks, plugins, sessions, plans, background tasks, and errors.
- [ ] Add timeline search across text, tool names, paths, IDs, commands, and
  normalized payload fields.
- [ ] Add follow-stream toggle.
- [ ] Pause auto-scroll when the user scrolls upward.
- [ ] Add copy actions for session ID, event JSON, tool args, tool result,
  markdown transcript, and redacted raw payload.
- [ ] Add export transcript as Markdown and JSON.
- [ ] Add stop current turn.
- [ ] Add retry prompt.
- [ ] Add reconnect and restore last session state.
- [ ] Add prompt draft persistence, prompt history, command history, recent
  sessions, recent workspaces, and user-reset controls without storing secrets.
- [ ] Add undo/restore affordances where actions are reversible, and clear
  irreversible warnings where they are not.
- [ ] Add double-confirmation for destructive actions: rewind, kill task,
  clear run, discard, worktree apply/remove, memory delete, plugin uninstall,
  and hook remove.
- [ ] Add keyboard shortcuts: `Ctrl+K` command palette, `Ctrl+Enter` send,
  `Esc` close modal/drawer, `/` focus command autocomplete, and documented
  navigation shortcuts.
- [ ] Ensure every mouse action has a keyboard path.

## Sessions And Replay

- [ ] Read session summaries from `~/.grok/sessions/` without exposing secrets.
- [ ] List recent sessions across workspaces.
- [ ] Filter sessions by workspace, title, model, date, status, and parent.
- [ ] Load a session by ID through ACP.
- [ ] Load a session from the browser UI with clear failure states.
- [ ] Render session metadata: title, model, timestamps, message count, parent,
  turn count, token usage, and disk footprint.
- [ ] Replay `updates.jsonl` into the AgentScope timeline.
- [ ] Replay sessions with stable ordering, deterministic IDs, schema
  migrations, redaction, malformed-entry quarantine, and progress reporting for
  large files.
- [ ] Show chat history and plan state when present.
- [ ] Show rewind points as destructive actions requiring confirmation.
- [ ] Show session corruption, missing files, unsupported schema versions,
  permission gaps, and redaction warnings as recoverable UI states.
- [ ] Support compaction checkpoint events.
- [ ] Support session sharing through the documented method when available.
- [ ] Support rename if the extension method is available; otherwise fail closed.
- [ ] Support subagent child session links.
- [ ] Add local session indexing, refresh, retention, clear-history, and
  workspace-scoped privacy controls.
- [ ] Add tests for malformed, partial, huge, unknown, migrated, redacted,
  corrupted, and unsupported-version session files.

## Prompt, Slash Commands, And Command Palette

- [ ] Implement slash-command autocomplete with command name, description,
  argument hint, source, and conflict handling.
- [ ] Show built-in commands and skill commands in one palette.
- [ ] Support qualified skill names such as `/local:name` and `/user:name`.
- [ ] Route commands that ACP supports to the backend.
- [ ] Render unsupported commands as blocked with a clear reason.
- [ ] Add prompt templates for repo exploration, code review, security audit,
  migration plan, release checklist, test repair, and docs update.
- [ ] Add multiline mode.
- [ ] Add attachments/file reference UI for future `@file` support.
- [ ] Add prompt safety preview that shows workspace, mode, raw-debug state,
  yolo state, likely tool risk, and whether the prompt is read-only guidance or
  enforced policy.
- [ ] Add draft autosave, clear draft, restore last draft, and paste-large-text
  handling.
- [ ] Add `/btw` behavior if ACP exposes it; otherwise record as unsupported.
- [ ] Add `/theme`, `/mcps`, `/hooks`, `/plugins`, `/memory`, `/plan`, and
  `/terminal-setup` palette actions that open AgentScope panels.
- [ ] Add tests for autocomplete, command routing, unsupported commands, and
  keyboard behavior.

## Permissions, Safety, And Sandbox

- [ ] Build a complete permission request model for read, write, execute,
  network, MCP, terminal, filesystem, git, worktree, memory, hook, plugin, and
  unknown operations.
- [ ] Render risk labels with icon, text, and color.
- [ ] Approve/deny supported permission requests.
- [ ] Fail closed on unsupported permission requests.
- [ ] Record every permission request and decision in an audit trail.
- [ ] Add permission policy editor for allow/deny rules when Grok exposes safe
  support; otherwise render policy editing as unsupported and blocked.
- [ ] Support one-time, session-scoped, workspace-scoped, and time-bounded
  approvals only when the underlying permission model supports them.
- [ ] Export the permission audit trail with redaction and correlation IDs.
- [ ] Show permission rules from `--allow` and `--deny` when available.
- [ ] Detect and warn on yolo mode.
- [ ] Keep yolo off by default.
- [ ] Show sandbox profile, profile fields, sensitive path protection, network
  restrictions, platform support, and event log status.
- [ ] Read sandbox events from `~/.grok/sandbox-events.jsonl` when present.
- [ ] Show custom sandbox profile summaries from sandbox config without secrets.
- [ ] Add tests for unsupported requests, deny precedence, redaction, yolo
  warnings, sandbox unavailable state, and sandbox violations.

## Tools, Terminal, Background Tasks, And Scheduler

- [ ] Normalize tool calls for built-in tools and MCP tools.
- [ ] Render read, edit, write, grep, web, todo, task, memory, terminal, and
  unknown tool calls with distinct timeline cards.
- [ ] Render file changes, diffs, created/deleted/renamed files, git status,
  git diff, and apply-patch-like operations with risk labels and inspector
  detail.
- [ ] Render command output with truncation, copy, expand, and inspector tabs.
- [ ] Sanitize ANSI, control characters, binary-looking output, secret-looking
  output, and extremely long lines before display or export.
- [ ] Track foreground command lifecycle.
- [ ] Track background command lifecycle and task IDs.
- [ ] Poll and display background task output.
- [ ] Implement kill task with confirmation.
- [ ] Render monitor events and volume-stop warnings.
- [ ] Render `/loop` and scheduler-created tasks.
- [ ] Support scheduler list/delete where available.
- [ ] Build queue pane parity for active background tasks, monitors, scheduled
  tasks, next fire time, and event count.
- [ ] Build terminal diagnostics for truecolor, tmux, SSH, clipboard, OSC 52,
  alternate screen, Zellij, Byobu, and known terminal brands.
- [ ] Add tests for long output, binary-looking output, ANSI output, failures,
  timeout, cancellation, and background completion.

## MCP Explorer

- [ ] Discover MCP servers from native Grok config, project `.grok/config.toml`,
  `.claude.json`, and `.mcp.json`.
- [ ] Preserve documented source priority.
- [ ] Redact env, headers, tokens, URLs with credentials, and connection strings.
- [ ] Show stdio, HTTP/SSE, and streamable HTTP transports.
- [ ] Show enabled/disabled state, startup timeout, tool timeout, per-tool
  timeouts, env expansion, and source path.
- [ ] Show runtime status: running, stopped, disabled, auth error, crashed, and
  unknown.
- [ ] Show OAuth required/authenticated/failed state without exposing tokens.
- [ ] Show namespaced tools and descriptions.
- [ ] Show MCP resources, prompts, sampling capabilities, tool input schemas,
  output schemas, and per-server capability summaries when discoverable.
- [ ] Validate MCP config without launching unsafe commands unless the user
  explicitly runs a safe diagnostic.
- [ ] Support live enable/disable where ACP exposes it; otherwise fail closed.
- [ ] Add `search_tool` and `use_tool` events to timeline and inspector.
- [ ] Add tests for config precedence, redaction, OAuth state, duplicate names,
  disabled servers, tool naming, and malformed config.

## Skills, Agents, Subagents, And Personas

- [ ] Discover skills from local, repo, user, Claude-compatible, and plugin
  locations.
- [ ] Respect documented priority and `.gitignore` filtering.
- [ ] Parse skill frontmatter and render name, description, path, scope,
  arguments, allowed tools, user-invocable state, and plugin source.
- [ ] Render skill content previews only after explicit user action and with
  secret/path redaction.
- [ ] Render `/skillify` and `/create-skill` flows when observable.
- [ ] Render bundled and plugin skills.
- [ ] Discover built-in agents and roles.
- [ ] Discover custom roles and personas from config and `.grok/` files.
- [ ] Render subagent task tree with parent/child lineage.
- [ ] Render subagent capability mode, model, persona, fork context, resume
  source, status, output, and child session link.
- [ ] Render subagent depth warnings.
- [ ] Represent worktree-isolated subagent sessions without creating worktrees
  from AgentScope by default.
- [ ] Add tests for priority, conflicts, missing persona fail-closed behavior,
  task completion, task failure, and nested task display.

## Hooks, Plugins, Marketplace, And DAD

- [ ] Discover hooks from global, project, Claude-compatible, plugin, and custom
  locations.
- [ ] Show trust requirements for project hooks and plugins.
- [ ] Render hook event, matcher, type, command or URL, timeout, source, enabled
  state, status, and last result.
- [ ] Render hook annotations in the timeline.
- [ ] Render hook stdin envelopes, stdout decisions, exit code behavior,
  fail-open errors, reload state, and trust state without leaking env secrets.
- [ ] Support reload, enable/disable, add, remove, trust, and untrust when safe
  and available; otherwise fail closed.
- [ ] Show hook errors as fail-open hook failures, not as permission approvals.
- [ ] Discover plugins from project, user, CLI, extra paths, and marketplace
  sources.
- [ ] Support marketplace unavailable, offline, duplicate plugin, unsigned or
  untrusted plugin, version mismatch, and update conflict states.
- [ ] Render plugin name, version, scope, description, skills, agents, hooks,
  MCP servers, LSP servers, conflicts, trust, enabled state, and marketplace
  source.
- [ ] Support plugin install/update/uninstall/reload/trust actions when safe and
  available; otherwise fail closed.
- [ ] Build DAD panel for install status, doctor checks, `/dad` commands,
  modes, runtime data, event traces, evidence gates, pause/resume/repair/stop,
  safety boundaries, and validation.
- [ ] Add tests for hook matching, malformed hook JSON, HTTP hook display,
  plugin conflicts, untrusted executable components, marketplace failures, and
  DAD unavailable/available states.

## Memory Browser

- [ ] Detect memory enablement from flags, env, config, and runtime events.
- [ ] Show force-disabled state from `--no-memory` or `GROK_MEMORY=0`.
- [ ] Render global, workspace, and session memory metadata without exposing
  sensitive contents by default.
- [ ] Add explicit user-controlled preview for memory files with redaction.
- [ ] Add memory search UI for query, source, score, recency, and snippet.
- [ ] Never preview memory contents automatically; require explicit reveal,
  redaction, and clear source labeling.
- [ ] Render first-turn injection and post-compaction memory events.
- [ ] Render `/flush` and `/dream` events and output paths.
- [ ] Render staleness warnings.
- [ ] Render file watcher state.
- [ ] Support opening/editing/deleting memory only through explicit safe actions
  with confirmation and redaction.
- [ ] Add memory retention, clear, export, import, stale-index rebuild, and
  disabled-by-policy states.
- [ ] Add tests for disabled memory, missing files, malformed session logs,
  stale entries, redaction, search scoring display, and delete confirmation.

## Configuration, Auth, Models, Rules, And Themes

- [ ] Build a read-only config overview with precedence: CLI flags, env,
  `config.toml`, remote settings, defaults.
- [ ] Show effective settings for model, UI, features, session, tools, MCP,
  memory, subagents, skills, plugins, notifications, telemetry, and enterprise
  deployment.
- [ ] Redact every secret-like value.
- [ ] Show auth method: browser, API key, OIDC, external provider, device code,
  automatic refresh, hot reload, and failure states without tokens.
- [ ] Show auth freshness, token-source precedence, reauth-needed state, and
  configured provider metadata without reading private token files.
- [ ] Show model catalog, built-in/custom model metadata, context window, and
  active model.
- [ ] Support model switch through ACP when available; otherwise fail closed.
- [ ] Inspect project rules from supported filenames and show discovery order,
  token counts, precedence, truncation warnings, and `.gitignore` filtering.
- [ ] Render `.grok/` project directory features: config, skills, plugins,
  agents, hooks, LSP, sandbox.
- [ ] Add theme settings for GrokNight, GrokDay, TokyoNight, RosePineMoon,
  custom web themes, compact mode, syntax styles, and density.
- [ ] Add notification config overview and terminal support mapping.
- [ ] Add browser/support settings for density, theme, reduced motion, raw-debug
  visibility, default panel layout, and local state reset.
- [ ] Add tests for precedence, secret redaction, missing config, invalid TOML,
  rule discovery, theme switching, compact mode, and auth states.

## Headless Lab And Automation

- [ ] Add a Headless Lab that documents and optionally runs safe `grok -p`
  commands from the UI.
- [ ] Headless Lab must be command-builder driven; do not add arbitrary shell
  execution.
- [ ] Support plain, JSON, and streaming JSON output display.
- [ ] Show session ID extraction and resume examples.
- [ ] Show tool allowlist, disallowed tools, max turns, effort, permission mode,
  allow rules, and deny rules.
- [ ] Warn strongly before any yolo headless run.
- [ ] Add dry-run/copy-only mode for risky headless commands and explicit
  confirmation before any command that can write, execute tools, or use yolo.
- [ ] Provide CI/pre-commit/script examples in docs.
- [ ] Add tests for output parsing, malformed streaming JSON, nonzero exit,
  yolo warning, and permission rule display.

## Observability, Debugging, And Export

- [ ] Add a normalized event log with filters, search, timestamps, durations,
  sequence numbers, source, severity, and correlation IDs.
- [ ] Add raw payload inspector gated by `AGENTSCOPE_DEBUG_RAW=1`.
- [ ] Add redaction tests for raw payloads.
- [ ] Add server diagnostics for stdio, WebSocket, HTTP health, process state,
  reconnect attempts, and active clients.
- [ ] Add client diagnostics for render errors, reconnect attempts, dropped
  messages, event backlog, current filters, selected item, and storage state.
- [ ] Add bounded in-memory diagnostics so debugging large sessions does not
  leak or retain private content indefinitely.
- [ ] Add export to Markdown transcript.
- [ ] Add export to JSON replay bundle.
- [ ] Add import/replay of JSON replay bundle.
- [ ] Version exported bundles, validate imports before rendering, redact
  secrets by default, and show warnings for unsupported bundle versions.
- [ ] Add shareable local static replay viewer if feasible without secrets.
- [ ] Add deterministic fixtures for all event types.

## Performance, Reliability, And Local Data

- [ ] Define performance budgets for first paint, initial connection, prompt
  submit, event ingestion, timeline append, filter/search, session replay,
  export, import, and memory usage.
- [ ] Virtualize or incrementally render timelines, event logs, inspectors,
  terminal output, raw JSON, and session lists for large data sets.
- [ ] Add backpressure handling from Grok stdio through runtime fanout to
  WebSocket clients and React state updates.
- [ ] Add bounded retention for in-memory events, local state, debug logs,
  exports, screenshots, and replay fixtures.
- [ ] Add user controls to clear local AgentScope state, prompt history, recent
  workspaces, cached diagnostics, demo state, and replay imports.
- [ ] Add `.agentscope/` corruption recovery, schema migration, version
  rollback handling, and safe deletion.
- [ ] Add browser storage migration, reset, disabled-storage, private browsing,
  quota exceeded, and multi-tab behavior.
- [ ] Add network/process reliability handling for reload, sleep/wake, lost
  WebSocket, server restart, Grok crash, slow Grok startup, and duplicate
  clients.
- [ ] Add tests and smoke fixtures for huge timelines, bursty token streams,
  large command output, huge session replay, storage corruption, quota errors,
  reconnect storms, and process crash recovery.

## Security, Privacy, And Abuse Resistance

- [ ] Maintain a threat model for local process ownership, browser bridge,
  WebSocket origins, ACP host requests, MCP credentials, hooks, plugins,
  memory, exports, screenshots, and replay bundles.
- [ ] Add a security review checklist for every change that expands local
  process, filesystem, network, MCP, permission, hook, plugin, memory,
  export/import, or headless behavior.
- [ ] Add tests that secrets are redacted from normalized events, raw payloads,
  tool args/results, command output, MCP config, auth state, memory previews,
  exports, screenshots, logs, errors, and fixtures.
- [ ] Add CSP and browser hardening appropriate for a local Vite/production
  build without blocking the WebSocket bridge.
- [ ] Add request-size limits, payload-size limits, output truncation limits,
  import-size limits, and clear errors when limits are exceeded.
- [ ] Add audit trail entries for every safety-sensitive action: permission
  decision, session load, replay import, export, memory reveal, hook/plugin
  action, MCP action, headless command, and destructive confirmation.
- [ ] Document security disclosure, private-data handling, local-only limits,
  and safe demo guidance in README, SECURITY, and docs.

## Open Source Reference App

- [ ] Keep README current with install, safety, quick start, doctor, demo mode,
  architecture, screenshots, and test commands.
- [ ] Update architecture docs for every server and UI subsystem.
- [ ] Update ACP event map for every normalized event.
- [ ] Update safety docs for permissions, sandbox, raw payloads, redaction,
  yolo, hooks, plugins, MCP, memory, and headless runs.
- [ ] Update extending docs for panel registry, event handlers, prompt
  templates, and timeline renderers.
- [ ] Add example fork recipes for code review console, migration assistant,
  security audit dashboard, release checklist, and plugin demo shell.
- [ ] Add screenshots and short demo script.
- [ ] Keep `AGENTS.md` aligned with local-main-only project rules.
- [ ] Keep changelog updated after each completed section.
- [ ] Keep `package-lock.json`, Node engine docs, npm install instructions, and
  CI `npm ci` behavior aligned.
- [ ] Add release notes, upgrade notes, compatibility notes, and migration notes
  for every release.
- [ ] Add dependency governance: npm audit triage, license review, stale
  dependency review, security update policy, and lockfile integrity checks.
- [ ] Add repository governance docs for maintainers, issue triage, support
  boundaries, release ownership, and what data users should never share.
- [ ] Add demo assets and screenshots that are deterministic, redacted, and
  reproducible from local fixtures.

## Release, Distribution, And Compatibility

- [ ] Define AgentScope versioning, release branch/tag policy, changelog format,
  compatibility matrix, and rollback guidance.
- [ ] Display AgentScope version, Grok version, ACP protocol version, build
  mode, and debug/raw state in health output and the UI.
- [ ] Add `docs/release.md` steps for deterministic validation, real-Grok
  smoke, screenshots, audit, changelog, tags, GitHub release notes, and
  post-release verification.
- [ ] Add release artifact policy for static build output, replay fixtures,
  screenshots, coverage, Playwright artifacts, and what must not be published.
- [ ] Add upgrade guidance for forked apps, including stable extension APIs,
  event schema migrations, breaking changes, and deprecation windows.
- [ ] Add dependency update workflow for React, Vite, Express, `ws`, Playwright,
  Vitest, TypeScript, and Grok compatibility.
- [ ] Add tests or checks that public docs, templates, package scripts, CI, and
  `AGENTS.md` do not reference removed commands or stale paths.

## Accessibility

- [ ] Meet WCAG AA contrast.
- [x] Add landmarks for header, nav, main, aside, and footer.
- [x] Give every icon button an accessible label and tooltip.
- [ ] Support keyboard-only operation for every command.
- [x] Add visible focus states.
- [x] Use `aria-live` for high-level streaming status, not every token.
- [x] Ensure color is never the only risk indicator.
- [ ] Make tables/logs navigable and copyable.
- [x] Respect reduced motion.
- [ ] Prevent text overflow in buttons, cards, panes, and mobile layouts.
- [ ] Test screen reader names, descriptions, live-region behavior, modal focus
  traps, drawer focus traps, table navigation, and inspector keyboard flow.
- [ ] Support 200% zoom, narrow mobile, coarse pointer/touch, high contrast,
  reduced motion, and colorblind-safe risk labels.
- [ ] Add automated accessibility checks and manual keyboard smoke tests.

## Testing Contract

- [ ] Preserve 100% coverage thresholds for statements, branches, functions,
  and lines.
- [ ] Expand unit tests for every new reducer, selector, parser, redactor,
  router, and component state.
- [ ] Expand integration tests for Grok process lifecycle, ACP lifecycle,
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
- [ ] Maintain 100% E2E responsive coverage for desktop, tablet, mobile, 200%
  zoom, reduced motion, high contrast, keyboard-only navigation, and touch/coarse
  pointer flows.
- [ ] Maintain 100% E2E artifact coverage: every screenshot, visual diff,
  export, replay bundle, raw-debug panel, and error report used in tests must be
  deterministic and redacted.
- [ ] Add visual regression screenshots for key screens and states.
- [ ] Add accessibility tests.
- [ ] Add keyboard navigation tests.
- [ ] Add `npm run test:a11y`, `npm run test:visual`,
  `npm run test:performance`, and `npm run test:security`, and include them in
  `npm run test:all` once stable.
- [ ] Add real-Grok smoke tests for setup, prompt, permission request handling,
  session load, reconnect, MCP status, memory disabled/enabled state, and
  unsupported request fail-closed behavior.
- [ ] Add deterministic mock-Grok fixtures for every normalized event type and
  every error path.
- [ ] Add tests for malformed JSON-RPC, unknown methods, unknown notifications,
  partial lines, process crash, port conflict, timeout, backpressure, and
  redaction.
- [ ] Add tests for event schema compatibility, replay migrations, export/import
  validation, local-state migrations, storage corruption, and retention/clear
  controls.
- [ ] Add performance tests or assertions for huge timelines, large command
  output, session replay, filter/search, raw JSON rendering, and export/import.
- [ ] Add security/privacy tests for CSP, origin rejection, payload limits,
  import limits, redaction, audit trail coverage, and no secrets in artifacts.
- [ ] Add tests for no skipped or focused tests.
- [ ] Add tests that assert no raw payloads appear when debug is disabled.
- [ ] Add tests that assert yolo is not used by default.
- [ ] Add tests that assert local-only bind by default.
- [ ] Add tests that assert unsupported ACP permissions fail closed.

## Required Validation Commands

These commands must pass before any section is called complete:

- [ ] `npm run check:grok-docs`
- [ ] `npm run check:todo`
- [ ] `npm run check:e2e-coverage`
- [ ] `npm run check:schemas`
- [ ] `npm run check:docs`
- [ ] `npm run doctor`
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] `npm run test:coverage`
- [ ] `npm run test:integration`
- [ ] `npm run test:a11y`
- [ ] `npm run test:visual`
- [ ] `npm run test:performance`
- [ ] `npm run test:security`
- [ ] `npm run test:e2e`
- [ ] `npm run test:e2e:raw`
- [ ] `npm run test:real-grok`
- [ ] `npm run build`
- [ ] `npm run test:all`
- [ ] `npm audit --omit=dev`

## Definition Of Done

- [ ] Every local Grok source document listed above is mapped in
  `docs/grok-feature-matrix.json`.
- [ ] Every mapped source row has an AgentScope UI surface, backend surface,
  tests, and docs.
- [ ] Every ACP and documented Grok extension behavior is either implemented or
  fails closed with visible UI and tests.
- [ ] Every TODO row is mapped in the section-level contract matrix with
  implementation, tests, docs, manual verification, and current status.
- [ ] Every user-facing TODO row is mapped in the E2E coverage matrix with
  Playwright coverage or an explicit non-browser contract test.
- [ ] The UI is a polished timeline-first cockpit, not a panel grid.
- [ ] Setup doctor gives clear local remediation for missing Grok, auth, ports,
  workspace, unsafe bind, and sandbox limitations.
- [ ] Sessions can be created, loaded, replayed, inspected, exported, and
  recovered after reconnect.
- [ ] Event schemas, local state, exports, imports, replay bundles, and docs
  coverage are versioned, migratable, validated, and drift-checked.
- [ ] Permissions, sandbox, yolo, raw debug, MCP, hooks, plugins, memory,
  subagents, background tasks, terminal diagnostics, config, auth, rules,
  themes, and DAD are all real product surfaces.
- [ ] Performance, reliability, privacy, security, data retention, release,
  dependency, and compatibility requirements are implemented and tested.
- [ ] Accessibility, responsive behavior, keyboard control, visual states, and
  error states are tested.
- [ ] 100% coverage remains enforced.
- [ ] 100% end-to-end user-flow coverage remains enforced.
- [ ] Real Grok smoke tests pass locally.
- [ ] CI passes.
- [ ] Changelog and docs reflect the completed section.
- [ ] Work is committed locally to `main` with no attribution.
