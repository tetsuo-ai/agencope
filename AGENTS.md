# AgentScope Agent Instructions

These instructions apply to the entire repository.

## Git Workflow

- Work directly on local `main` for this repository.
- Do not create feature branches.
- Do not create git worktrees.
- Do not switch branches unless the user explicitly asks for a one-off recovery
  or inspection task.
- Commit completed work locally to `main`.
- Use conventional commit messages.
- Never add AI attribution to commits, documentation, comments, PR text, issues,
  generated files, or any other project output.

## Source Of Truth

- Read `TODO.md` before implementation work.
- Treat `TODO.md` as the source of truth for product decisions, AgentScope
  scope, implementation phases, safety requirements, documentation
  requirements, tests, and definition of done.
- Keep work aligned with the AgentScope work matrix in `TODO.md`.
- Do not reframe the product with alternate release labels; call it AgentScope
  and use the scope language from `TODO.md`.
- If code, docs, and `TODO.md` disagree, stop and reconcile the mismatch before
  expanding implementation scope.
- Do not silently defer TODO rows. If Grok changes or a behavior cannot be
  implemented, add a failing contract row with the reason and tests.

## What We Are Building

AgentScope is a free, open-source starter kit for building ACP-powered Grok
Build agent apps.

The project is a forkable React + Node reference app that:

- Embeds Grok Build through `grok agent stdio`.
- Owns the local Grok subprocess from a Node bridge server.
- Speaks JSON-RPC over stdio to the ACP agent process.
- Streams ACP activity into a browser UI over WebSocket.
- Normalizes raw ACP updates into stable app-facing TypeScript events.
- Provides reusable panels for messages, thoughts, tool calls, plans,
  permissions, sessions, MCP, memory, hooks/plugins, skills, subagents, DAD
  state, event logs, status, and errors.
- Gives developers a clean base to fork for internal tools, review consoles,
  migration assistants, audit dashboards, IDE sidebars, observability views, and
  evaluation harnesses.

Primary value:

- Hide low-level `grok agent stdio` and JSON-RPC plumbing.
- Make streamed agent activity easy to render in a product UI.
- Keep ACP-specific code isolated so forks can adapt the bridge later.
- Provide conservative safety defaults for a local developer tool.

## Locked Product Decisions

- License: MIT.
- Package manager: npm.
- Node version: Node 20 LTS.
- Backend: Express + `ws`.
- Frontend: Vite + React + TypeScript.
- Styling: plain CSS in `src/styles.css`.
- Test runner: Vitest through `vite.config.ts`.
- Browser smoke tests: Playwright.
- Default workspace: server process cwd, overridable with
  `AGENTSCOPE_WORKSPACE`.
- Grok launch command: `grok agent stdio`.
- Do not use `--yolo` by default.
- Bind local-only by default.
- Refuse non-localhost browser origins by default.
- Raw ACP payloads are disabled unless `AGENTSCOPE_DEBUG_RAW=1`.
- AgentScope supports creating a new session and loading an existing session ID.
- Unsupported ACP permission/request messages must fail closed and appear in the
  UI.

Do not add unrelated frameworks, component libraries, databases, cloud auth, or
hosted-service infrastructure for the core local app.

## Current Repository Map

Keep new work in these existing areas unless `TODO.md` explicitly changes the
architecture:

```text
server/
  app.ts                    # Express/http composition
  index.ts                  # entrypoint, startup, port errors, graceful shutdown
  runtime.ts                # connection/session/prompt state, shutdown cleanup, event fanout
  config.ts                 # env/local defaults, MCP JSON/TOML discovery, redaction
  configOverview.ts         # read-only Grok config/auth/model/rules/theme metadata
  headlessRun.ts            # safe structured grok -p run gate
  memory.ts                 # read-only Grok memory metadata inspection
  hooksPlugins.ts           # read-only hook/plugin metadata inspection
  skillsAgents.ts           # read-only skill/agent/persona metadata inspection
  acp/
    AcpClient.ts            # ACP lifecycle, sessions, prompts, host requests
    AcpTypes.ts             # JSON-RPC and ACP support types
    JsonRpcStream.ts        # child process stdio JSON-RPC transport
    normalizeUpdate.ts      # raw ACP update -> AgentScopeEvent
  routes/
    health.ts               # /health, /api/session, /api/diagnostics, /api/mcp, /api/config-overview, /api/headless/run, /api/memory, /api/hooks-plugins, /api/skills-agents, session load
    websocket.ts            # /ws browser bridge
src/
  main.tsx
  App.tsx                   # dashboard composition and WebSocket connection
  components/               # all React panels and shell components
  lib/
    browserStorage.ts       # browser storage schema, migrations, and deletion
    client.ts               # browser WebSocket client
    dashboardState.ts       # event reducer and bounded UI state
    events.ts               # shared browser/server event and message contract
    extensions.tsx          # panel/event/prompt-template extension registry
    backgroundTasks.ts      # terminal/background/scheduler task summaries
    featureFixtures.ts      # temporary DAD placeholder data for future surfaces
    observability.ts        # diagnostics, event log, export, replay, redaction
    performance.ts          # dashboard budgets, retention, local-data diagnostics
    security.ts             # browser hardening headers, payload limits, safety audit policy
    localState.ts           # browser local-state API validation/client
    mcp.ts                  # browser MCP API validation/client
    configOverview.ts       # browser config overview API validation/client
    headlessLab.ts          # browser headless command builder/output parser
    memory.ts               # browser memory API validation/client
    hooksPlugins.ts         # browser hook/plugin API validation/client
    skillsAgents.ts         # browser skills/agents API validation/client
    promptTemplates.ts      # built-in prompt templates
    slashCommands.ts        # local slash-command parser and suggestions
    timeline.ts             # timeline control policy and filter mapping
  styles.css                # all app styling
examples/prompts/           # safe read-only prompt templates
docs/                       # architecture, event map, safety, extension docs
.github/                    # CI, issue templates, PR template
tests/                      # Vitest, integration, Playwright, fixtures
scripts/                    # validation and real-Grok smoke helpers
```

The UI now uses the target cockpit shell foundation: left setup rail, center
`RunTimeline`, right `InspectorRail`, sticky `PromptDock`, `CommandPalette`,
and app-level `ErrorBoundary` wrappers. It is still transitional because several
advanced panels are visibly blocked until real backend/store data exists. Keep
`EventLog.tsx` as an advanced/debug view, and replace fixture-backed panels
with real backend/store data when implementing those features.

## Backend Boundaries

- The browser must never spawn or directly own a local stdio process.
- HTTP browser calls to the bridge must keep the local-only CORS guard and
  reject non-localhost origins.
- HTTP responses must keep the shared security headers from
  `src/lib/security.ts`; HTTP JSON, WebSocket messages, WebSocket frames, and
  replay imports must stay bounded before parsing.
- `JsonRpcStream` owns child process stdio, JSON-RPC framing, request IDs,
  response correlation, timeouts, cancellation, stdin backpressure, max-line
  guards, stderr capture, parse errors, exit handling, pending request cleanup,
  and shutdown.
- `AcpClient` owns ACP methods, session lifecycle, prompts, known permission
  requests, initialize negotiation metadata, compatibility warnings, and
  fail-closed host request handling.
- `normalizeUpdate.ts` owns conversion from raw ACP notifications/requests to
  `AgentScopeEvent` values.
- `runtime.ts` owns connection state, current session metadata, prompt running
  state, shutdown cancellation, background poller cleanup, recoverable setup
  errors, event fanout, and bounded diagnostics for
  process/WebSocket/HTTP/local-state observability.
- `setupDoctor.ts` owns local prerequisite and unsafe-configuration diagnostics
  for the CLI, `/api/doctor`, and the persistent React Setup Doctor panel. It
  must not read private Grok credential contents; report only presence,
  timestamps, health, Grok version, ACP protocol/capabilities, extension method
  mismatches, and remediation. The CLI doctor may probe `grok --version` and
  `grok agent stdio`; `/api/doctor` must reuse runtime ACP metadata instead of
  spawning another Grok process.
- Routes must call runtime methods; they should not talk to `AcpClient` or
  `JsonRpcStream` directly.
- Current HTTP surface is `/health`, `/api/session`, `/api/mcp`,
  `/api/diagnostics`, `/api/config-overview`, `/api/memory`,
  `/api/hooks-plugins`, `/api/skills-agents`,
  `POST /api/skills-agents/skill-preview`, `/api/local-state`, `/api/doctor`,
  `DELETE /api/local-state`, and `POST /api/session/load`. HTTP responses carry
  `AGENTSCOPE_HTTP_SCHEMA_VERSION`; load-session and skill-preview bodies are
  validated and reject unsupported shapes, unknown fields, malformed JSON, and
  oversized JSON bodies.
- Current WebSocket client messages are `prompt`, `cancelPrompt`,
  `resetSession`, `loadSession`, and `permission`. Add new browser commands
  through typed messages in `src/lib/events.ts`, then update the WebSocket
  route, runtime, and tests.
- WebSocket envelopes must carry `AGENTSCOPE_MESSAGE_SCHEMA_VERSION`; streamed
  event payloads must carry `AGENTSCOPE_EVENT_SCHEMA_VERSION`. Unsupported
  schema versions fail closed at the shared validators in `src/lib/events.ts`.

## Event Model

Use normalized events so forked apps do not handle raw ACP payloads throughout
the UI.

`src/lib/events.ts` is the shared browser/server contract. Do not invent
component-local event shapes for ACP data. For event changes, update:

- `src/lib/events.ts`
- `server/acp/ExtensionRouter.ts`
- `server/acp/normalizeUpdate.ts`
- `server/acp/AcpClient.ts` if host requests or permission flow change
- `src/lib/dashboardState.ts`
- affected `src/components/*`
- `docs/acp-event-map.md`
- server, frontend, and integration tests

Current event types include:

- `SessionReadyEvent`
- `AgentMessageChunkEvent`
- `AgentThoughtChunkEvent`
- `ToolCallEvent`
- `RuntimeActivityEvent`
- `PlanUpdatedEvent`
- `PermissionRequestedEvent`
- `UnsupportedRequestEvent`
- `ExtensionAuditEvent`
- `PermissionAuditEvent`
- `SafetyAuditEvent`
- `PromptResultEvent`
- `ErrorEvent`
- `ProcessLifecycleEvent`
- `RawAcpEvent`
- `SessionNotificationEvent`

Current mapping:

- Raw `session/update` + `agent_message_chunk` -> `AgentMessageChunkEvent`.
- Raw `session/update` + `agent_thought_chunk` -> `AgentThoughtChunkEvent`.
- Raw `session/update` + `tool_call` or `tool_call_update` ->
  `ToolCallEvent`.
- `ToolCallEvent` includes conservative `risk`, stable `category`, optional
  `taskId`, and sanitized optional `output`; do not render raw tool output
  directly.
- Raw `session/update` file, diff, terminal, background, MCP, hook, plugin,
  subagent, model, compaction, rewind, share, and telemetry/status variants ->
  `RuntimeActivityEvent` with bounded category, status, risk, target, task ID,
  and sanitized details.
- Raw `session/update` + `plan` -> `PlanUpdatedEvent`.
- Raw `session/update` permission request variants ->
  `PermissionRequestedEvent` with session metadata.
- Raw `session/update` error variants -> `ErrorEvent` with session metadata.
- Raw `session/update` session notification variants and
  `x.ai/session_notification` -> `SessionNotificationEvent`.
- Unknown updates -> `RawAcpEvent` with session metadata and without payload
  unless debug raw mode is on.
- Unsupported host JSON-RPC requests -> `UnsupportedRequestEvent`,
  `PermissionRequestedEvent` with `status: "unsupported"`, and JSON-RPC
  `-32601`.
- Documented Grok `x.ai/*` extension host methods are first classified by
  `ExtensionRouter` into filesystem, Git, worktree, search, terminal, code
  navigation, session, conversation/history, rewind, compaction, auth,
  feedback, telemetry, share-session, or unknown categories. Unsupported
  extension categories remain fail-closed and carry `extensionCategory` in the
  visible events. Router rows must keep capability discovery, method allowlists,
  request/response/error schema labels, and `ExtensionAuditEvent` evidence
  synchronized.
- Permission decisions -> `PermissionAuditEvent`.
- Browser-side safety decisions for session load, replay import, export,
  fail-closed actions, Headless Lab command copies and safe runs,
  browser-state reset, and local-state deletion -> `SafetyAuditEvent`.
- Grok process spawn, starting, ready, stderr, error, exit, crash, reconnect,
  restart, and shutdown transitions -> `ProcessLifecycleEvent`.

Preserve event ordering and causal links. Runtime fanout assigns monotonic
`sequence` values, preserves source-provided correlation metadata, adds
client-command correlation IDs, and filters `targetClientId` events to the
matching WebSocket client. `src/lib/dashboardState.ts` currently bounds stored
UI history to 200 events, 25 permissions, 50 audits, 50 process events, and 20
errors; update tests before changing those caps.

## Safety Rules

- Treat AgentScope as a local developer tool, not a hosted multi-user service.
- Keep the server bound to `127.0.0.1` by default.
- WebSocket origin checks currently allow missing origin plus `localhost` and
  `127.0.0.1` hostnames. Do not broaden this casually.
- Keep browser hardening headers enabled on every HTTP route:
  `Content-Security-Policy`, `Cross-Origin-Opener-Policy`,
  `Permissions-Policy`, `Referrer-Policy`, and `X-Content-Type-Options`.
- Keep shared payload limits in `src/lib/security.ts`; do not parse oversized
  HTTP JSON bodies, WebSocket messages, WebSocket frames, or replay imports.
- Do not add arbitrary shell command endpoints.
- Do not add arbitrary file read/write endpoints in AgentScope's own bridge API.
- Keep `.agentscope/` runtime data out of git.
- Show the active workspace prominently in the UI.
- Detect unsupported ACP permission/request messages, fail closed, and surface a
  useful UI error.
- Print or display a warning if configured Grok args contain `--yolo`.
- Recommend disposable repos, permission rules, tool filtering, or sandboxing
  for risky prompts.
- Do not log secrets, tokens, private session logs, raw ACP payloads, or
  sensitive local paths by default.
- Emit `SafetyAuditEvent` records for safety-sensitive browser actions so
  blocked, copied, approved, denied, deleted, validated, and failed outcomes
  remain reviewable in the timeline/Event Log.
- Do not read or expose private Grok credential files such as
  `~/.grok/auth.json` or `~/.grok/mcp_credentials.json`; only show presence,
  health, and redacted metadata.
- Config/auth/model/rules/theme discovery must stay read-only. Do not render
  project rule contents, do not read private Grok credential contents, and keep
  model/theme mutation controls fail-closed unless a versioned backend command
  contract, tests, docs, and safety workflow are added together.
- If raw debug payload capture is enabled, keep it explicitly gated, redact
  obvious secrets where practical, and apply display size limits with
  truncation metadata before exposing payloads.
- Treat normalized tool arguments, MCP config, health errors, stderr output,
  raw payloads, exports, screenshots, and test fixtures as potentially
  secret-bearing. Use `sanitizeForDisplay`, `redactSecrets`, or an equivalent
  before display/logging.
- MCP config discovery covers AgentScope env JSON, user/project
  Claude-compatible JSON, project `.mcp.json`, global `~/.grok/config.toml`,
  and project `.grok/config.toml`. Preserve native Grok TOML source priority,
  show timeout/OAuth/tool schema/resource/prompt/capability metadata, and never
  read `~/.grok/mcp_credentials.json`.
- Live MCP enable, disable, status refresh, and tool-use controls must remain
  fail-closed unless a versioned backend command contract, tests, docs, and
  safety workflow are added together.
- Skills/agents metadata must stay read-only. Skill content previews require an
  explicit browser action, must be redacted and bounded, and must only read a
  discovered skill ID. `/skillify`, `/create-skill`, direct skill invocation,
  subagent spawn/resume, and worktree actions remain fail-closed unless a
  versioned backend command contract, tests, docs, and safety workflow are
  added together.
- Browser storage must be schema-versioned, bounded, and normalized before it
  reaches React state. Persisted UI state includes timeline search, category
  filters, follow-stream state, selected entries, and scroll anchors. Do not
  persist secret-looking or oversized prompt drafts.
- `.agentscope/` local state must stay disabled by default, schema-versioned,
  redacted before persistence, bounded by retention limits, recoverable from
  corruption with backups, and deletable only within the active workspace.
  Browser code must validate `/api/local-state` responses through
  `src/lib/localState.ts` before rendering recent sessions or replay metadata.

## Frontend Rules

- Keep frontend design utilitarian and developer-tool focused.
- The first screen should be the working app, not a marketing landing page.
- All app styling belongs in `src/styles.css`; use plain CSS for the core app.
- Use `lucide-react` icons for new icon UI when an icon is appropriate.
- Major UI work should move toward the `TODO.md` cockpit direction: semantic
  color tokens, neutral dark surfaces, dense layout, accessible states,
  left rail navigation, 8px-or-less panel/card radius, no decorative
  blobs/gradients, no overflow, and no overlapping text.
- Browser code should use `src/lib/client.ts` and typed
  `AgentScopeClientMessage` values rather than parsing ACP directly.
- Prompt slash commands must route through `src/lib/slashCommands.ts`; do not
  send unsupported slash commands to Grok. Unsupported commands must surface as
  visible recoverable errors.
- `VITE_AGENTSCOPE_WS_URL` overrides the default WebSocket URL; local Vite
  development connects to backend port `5179` by default.
- `src/lib/extensions.tsx` currently supports `registerPanel`,
  `registerEventHandler`, and `registerPromptTemplate`, but only prompt
  templates and event handlers are wired into `App.tsx`. Do not imply the panel
  registry UI is complete until it is rendered and tested.
- `src/lib/featureFixtures.ts` is temporary/demo fixture data for the
  placeholder DAD panel. MCP, Config, Headless Lab, Memory, Hooks & Plugins,
  and Skills/Subagents panels use backend/store data or structured local
  command-builder data with redaction and tests.
- Performance/reliability/local-data work must use `src/lib/performance.ts`
  for shared budgets, retention limits, render-strategy hints, event-memory
  estimates, and browser/local-state diagnostics. Do not add new hardcoded
  dashboard retention limits in components.
- Headless Lab must stay command-builder driven. Do not add arbitrary shell
  execution; browser-started runs must go through structured read-risk
  `run-safe` requests for the configured workspace, and write/execute/yolo or
  cross-workspace requests must fail closed before Grok is spawned.
- Event Log/export/replay work must use `src/lib/observability.ts`. Keep
  replay bundles schema-versioned, validate imports before rendering, omit raw
  payloads by default, redact secret-looking values, bound exported event
  counts, and update diagnostics/docs/tests together.

## Documentation And Foundation Files

Open-source foundation files exist and must stay current:

- `LICENSE`
- `README.md`
- `CONTRIBUTING.md`
- `SECURITY.md`
- `CHANGELOG.md`
- `CODE_OF_CONDUCT.md`
- `.github/workflows/ci.yml`
- `.github/ISSUE_TEMPLATE/*`
- `.github/pull_request_template.md`

When changing ACP behavior, event names, safety defaults, extension APIs,
configuration, env vars, fork points, or validation commands, update the
matching docs in the same change:

- `README.md`
- `.env.example`
- `docs/architecture.md`
- `docs/acp-event-map.md`
- `docs/safety.md`
- `docs/extending.md`
- `docs/scope.md`
- `docs/forking.md`
- `docs/release.md`
- `CHANGELOG.md` under `Unreleased`
- PR template or CI workflow if the validation contract changes

Environment/config changes must keep `server/config.ts`, `.env.example`,
README, safety docs, architecture docs, and tests synchronized.

## Testing And Validation

The current deterministic gate is:

```bash
npm run test:all
```

`test:all` runs typecheck through `format:check`, validation contract checks,
TODO/E2E/schema/docs contract checks, setup doctor, coverage, integration
tests, accessibility smoke assertions, visual/performance/security contract
checks, Playwright e2e, raw-debug Playwright e2e, and the production build. It
does not run `npm run test:real-grok` or `npm audit --omit=dev`.

Current scripts:

- `npm run lint` and `npm run format:check`: currently typecheck aliases.
- `npm run check:validation`: verifies required scripts and fails on skipped or
  focused tests.
- `npm run check:grok-docs`: verifies the Grok source documentation coverage
  inventory and feature matrix, including local source hash/heading drift and
  concrete UI/server mappings for every source heading.
- `npm run check:todo`: verifies every TODO row has section-level contract
  mapping, required edge-case coverage, manual verification coverage, and no
  completion evidence from fixture-only data, hidden registries, or TODO/FIXME
  comments in required implementation files.
- `npm run check:e2e-coverage`: verifies every TODO row has E2E or non-browser
  contract coverage.
- `npm run check:surface-states`: verifies every user-visible component surface
  defines loading, empty, success, error, disconnected, permission-denied,
  unsupported, and raw-debug-off states with tests and docs.
- `npm run check:schemas`: verifies event, WebSocket, config, config overview,
  headless lab, export/replay, performance/reliability, local-state,
  setup-doctor, MCP, memory, hooks/plugins, skills/agents, and extension schema
  contracts.
- `npm run check:docs`: verifies docs, env vars, package scripts, and safety
  claims do not drift.
- `npm run snapshot:grok-docs`: refreshes the local Grok docs inventory and
  heading-level feature matrix from `~/.grok`.
- `npm run doctor`: runs local setup diagnostics, including direct Grok version,
  ACP startup, package, auth freshness, sandbox, browser, and port checks.
- `npm run test`: Vitest unit tests.
- `npm run test:coverage`: Vitest with 100% statement, branch, function, and
  line thresholds for `server/**/*.ts` and `src/**/*.{ts,tsx}`.
- `npm run test:integration`: backend integration tests.
- `npm run test:a11y`: accessibility coverage contract plus Chromium smoke
  assertions for landmarks, accessible names, keyboard activation, live status,
  and reduced-motion mode.
- `npm run test:visual`, `npm run test:performance`, and
  `npm run test:security`: contract gates for the corresponding coverage
  categories.
- `npm run test:e2e`: Playwright smoke tests with mock Grok on ports
  `6179/6173`.
- `npm run test:e2e:raw`: Playwright raw-debug smoke tests with
  `AGENTSCOPE_DEBUG_RAW=1` on ports `6279/6273`.
- `npm run build`: typecheck and Vite production build.
- `npm run test:real-grok`: local-only real Grok smoke test requiring installed
  and authenticated Grok Build.

Do not lower coverage thresholds, exclude app code to pass coverage, add
test-only production paths, or commit skipped/focused tests.

Use targeted tests while developing, then run the appropriate gate before
committing:

- Backend/ACP/runtime/WebSocket changes: update `tests/server/*` and
  `tests/integration/backend.test.ts`; use `tests/fixtures/mock-grok-agent.mjs`
  for deterministic tests.
- Frontend/event/UI changes: update `tests/frontend/*`; event model changes also
  need server normalizer/client tests.
- Smoke-sensitive UI changes: run `npm run test:e2e`; run
  `npm run test:e2e:raw` for raw payload/debug UI changes.
- ACP bridge, runtime, WebSocket, or release-readiness changes: also run
  `npm run test:real-grok` when Grok is available.
- Dependency/security/release work: include `npm audit --omit=dev`.

Manual checks when relevant:

- `npm run dev`
- `/health`
- WebSocket connection and reconnect behavior
- prompt streaming
- new session and load session flows
- unsupported permission/request visibly fails closed
- raw payloads absent by default and visible only with `AGENTSCOPE_DEBUG_RAW=1`
- `git status --short` before and after safe demo prompts to confirm no demo
  file edits

## Development Expectations

- Prefer small, focused changes that match the phase currently being
  implemented.
- Preserve separation between ACP process code, WebSocket routing, event
  normalization, runtime state, and React rendering.
- Add tests with behavior changes.
- Update docs with product-visible, safety-relevant, or public API changes.
- Keep examples in `examples/prompts/` read-only and safe by default.
- Avoid adding abstractions before AgentScope needs them.

## Non-Goals

Do not implement these unless `TODO.md` is updated first:

- Full IDE behavior.
- Cloud multi-user auth.
- Remote access to the local Grok process.
- Destructive git/file operations from the UI.
- Replacement for the Grok TUI.

AgentScope full scope does include the extension API, permission control
surface, MCP explorer, sessions/workspaces/worktrees, memory browser,
hook/plugin inspector, optional DAD panel/example, and shareable demo polish
listed in `TODO.md`.

## Definition Of Done

A completed AgentScope section needs:

- Implementation aligned with `TODO.md`.
- Tests covering behavior, failure modes, redaction, and safety defaults.
- Documentation updates where applicable.
- Manual verification notes for UI, WebSocket, session, safety, or demo flows
  touched by the change.
- Passing relevant validation commands, with any unavailable command reported.
- `CHANGELOG.md` updated under `Unreleased` for completed product sections.
- Work committed locally to `main` with a conventional commit message and no
  attribution.

AgentScope core is not complete until the full definition of done in `TODO.md`
is satisfied, including CI, real Grok smoke coverage, conservative safety docs,
safe demo prompt verification, and `docs/release.md` readiness.
