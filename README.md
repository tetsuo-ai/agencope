# AgenCope

AgenCope is a starter kit for building ACP-powered Grok Build agent apps.

It is a free and open-source React + Node reference app for embedding Grok
Build through `grok agent stdio`, streaming ACP activity into a browser UI, and
forking the pieces into custom agent products.

<p align="center">
  <a href="docs/media/agencope-promo.mp4">
    <img src="docs/media/agencope-promo-poster.webp" alt="AgenCope · Grok Build ACP cockpit — 30s overview" width="320" />
  </a>
  <br/>
  <em><a href="docs/media/agencope-promo.mp4">30-second overview (MP4, 1080×1920)</a></em>
</p>

<!-- GitHub renders this player when README.md is viewed on github.com -->
<video src="docs/media/agencope-promo.mp4" poster="docs/media/agencope-promo-poster.webp" controls playsinline width="320"></video>

## What You Can Build

- Internal code review consoles.
- Security audit dashboards.
- Migration and refactor assistants.
- Release checklist agents.
- Repo exploration UIs.
- Custom IDE sidebar prototypes.
- Agent observability viewers.
- Evaluation harnesses for repo-based prompts.
- Grok Build plugin demo shells.

## Architecture

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

The browser never owns the local stdio process. The Node bridge starts Grok,
tracks ACP sessions, normalizes streamed events, and forwards only AgenCope's
local API to the UI.

## Quick Start

Requirements:

- Node 20 LTS.
- npm.
- Grok Build installed and authenticated locally.

```bash
npm install
npm run doctor
npm run dev
```

The Vite UI normally runs on `127.0.0.1:5173`. The bridge server runs on
`127.0.0.1:5179`. Both dev servers fail clearly if their configured port is
busy. Pass a different Vite port with `npm run dev:web -- --port 5174` and set
`VITE_AGENCOPE_WS_URL` if you move the backend port.

In development, the browser connects directly to `ws://127.0.0.1:5179/ws` to
avoid noisy WebSocket proxy shutdown errors from Vite. If you change
`AGENCOPE_PORT`, set `VITE_AGENCOPE_WS_URL` as well; browser HTTP calls such
as `/api/doctor` derive their backend origin from that WebSocket URL.
The bridge handles SIGINT/SIGTERM by closing WebSockets, stopping HTTP,
cancelling active prompts, rejecting pending JSON-RPC requests, clearing runtime
pollers, and terminating the local Grok child process.

Useful environment variables:

```bash
AGENCOPE_WORKSPACE=/path/to/repo
AGENCOPE_GROK_BIN=grok
AGENCOPE_GROK_ARGS="agent stdio"
AGENCOPE_PORT=5179
AGENCOPE_READ_ONLY_PROMPT=1
AGENCOPE_SESSION_ID=
AGENCOPE_DEBUG_RAW=0
AGENCOPE_MCP_SERVERS_JSON=[]
AGENCOPE_REQUEST_TIMEOUT_MS=30000
AGENCOPE_PROMPT_TIMEOUT_MS=600000
AGENCOPE_DEFAULT_PROMPT_MODE=readonly
AGENCOPE_ENABLE_LOCAL_STATE=0
AGENCOPE_ENABLE_DAD_PANEL=0
AGENCOPE_REAL_GROK_TIMEOUT_MS=120000
AGENCOPE_VITE_PORT=5173
VITE_AGENCOPE_WS_URL=ws://127.0.0.1:5179/ws
```

`npm run doctor` prints a versioned JSON setup report. The running app also
shows the same diagnostics in the Setup Doctor panel, including Node/npm,
package install and lockfile integrity, workspace and filesystem permissions,
disk space, Grok binary, `grok --version`, `grok agent stdio` startup, ACP
protocol/capabilities, Grok extension method mismatches, Grok auth
presence/freshness, local bind, public browser URLs, env var parsing, raw-debug,
`--yolo`, MCP JSON, `.envrc`, local-state writability, platform/sandbox status,
browser/Playwright readiness, Vite and bridge port conflicts, and
validation-script checks. The CLI doctor performs the direct Grok process probe;
`/api/doctor` reuses the running bridge
configuration and ACP metadata so refreshing the UI panel does not spawn a
second Grok process. The doctor check inventory is typed in the shared browser
schema and covered by unit, route integration, component/app, and Playwright
tests so new outcomes cannot land without matching evidence. The doctor never
reads private Grok credential contents; it only checks presence/timestamps and
renders remediation commands or local docs references.

MCP config is read-only. AgenCope discovers `AGENCOPE_MCP_SERVERS_JSON`,
user/project Claude-compatible JSON, workspace `.mcp.json`, global
`~/.grok/config.toml`, and workspace `.grok/config.toml`, redacts env/header
values and credential-bearing URLs, preserves documented native TOML source
priority, shows source/transport/timeout/OAuth/tool schema/resource/prompt and
capability metadata in the MCP panel, records whether env values are literal or
reference host env expansion, shows runtime status as running, stopped,
disabled, auth error, crashed, or unknown, and passes only Grok-compatible
minimal stdio launch descriptors into ACP session setup. UI metadata such as
source paths, status labels, transport summaries, and live-action state is kept
out of the ACP `session/new` payload. The browser validates the `/api/mcp`
response in `src/lib/mcp.ts` before rendering refresh, loading, error, server,
transport, status, timeout, OAuth, env/header, env-expansion, tool, resource,
prompt, or capability states. Live MCP enable, disable, status refresh, and tool-use
controls are visible but fail closed with recoverable UI errors until a safe
ACP-backed control surface is implemented. Runtime MCP `search_tool` and
`use_tool` updates render as MCP-filtered timeline entries, inspector details,
and sanitized tool timeline rows.

New ACP sessions are created with the configured workspace and the sanitized
MCP stdio launch descriptors above. AgenCope records active model metadata
from `--model`, `GROK_MODEL`, user `~/.grok/config.toml` `[models].default`,
or the `grok-build` fallback, and includes that model in the initial
`session_ready` event, runtime state, WebSocket snapshots, local-state session
records, and the session header.

Prompts are sent to ACP as typed `session/prompt` text parts. The browser keeps
the legacy text field for compatibility, but the WebSocket validator also
normalizes text parts and placeholder file references. Placeholder attachments
are rejected with a visible recoverable error until AgenCope has a safe
upload/read contract. AgenCope uses a conservative prompt queue policy:
`reject-while-running`, one in-flight prompt, manual retry, and active-state
restore after reconnect. Runtime state changes to `running` immediately after a
prompt starts, then to `complete` or `error` after the final ACP result,
cancellation, or failure. A `prompt_result` event records the final status and
request ID; raw result payloads remain gated behind `AGENCOPE_DEBUG_RAW=1`.
The browser includes a stable local client ID in the WebSocket URL so reconnects
during an in-flight prompt keep receiving targeted prompt events without
replaying the prompt.

Configuration metadata is read-only. AgenCope inspects local Grok config
precedence, effective settings, auth metadata, model catalog, project rules,
`.grok/` features, theme settings, notifications, terminal support, and browser
support defaults through `/api/config-overview`. It never reads private Grok
credential contents, redacts secret-like values, and validates the response in
`src/lib/configOverview.ts` before rendering the Config panel. Model and theme
switch controls are visible but fail closed until Grok exposes a safe control
surface.

Memory metadata is read-only. AgenCope inspects `--experimental-memory`,
`--no-memory`, `GROK_MEMORY`, `[memory]` config, runtime memory events, and
`~/.grok/memory/` file metadata without reading memory file bodies by default.
The Memory panel shows global, workspace, session-summary, and index metadata with
metadata-only search, watcher state, source enablement tags, runtime status,
first-turn injection, post-compaction search, `/flush` and `/dream` output
paths, redacted stale-file warnings, and no automatic content previews. Search
results show query matches with metadata source, score, recency, and a
metadata-only snippet. File previews require an explicit click and return a
bounded redacted preview for discovered memory item IDs only. Malformed
session-log metadata appears as a warning without reading file bodies.
Open, edit, delete, retention, disabled-by-policy, stale-index rebuild, clear,
export, and import states are visible. Open maps to the explicit bounded
redacted preview flow. Edit/delete require confirmation and remain fail-closed;
other destructive and import/rebuild controls stay fail-closed with clear
irreversible warnings, and export is metadata-only until a safe trust workflow is
implemented.

Hooks and plugins are metadata-only. AgenCope discovers global and project
hook JSON, Claude-compatible settings hooks, user/project/CLI/config plugin
directories, installed-plugin registry entries, and marketplace source config
without reading hook script bodies or running plugin code. The Hooks & Plugins
panel validates `/api/hooks-plugins` in the browser, shows trust requirements,
plugin contents, conflicts, marketplace source labels, hook status,
last-result fallback, hook failure policy, redacted commands or URLs, and
redacted hook annotations in the live timeline. Marketplace state rows surface
unavailable/offline sources, duplicate plugins, unsigned or untrusted executable
components, version mismatches, and update conflicts without refreshing remote
sources. Hook details also show the
documented stdin envelope, stdout decision contract, exit-code behavior,
fail-open error handling, reload state, and trust state without exposing env
values. Hook runtime errors normalize to `hook_failure` timeline events with
`fail-open` status, never permission approvals. Hook reload/add/remove and
plugin install/update/uninstall/reload/trust workflows remain visible as
fail-closed controls; hook removal and plugin uninstall require a second
confirmation before the blocked action is recorded.

The optional DAD panel stays metadata-only. It renders install status, doctor
checks, `/dad` commands, modes, runtime data, event traces, evidence gates,
pause/resume/repair/stop control policy, safety boundaries, and validation
notes. When DAD is unavailable, every runtime control is shown as fail-closed.

Skills and subagents are metadata-only by default. AgenCope discovers local,
repo, user, Claude-compatible, plugin, bundled, and extra skill directories,
respects `.gitignore` and configured ignore paths, parses skill frontmatter,
discovers built-in/custom agents and personas, and renders task lineage from
normalized task tool events. Skill content is never previewed automatically;
the browser requests `/api/skills-agents/skill-preview` only after an explicit
user action, receives a redacted bounded preview, and keeps `/skillify`,
`/create-skill`, spawn, and worktree controls fail-closed until safe workflows
exist.

Headless Lab is command-builder driven. AgenCope builds documented `grok -p`
commands with structured fields for output format, session/resume mode, tool
allowlist, disallowed tools, max turns, effort, permission mode, allow/deny
rules, yolo, copy-only, dry-run, and read-risk `run-safe` mode. It shows plain,
JSON, and streaming-JSON output examples with session ID extraction and
CI/pre-commit commands. The browser does not execute arbitrary shell commands:
`/api/headless/run` accepts only structured read-risk `run-safe` requests for
the configured workspace, and write/execute/yolo/cross-workspace requests fail
closed before Grok is spawned.

Observability is versioned and redacted. The Event Log renders searchable
normalized entries with timestamps, durations, sequence numbers, source labels,
severity, correlation IDs, and raw-debug details only when
`AGENCOPE_DEBUG_RAW=1`. `ExportDialog.tsx` can copy a Markdown transcript, a
schema-versioned JSON replay bundle, or static replay HTML. Transcript exports
carry transcript and event schema versions. Replay imports are validated before
live replay; legacy replay bundles and markdown transcripts migrate into the
current envelopes, unsupported future versions fail closed, raw payloads are
omitted by default, and `/api/diagnostics` exposes bounded process, WebSocket,
HTTP, and local-state diagnostics.
Browser-side safety decisions emit `safety_audit` events for permission
decisions, session loads, exports, replay imports, fail-closed metadata actions,
Headless Lab copies and safe runs, browser-state reset, and local-state
deletion.
Permission request and decision audit events are included in Markdown and JSON
exports with correlation IDs preserved and secret-looking text redacted.
The permission panel also shows redacted CLI `--allow` and `--deny` rules from
the config overview when Grok args report them, calls out deny-rule precedence,
classifies permission operations across read, write, execute, network, MCP,
terminal, filesystem, git, worktree, memory, hook, plugin, and unknown
operations, and renders session/workspace/time-bounded policy editing as
blocked until Grok exposes a safe mutation contract. The top-level
`PermissionCockpit.tsx` composes the permission request, scope support, policy
editor, and rule surface used by the dashboard.

Performance diagnostics are visible in the cockpit. AgenCope defines shared
dashboard retention limits and performance budgets, uses those limits for
timeline/event-log state, retained message/thought/tool panels, raw JSON
previews, replay details, and session lists, validates `/api/diagnostics`
before rendering, and offers a browser-state reset control for prompt drafts,
prompt history, command history, recent sessions, recent workspaces, cached
diagnostics, demo state, imported replays, and persisted timeline controls.
WebSocket fanout refuses sends when a client buffer is over the shared
backpressure limit, while the JSON-RPC stdio stream queues writes until stdin
drains.
`ConnectionRecoveryPanel.tsx` also renders connection state, reconnect attempts,
active clients, rejected/dropped WebSocket counters, and the last server error
from the same validated diagnostics surface.

Terminal diagnostics are visible as a dedicated panel. AgenCope reports
truecolor, tmux, SSH, clipboard, OSC 52, alternate-screen, Zellij, Byobu, known
terminal brand, and `TERM` metadata from environment signals without probing the
terminal interactively.
Theme settings are also split into a dedicated panel that renders active,
built-in, custom-web, compact, density, reduced-motion, and syntax-style
metadata from the validated config overview. Browser theme switching stays
fail-closed unless Grok exposes a safe mutation surface.
Project rule metadata is split into `RulesInspector.tsx`, which shows
discovery order, precedence, ignored/truncated state, token and byte estimates,
and source paths without rendering private rule file bodies.

Release metadata is visible in health output and the cockpit header. AgenCope
reports its package version, build mode, raw-debug state, negotiated ACP
protocol version, and Grok ACP server version through the shared WebSocket state
contract.

## Safety Model

AgenCope starts a local Grok process that may have filesystem and terminal
capabilities through Grok itself. The app is local-only by default, does not use
`--yolo` by default, keeps raw ACP payloads disabled unless
`AGENCOPE_DEBUG_RAW=1`, and fails closed on unsupported ACP permission/request
messages. Raw debug payloads, normalized tool arguments, and tool output are
redacted before display; tool output also strips ANSI/control characters,
redacts binary-looking strings, and truncates long lines. Oversized values are
replaced with truncation metadata and a bounded preview. HTTP API calls from
the browser only allow localhost origins. HTTP responses set a local
`Content-Security-Policy`, `nosniff`, `no-referrer`, cross-origin opener
isolation, and a restrictive permissions policy. HTTP JSON, WebSocket messages,
WebSocket frames, and replay imports are bounded before parsing. Browser
storage is schema-versioned and only keeps safe prompt drafts, UI preferences,
selected panel command targets, demo fixture state, prompt history, command
history, recent workspaces, and recent session IDs; secret-looking or oversized
drafts/history entries are refused. The prompt dock autosaves safe drafts,
exposes recent-prompt reload plus clear and restore controls, and truncates
oversized pasted text before it can enter browser draft storage.
Destructive browser actions use explicit confirmation and plain-language
irreversible warnings. Reversible local-only actions expose restore controls,
including prompt draft restore and replay import draft restore.

Workspace-local `.agencope/state.json` persistence is disabled by default.
When `AGENCOPE_ENABLE_LOCAL_STATE=1`, AgenCope stores redacted replay
metadata and recent ACP sessions with retention limits, a derived workspace
session index, workspace-scoped privacy metadata, corrupt-state backups, schema
migration, JSON export support, a clear-history route for sessions/events, and
a local delete route for the current workspace `.agencope/` directory.

The Setup Doctor flags unsafe local configuration before a prompt is sent. It
warns about missing Grok install/auth presence or stale auth, incompatible Grok
versions, ACP protocol/capabilities, Grok extension method mismatches, invalid
MCP JSON, public bind/browser URLs, invalid or secret-looking AgenCope env
values, raw debug mode, `--yolo`, workspace readability, local-state
writability, platform/sandbox support, Playwright browser availability, and
occupied bridge/Vite ports when run from the CLI.
`SandboxPanel.tsx` surfaces the configured sandbox profile, redacted
`.grok/sandbox.toml` profile fields, sensitive path and network summaries,
platform support, sandbox availability, and aggregate sandbox event-log status
from setup/config metadata without displaying sandbox event contents.

For first runs, use a disposable repo or a read-only prompt:

```text
Explore this repository, explain the architecture, and propose a refactor plan.
Do not edit files.
```

That prompt is guidance, not hard enforcement. True enforcement needs Grok
permission rules, tool filtering, sandboxing, or AgenCope's permission control
surface.

## Demo Mode And Screenshots

For a safe first-run walkthrough, use the read-only prompt above in a disposable
repository and confirm `git status --short` is clean before and after the run.
For deterministic screenshot review, run:

```bash
npm run test:visual
```

The visual gate uses mocked Grok ACP activity, fixed doctor output, reduced
motion, masked timestamps, and committed Playwright baselines. The current
desktop baselines are:

![AgenCope cockpit desktop screenshot](tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-desktop-visual-desktop-linux.png)

![AgenCope command palette desktop screenshot](tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-desktop-visual-desktop-linux.png)

The full demo script, tablet/mobile screenshot paths, and release review notes
are in [Demo and screenshots](docs/demo.md).

## Fork Points

- Backend: `server/config.ts`, `server/acp/*`, and `server/routes/*`.
- Event model: `src/lib/events.ts` and `server/acp/normalizeUpdate.ts`. Shared
  validators version WebSocket envelopes and streamed AgenCope events; runtime
  fanout adds sequence/source/correlation metadata and target-client routing.
  The normalizer maps documented `session/update` message, thought, tool,
  tool-update, runtime-activity, plan, permission, error,
  session-notification, and unknown variants into stable AgenCope events,
  with raw payloads gated behind `AGENCOPE_DEBUG_RAW=1`.
- Grok extension routing: `server/acp/ExtensionRouter.ts` classifies documented
  `x.ai/*` host method categories while keeping unsupported extension requests
  fail-closed by default. It also records capability discovery rows, method
  allowlists, schema labels, and blocked-extension audit events.
- HTTP API: `server/routes/httpSchemas.ts` versions HTTP envelopes and fails
  closed for malformed, oversized, unknown-field, or unsupported-version input.
- Setup diagnostics: `server/setupDoctor.ts`, `src/lib/setupDoctor.ts`,
  `/api/doctor`, `scripts/doctor.ts`, and `src/components/SetupDoctor.tsx`
  share one versioned report schema.
- Local state and sessions: `server/localState.ts`, `server/grokSessions.ts`,
  `/api/local-state`, `/api/grok-sessions`, `/api/grok-sessions/replay`,
  `src/lib/localState.ts`, `src/lib/grokSessions.ts`,
  `src/components/LocalStateManager.tsx`, `src/components/GrokSessionBrowser.tsx`, and
  `src/components/SessionBrowser.tsx` expose validated, schema-versioned
  recent-session, Grok session-summary, and replay metadata with refresh,
  filter, delete, load, timeline replay, and fail-closed share/rename/rewind
  controls. Grok summary discovery reads only bounded `summary.json` and
  `signals.json` metadata plus directory stats; replay is a separate explicit
  POST that resolves an opaque `sessionKey`, reads bounded `updates.jsonl`,
  `chat_history.jsonl`, `plan.json`, and `rewind_points.jsonl`, redacts secrets,
  quarantines malformed entries, reports progress for large files, and imports
  deterministic event IDs into the live timeline.
- Extension metadata: `server/hooksPlugins.ts`, `/api/hooks-plugins`,
  `src/lib/hooksPlugins.ts`, and `src/components/HookPluginInspector.tsx`
  expose validated, metadata-only hook/plugin discovery with trust labels,
  redaction, plugin conflicts/source labels, hook status/result metadata,
  marketplace sources, and fail-closed mutation controls.
- Skills and subagents: `server/skillsAgents.ts`, `/api/skills-agents`,
  `/api/skills-agents/skill-preview`, `src/lib/skillsAgents.ts`, and
  `src/components/SubagentsPanel.tsx` expose validated skill, agent, persona,
  and subagent task metadata with explicit redacted previews and fail-closed
  invocation/spawn/worktree controls.
- Config overview: `server/configOverview.ts`, `/api/config-overview`,
  `src/lib/configOverview.ts`, and `src/components/ConfigPanel.tsx` expose
  validated read-only Grok config/auth/model/rules/theme metadata with
  fail-closed mutation controls.
- Headless Lab: `src/lib/headlessLab.ts`, `server/headlessRun.ts`,
  `/api/headless/run`, and `src/components/HeadlessLab.tsx` expose a versioned
  command-builder contract for safe `grok -p` copy/dry-run workflows, output
  parsing, session ID extraction, and structured read-risk run-safe execution.
- Observability and export: `src/lib/observability.ts`,
  `src/components/EventLog.tsx`, and `/api/diagnostics` expose searchable event
  metadata, redacted Markdown/JSON/static replay exports, replay-bundle import
  validation, deterministic fixtures, and bounded diagnostics.
- Security and privacy boundaries: `src/lib/security.ts`, `server/app.ts`,
  `server/routes/websocket.ts`, `src/lib/events.ts`, and `src/App.tsx` expose
  shared payload limits, local security headers, safety audit events, and
  fail-closed browser action accounting.
- Performance and reliability: `src/lib/performance.ts` and
  `src/components/PerformanceDiagnosticsPanel.tsx` expose shared budgets,
  retention limits, render-strategy hints, local/browser state counters,
  reliability counters, and browser-state reset controls.
- Release compatibility: `server/release.ts`, `/health`, `src/lib/events.ts`,
  and `src/components/SessionHeader.tsx` expose AgenCope version, build mode,
  raw-debug state, ACP protocol, and Grok ACP server version.
- React cockpit: `src/components/AppShell.tsx`, `LeftRailNav.tsx`,
  `RunTimeline.tsx`, `TimelineItem.tsx`, `InspectorRail.tsx`,
  `EventInspector.tsx`, `DiffViewer.tsx`, `PromptDock.tsx`, and
  `CommandPalette.tsx` compose the working app shell while `EventLog.tsx`
  remains the advanced/debug event table. The left rail exposes workspace and
  session state, prompt templates, saved-run counts, setup doctor, command
  palette, and primary panel navigation. `ErrorBoundary.tsx` contains shell,
  timeline, inspector, panel, and extension-rendered failures. Timeline search,
  category filters,
  follow-stream state, selected entries, and scroll anchors are persisted
  through schema-versioned browser storage. Tablet layout collapses the left
  rail into icon navigation and moves the inspector into a side drawer; mobile
  layout keeps the timeline first, uses horizontal secondary navigation and
  panels, renders the inspector as a full-width sheet, and keeps a compact
  prompt dock sticky at the bottom.
- ACP compatibility: initialize negotiation metadata is exposed through runtime
  state and `/health` without exposing local credentials.
- Prompt lifecycle: duplicate sends are rejected while a turn is running, the
  prompt panel exposes a Stop action backed by `cancelPrompt`, manual Retry
  resubmits the last prompt as typed text parts, reconnect restores active
  prompt state without replaying the turn, a reconnect with no active server
  session loads the last safe browser-stored session once, prompt submission
  emits a bounded redacted `user_prompt` event, and prompt
  completion/cancel/error emits `prompt_result` for replay and the timeline.
  Local slash
  commands are parsed before reaching Grok: `/new`, `/load <session-id>`,
  `/doctor`, `/copy-session`, and `/stop` route locally, while unsupported
  slash commands render visible fail-closed errors. Keyboard paths cover
  `Ctrl+K` for the command palette, `Ctrl+Enter` for prompt submit, `Esc` for
  closing the palette dialog, and `/` for focusing an empty prompt into
  slash-command autocomplete. The command palette is a labelled modal dialog
  with a close button, arrow-key command navigation, and a bounded tab loop.
  Session load/replay controls include the target session ID in their accessible
  names so repeated session rows remain distinguishable to assistive tech.
  Collapsed tablet rail buttons keep explicit accessible names even when their
  visible text is hidden, and the command search trigger remains visible as an
  icon-sized control.
  Click actions are implemented with native buttons so mouse actions remain
  keyboard-activatable by default, and a contract test fails if a new `onClick`
  handler is added to a non-native control. The command
  palette merges built-in AgenCope
  actions with discovered user-invocable Grok skills and keeps skill invocation
  fail-closed until Grok exposes a safe control surface. Slash autocomplete
  shows command names, argument hints, sources, and conflict warnings, including
  qualified skill commands such as `/local:name` and `/user:name`. The prompt
  dock safety preview shows workspace, local mode, raw-debug state, yolo state,
  likely tool risk, and whether read-only mode is guidance or enforced policy.
  The prompt dock can insert text-only `@file` references for future attachment
  support without reading files or uploading content. `/workspace`,
  `/sessions`, `/templates`, `/command-palette`, `/setup-doctor`, `/events`,
  `/theme`, `/mcps`, `/hooks`, `/plugins`, `/memory`, `/plan`, and
  `/terminal-setup` focus the matching cockpit panels from the command palette
  or prompt.
- React panels and shell: `src/components/*`.
- Extension API: panel, event handler, and prompt template registration.
- Prompt workflows: `examples/prompts/*`.
- Copy/export paths: the header copies session IDs, the inspector copies
  selected event JSON, the tool timeline copies tool args/results and redacted
  raw payloads, and the Event Log copies navigable row JSON, Markdown
  transcripts, and replay bundles.

## Docs

- [Architecture](docs/architecture.md)
- [ACP event map](docs/acp-event-map.md)
- [Extending](docs/extending.md)
- [Safety](docs/safety.md)
- [Threat model](docs/threat-model.md)
- [Security review](docs/security-review.md)
- [Scope](docs/scope.md)
- [Forking](docs/forking.md)
- [Governance](docs/governance.md)
- [Demo and screenshots](docs/demo.md)
- [Release](docs/release.md)
- [Blog/post draft](docs/blog-post.md)

## Official Grok Build Links

- xAI launch post: https://x.ai/news/grok-build-cli
- xAI Build overview: https://docs.x.ai/build/overview
- xAI Headless and ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli

## Validation

```bash
npm run lint
npm run check:validation
npm run check:grok-docs
npm run check:grok-docs:snapshot
npm run check:todo
npm run check:e2e-coverage
npm run check:surface-states
npm run check:schemas
npm run check:docs
npm run snapshot:grok-docs
npm run doctor
npm run test
npm run test:coverage
npm run test:integration
npm run test:a11y
npm run test:visual
npm run test:performance
npm run test:security
npm run test:e2e
npm run test:e2e:raw
npm run build
npm run test:all
npm run test:real-grok
npm audit --omit=dev
```

`npm run test:all` is the deterministic CI-style gate: typecheck, validation
contract checks, TODO/E2E/schema/docs contract checks, setup doctor, coverage,
backend integration tests, accessibility smoke assertions, deterministic visual
screenshot regression, performance and security contract checks, browser e2e
tests across desktop/tablet/mobile projects, raw debug browser e2e tests, and
production build.

`npm run check:grok-docs` verifies the local Grok documentation inventory,
heading snapshot, source hashes, coverage matrix, concrete AgenCope UI/server
surface mappings, tests, and docs. `npm run check:grok-docs:snapshot` confirms
the committed inventory, feature matrix, and generated coverage report match the
current local Grok docs snapshot.

`npm run check:todo` verifies each TODO section has mapped source, target,
test, and docs evidence; documented edge cases for malformed and oversized
input, missing local files, permission denial, disconnected Grok, reconnect,
stale data, redaction, and unsupported extension methods; category-specific
manual verification notes; and no completion evidence from fixture-only data,
hidden registries, or TODO/FIXME comments in required implementation files.

The deterministic mock Grok fixture contract covers every normalized
`AgenCopeEvent` type in replay fixtures and every fake Grok behavior/error
mode used by the runtime tests, including the all-event stream and startup,
session, prompt, timeout, cancellation, malformed JSON, and process-exit paths.

`npm run check:surface-states` verifies every component in `src/components` has
contracted loading, empty, success, error, disconnected, permission-denied,
unsupported, and raw-debug-off behavior with mapped tests and docs.

`npm run test:real-grok` starts AgenCope against the installed Grok Build CLI,
opens a WebSocket client, verifies setup doctor, session load, reconnect, MCP
status, memory disabled/enabled metadata probes, permission-decision handling,
fail-closed unsupported browser requests, sends a harmless sentinel prompt,
verifies streamed output, and checks `/health` remains connected. It requires
Grok Build on `PATH` and local Grok authentication.
