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
- [ ] Redact secrets everywhere: config, env, headers, MCP credentials, auth
  state, tool args, logs, raw payloads, exports, screenshots, and test fixtures.
- [ ] Do not read or expose private Grok credential files such as
  `~/.grok/auth.json` or `~/.grok/mcp_credentials.json`; only show presence,
  health, and redacted metadata.
- [ ] Do not silently defer any item in this TODO. If Grok changes or a behavior
  cannot be implemented, add a failing contract row with the reason and tests.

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
- [ ] Preserve original event ordering and causal links while allowing filtered
  and grouped UI views.
- [ ] Store enough metadata to replay sessions deterministically without Grok.
- [ ] Provide a typed extension API for forked apps to register panels, prompt
  templates, event handlers, and custom timeline renderers.
- [ ] Document every fork point with examples.

## ACP And Grok Runtime

- [ ] Implement a complete JSON-RPC 2.0 transport with request IDs,
  notifications, response correlation, parse failures, stderr capture,
  shutdown, restart, timeouts, cancellation, and backpressure.
- [ ] Implement `initialize` capability negotiation and persist negotiated
  capabilities.
- [ ] Implement `session/new` with workspace, MCP server config, model metadata,
  and initial state.
- [ ] Implement `session/load` with explicit session ID, workspace validation,
  failure states, and UI recovery.
- [ ] Implement `session/prompt` with text parts, future attachments, in-flight
  state, cancellation, final result, and reconnect behavior.
- [ ] Normalize every documented `session/update` type: agent message chunks,
  thought chunks, tool calls, plan entries, permission requests, errors,
  session notifications, and unknown updates.
- [ ] Preserve raw payloads only when `AGENTSCOPE_DEBUG_RAW=1`.
- [ ] Add a typed router for every documented Grok `x.ai/*` extension category:
  filesystem, git, git worktree, search, terminal, code navigation, session,
  conversation/history, rewind, compaction, auth, feedback, telemetry, and
  share session.
- [ ] For extension methods AgentScope cannot safely execute yet, fail closed
  with a visible timeline event, inspector details, and test coverage.
- [ ] Add multi-client routing support for `_meta.targetClientId`.
- [ ] Add process lifecycle events for spawn, ready, stderr, exit, crash,
  reconnect, restart, and shutdown.
- [ ] Add real Grok compatibility tests for the ACP lifecycle.

## Setup Doctor

- [ ] Add `npm run doctor`.
- [ ] Build `SetupDoctor.tsx` as a first-run and persistent diagnostics surface.
- [ ] Check Node version, npm version, package install, Grok binary path,
  `grok --version`, `grok agent stdio` startup, auth presence, workspace path,
  port availability, local bind address, env vars, raw debug mode, and sandbox
  availability.
- [ ] Detect missing Grok install and render the official install command from
  the local docs.
- [ ] Detect missing or expired auth without exposing tokens.
- [ ] Detect port conflicts for Vite and the WebSocket server with clear
  remediation.
- [ ] Detect unsafe public bind addresses.
- [ ] Detect unsupported OS/platform sandbox status.
- [ ] Detect `.envrc` and environment loading behavior.
- [ ] Add doctor JSON output for tests and CI.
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
- [ ] Ensure no mobile or desktop overflow, overlapping text, or unreadable
  button labels.

## Visual Design System

- [ ] Replace the current brown panel grid with a modern neutral dark cockpit.
- [ ] Use semantic tokens for `surface`, `surfaceRaised`, `border`, `text`,
  `muted`, `accent`, `success`, `warning`, `danger`, `info`, and `unknown`.
- [ ] Use cyan for live/streaming, green for read/safe, amber for caution/write,
  red for destructive/blocked, and violet only for unknown/system.
- [ ] Keep cards and panels at 8px radius or less.
- [ ] Use restrained shadows, 1px borders, strong hierarchy, dense spacing, and
  no decorative blobs or gradients.
- [ ] Use `lucide-react` icons for tools, plans, permissions, sessions, memory,
  MCP, terminal, plugins, hooks, sandbox, errors, search, copy, stop, retry,
  settings, and export.
- [ ] Use monospace only for code, commands, paths, IDs, JSON, logs, and diffs.
- [ ] Add light theme support if the Grok theme matrix requires it.
- [ ] Add compact density mode mapped to Grok compact-mode behavior.
- [ ] Add syntax highlighting styles for code blocks and diffs.
- [ ] Add accessible focus rings, hover states, selected states, disabled states,
  loading states, empty states, and error states.
- [ ] Respect `prefers-reduced-motion`.
- [ ] Add visual regression screenshots for desktop, tablet, and mobile.

## Core UI Components

- [ ] Build `RunTimeline.tsx`.
- [ ] Build `TimelineItem.tsx`.
- [ ] Build `InspectorRail.tsx`.
- [ ] Build `PromptDock.tsx`.
- [ ] Build `CommandPalette.tsx`.
- [ ] Build `SetupDoctor.tsx`.
- [ ] Build `SessionBrowser.tsx`.
- [ ] Build `PermissionCockpit.tsx`.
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
- [ ] Show chat history and plan state when present.
- [ ] Show rewind points as destructive actions requiring confirmation.
- [ ] Support compaction checkpoint events.
- [ ] Support session sharing through the documented method when available.
- [ ] Support rename if the extension method is available; otherwise fail closed.
- [ ] Support subagent child session links.
- [ ] Add tests for malformed, partial, huge, and unknown session files.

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
- [ ] Render command output with truncation, copy, expand, and inspector tabs.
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
- [ ] Support reload, enable/disable, add, remove, trust, and untrust when safe
  and available; otherwise fail closed.
- [ ] Show hook errors as fail-open hook failures, not as permission approvals.
- [ ] Discover plugins from project, user, CLI, extra paths, and marketplace
  sources.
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
- [ ] Render first-turn injection and post-compaction memory events.
- [ ] Render `/flush` and `/dream` events and output paths.
- [ ] Render staleness warnings.
- [ ] Render file watcher state.
- [ ] Support opening/editing/deleting memory only through explicit safe actions
  with confirmation and redaction.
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
- [ ] Add tests for precedence, secret redaction, missing config, invalid TOML,
  rule discovery, theme switching, compact mode, and auth states.

## Headless Lab And Automation

- [ ] Add a Headless Lab that documents and optionally runs safe `grok -p`
  commands from the UI.
- [ ] Support plain, JSON, and streaming JSON output display.
- [ ] Show session ID extraction and resume examples.
- [ ] Show tool allowlist, disallowed tools, max turns, effort, permission mode,
  allow rules, and deny rules.
- [ ] Warn strongly before any yolo headless run.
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
- [ ] Add export to Markdown transcript.
- [ ] Add export to JSON replay bundle.
- [ ] Add import/replay of JSON replay bundle.
- [ ] Add shareable local static replay viewer if feasible without secrets.
- [ ] Add deterministic fixtures for all event types.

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

## Accessibility

- [ ] Meet WCAG AA contrast.
- [ ] Add landmarks for header, nav, main, aside, and footer.
- [ ] Give every icon button an accessible label and tooltip.
- [ ] Support keyboard-only operation for every command.
- [ ] Add visible focus states.
- [ ] Use `aria-live` for high-level streaming status, not every token.
- [ ] Ensure color is never the only risk indicator.
- [ ] Make tables/logs navigable and copyable.
- [ ] Respect reduced motion.
- [ ] Prevent text overflow in buttons, cards, panes, and mobile layouts.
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
- [ ] Add visual regression screenshots for key screens and states.
- [ ] Add accessibility tests.
- [ ] Add keyboard navigation tests.
- [ ] Add real-Grok smoke tests for setup, prompt, permission request handling,
  session load, reconnect, MCP status, memory disabled/enabled state, and
  unsupported request fail-closed behavior.
- [ ] Add deterministic mock-Grok fixtures for every normalized event type and
  every error path.
- [ ] Add tests for malformed JSON-RPC, unknown methods, unknown notifications,
  partial lines, process crash, port conflict, timeout, backpressure, and
  redaction.
- [ ] Add tests for no skipped or focused tests.
- [ ] Add tests that assert no raw payloads appear when debug is disabled.
- [ ] Add tests that assert yolo is not used by default.
- [ ] Add tests that assert local-only bind by default.
- [ ] Add tests that assert unsupported ACP permissions fail closed.

## Required Validation Commands

These commands must pass before any section is called complete:

- [ ] `npm run check:grok-docs`
- [ ] `npm run doctor`
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] `npm run test:coverage`
- [ ] `npm run test:integration`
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
- [ ] The UI is a polished timeline-first cockpit, not a panel grid.
- [ ] Setup doctor gives clear local remediation for missing Grok, auth, ports,
  workspace, unsafe bind, and sandbox limitations.
- [ ] Sessions can be created, loaded, replayed, inspected, exported, and
  recovered after reconnect.
- [ ] Permissions, sandbox, yolo, raw debug, MCP, hooks, plugins, memory,
  subagents, background tasks, terminal diagnostics, config, auth, rules,
  themes, and DAD are all real product surfaces.
- [ ] Accessibility, responsive behavior, keyboard control, visual states, and
  error states are tested.
- [ ] 100% coverage remains enforced.
- [ ] Real Grok smoke tests pass locally.
- [ ] CI passes.
- [ ] Changelog and docs reflect the completed section.
- [ ] Work is committed locally to `main` with no attribution.
