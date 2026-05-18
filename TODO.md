# AgentScope TODO

AgentScope is a starter kit for building ACP-powered Grok Build agent apps.

The goal is to give developers a forkable React + Node reference app that embeds
Grok Build through ACP, streams agent activity into a browser UI, and exposes
clean extension points for custom agent products.

## Source Basis

Primary local documentation:

- Grok Build can be used as an interactive TUI, headless scripting tool, or ACP
  integration surface. See [Getting Started](/home/tetsuo/.grok/docs/user-guide/01-getting-started.md:1),
  lines 1-4.
- ACP agent mode runs Grok as a persistent JSON-RPC server over stdio. See
  [Agent Mode](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:1), lines
  1-4 and [stdio transport](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:19),
  lines 19-31.
- ACP gives session management, streamed responses, tool visibility, thought
  streams, and permission handling. See [ACP capabilities](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:7),
  lines 7-15.
- ACP session lifecycle is initialize, create/load session, prompt, receive
  updates, and handle permissions. See [ACP lifecycle](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:67),
  lines 67-75.
- ACP rich streaming includes `agent_message_chunk`, `agent_thought_chunk`,
  `tool_call`, and `plan`. See [Rich Streaming](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:97),
  lines 97-108.
- Grok extension methods include filesystem, git, git worktree, search,
  terminal, code navigation, session management, rewind, compaction,
  authentication, feedback, and telemetry. See [Extension Methods](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:112),
  lines 112-129.
- Sessions are persisted across TUI, headless, and ACP modes. See
  [Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:1),
  lines 1-18.
- ACP sessions can be created and loaded by protocol methods. See
  [Agent stdio Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:183),
  lines 183-202.
- Worktree sessions isolate session forks and subagent work. See
  [Worktree Sessions](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:232),
  lines 232-242.
- Headless mode is useful for scripts, bots, integrations, and programmatic
  output. See [Headless Mode](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:1),
  lines 1-8.
- Headless output can be plain, JSON, or streaming JSON. See
  [Output Formats](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:115),
  lines 115-160.
- Tool filters and permission rules exist for limiting available tools and
  gating execution. See [Tool Filtering](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:47),
  lines 47-80 and [Permission Rules](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:82),
  lines 82-111.
- Subagents run independent child sessions with their own context and optional
  inherited context. See [Subagents](/home/tetsuo/.grok/docs/user-guide/15-subagents.md:1),
  lines 1-4 and [How Subagents Work](/home/tetsuo/.grok/docs/user-guide/15-subagents.md:25),
  lines 25-34.
- Built-in subagent types are `general-purpose`, `explore`, and `plan`. See
  [Built-in Agent Types](/home/tetsuo/.grok/docs/user-guide/15-subagents.md:38),
  lines 38-47.
- Subagents can be constrained by capability modes. See
  [Capability Modes](/home/tetsuo/.grok/docs/user-guide/15-subagents.md:89),
  lines 89-100.
- Plan mode lets Grok read/search freely while writing only to `plan.md` until
  user approval. See [Plan Mode](/home/tetsuo/.grok/docs/user-guide/18-plan-mode.md:1),
  lines 1-17.
- Plan approval supports approve, revise, and inline plan review. See
  [Plan Approval](/home/tetsuo/.grok/docs/user-guide/18-plan-mode.md:61),
  lines 61-97.
- Plugins bundle skills, agents, hooks, MCP servers, and LSP configs. See
  [Plugins](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:1), lines 1-17.
- Plugin trust is required before hooks and MCP servers execute. See
  [Plugin Trust Model](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:149),
  lines 149-159.
- Skills are reusable workflow packages discovered from project, repo, user, and
  Claude-compatible directories. See [Skills](/home/tetsuo/.grok/docs/user-guide/08-skills.md:1),
  lines 1-12 and [Skill Locations](/home/tetsuo/.grok/docs/user-guide/08-skills.md:15),
  lines 15-29.
- `/skillify` captures workflows as reusable skills. See
  [Creating Skills with /skillify](/home/tetsuo/.grok/docs/user-guide/08-skills.md:91),
  lines 91-135.
- Hooks can block actions, react to events, and set up context. See
  [Hooks](/home/tetsuo/.grok/docs/user-guide/10-hooks.md:1), lines 1-24.
- Hook events include `SessionStart`, `UserPromptSubmit`, `PreToolUse`,
  `PostToolUse`, `PreCompact`, `Stop`, and `Notification`. See
  [Hook Events](/home/tetsuo/.grok/docs/user-guide/10-hooks.md:74), lines
  74-87.
- Hooks receive JSON on stdin and blocking hooks can return allow/deny decisions.
  See [Writing Hook Scripts](/home/tetsuo/.grok/docs/user-guide/10-hooks.md:134),
  lines 134-165.
- MCP servers extend Grok with external tools. See
  [MCP Servers](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:1),
  lines 1-13.
- MCP supports local stdio servers, HTTP/SSE servers, project-scoped config,
  runtime toggling, tool discovery, and OAuth. See
  [MCP Configuration](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:17),
  lines 17-52, [Project-Scoped MCP Servers](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:81),
  lines 81-112, [Live Toggle](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:125),
  lines 125-147, and [MCP OAuth](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:165),
  lines 165-167.
- Memory can persist facts, decisions, debugging workflows, and project context
  across sessions. See [Cross-Session Memory](/home/tetsuo/.grok/docs/user-guide/12-memory.md:1),
  lines 1-16.
- Memory is stored as Markdown plus SQLite index and supports `/flush`,
  `/dream`, file browsing, search, and first-turn injection. See
  [Memory Storage](/home/tetsuo/.grok/docs/user-guide/12-memory.md:83),
  lines 83-98, [Flush](/home/tetsuo/.grok/docs/user-guide/12-memory.md:115),
  lines 115-129, [Dream](/home/tetsuo/.grok/docs/user-guide/12-memory.md:222),
  lines 222-242, [Memory Search](/home/tetsuo/.grok/docs/user-guide/12-memory.md:266),
  lines 266-318, and [First-Turn Injection](/home/tetsuo/.grok/docs/user-guide/12-memory.md:246),
  lines 246-262.
- Background commands, `/loop`, `monitor`, scheduler, and queue pane provide
  long-running task support. See [Background Tasks](/home/tetsuo/.grok/docs/user-guide/19-background-tasks.md:1),
  lines 1-17, [Loop](/home/tetsuo/.grok/docs/user-guide/19-background-tasks.md:52),
  lines 52-84, [Monitor](/home/tetsuo/.grok/docs/user-guide/19-background-tasks.md:88),
  lines 88-138, [Scheduler](/home/tetsuo/.grok/docs/user-guide/19-background-tasks.md:142),
  lines 142-164, and [Queue Pane](/home/tetsuo/.grok/docs/user-guide/19-background-tasks.md:168),
  lines 168-175.
- Sandbox mode uses OS-level primitives to restrict filesystem and child-process
  network access. See [Sandbox Mode](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:1),
  lines 1-5, [Profiles](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:24),
  lines 24-49, and [How It Works](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:90),
  lines 90-120.
- Grok Build media commands `/imagine` and `/imagine-video` exist. They are not
  part of the core dashboard path, but they are useful future examples for
  media-focused AgentScope forks. See [Media Generation](/home/tetsuo/.grok/docs/user-guide/04-slash-commands.md:216),
  lines 216-232.
- Grok Build theming can be customized through built-in themes and
  `pager.toml`; useful for later UI inspiration, but not required for the core
  AgentScope UI.
  See [Theming](/home/tetsuo/.grok/docs/user-guide/06-theming.md:1), lines
  1-26 and [Deep Customization](/home/tetsuo/.grok/docs/user-guide/06-theming.md:110),
  lines 110-115.
- The local DAD plugin is a useful example of a Grok Build plugin with runtime
  supervision, evidence gates, recurring loops, watchdogs, traces, and commands.
  See [DAD README](/home/tetsuo/.grok/installed-plugins/dad-c158600c/README.md:22),
  lines 22-31, [DAD failure modes](/home/tetsuo/.grok/installed-plugins/dad-c158600c/README.md:89),
  lines 89-105, [DAD runtime](/home/tetsuo/.grok/installed-plugins/dad-c158600c/README.md:113),
  lines 113-133, and [DAD startup](/home/tetsuo/.grok/installed-plugins/dad-c158600c/README.md:154),
  lines 154-160.

Official external references for public-facing README/blog citations:

- xAI launch post: https://x.ai/news/grok-build-cli
- xAI Build overview: https://docs.x.ai/build/overview
- xAI Headless and ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli

## Product Definition

Build AgentScope as:

> A starter kit for building ACP-powered Grok Build agent apps.

Repository description:

> Forkable React + Node starter kit for embedding Grok Build via ACP, with
> streamed messages, thoughts, tool calls, plans, and session state.

Primary value:

- Hide the low-level JSON-RPC and `grok agent stdio` process plumbing.
- Normalize streamed ACP events into app-friendly objects.
- Provide reusable UI panels for common agent app surfaces.
- Give developers a clean base to fork for internal tools, dashboards, IDE
  sidebars, review consoles, migration assistants, and evaluation harnesses.

## Product Decisions

These decisions define AgentScope. Build order can be phased, but the scope is
the whole product described in this file.

- Project name: **AgentScope**.
- Repository directory: `agentscope`.
- Package name: `agentscope`.
- License: MIT.
- Distribution model: free and open source.
- Primary audience: developers who want to fork a working ACP/Grok Build app
  starter instead of implementing stdio JSON-RPC and streaming UI plumbing from
  scratch.
- Primary agent target: Grok Build.
- ACP portability: keep the ACP client layer isolated and documented so forks
  can adapt it to other ACP-compatible agents, but do not market AgentScope as
  a generic multi-agent framework.
- Package manager: npm, because it is the lowest-friction default for forks.
- Backend server: Express + `ws`.
- Frontend stack: Vite + React + TypeScript.
- Styling: plain CSS in `src/styles.css`, no component framework in the core
  app.
- Test runner: Vitest for backend/unit/component tests.
- Browser smoke tests: Playwright after the UI exists.
- Minimum Node version: Node 20 LTS.
- CI Node version: Node 20.
- Runtime OS target: macOS and Linux, matching the common Grok Build local CLI
  development path.
- Hosted demo: not provided by default because the app controls a local `grok`
  process.
- Default workspace: the server process working directory, with
  `AGENTSCOPE_WORKSPACE` as an override.
- Session behavior: create a fresh ACP session by default, and support loading
  an existing session by ID through `AGENTSCOPE_SESSION_ID` and a simple UI
  field.
- Raw ACP debug visibility: disabled by default; available only when
  `AGENTSCOPE_DEBUG_RAW=1` is set, then exposed behind a UI toggle.
- Permission behavior: no `--yolo` by default. The bridge must first detect
  unsupported ACP permission/request messages, fail closed, and show an
  actionable UI error. AgentScope should then add a deliberate permission
  control surface rather than hiding permission events.
- MCP support: start with `mcpServers: []`, document how to pass MCP servers
  through ACP session config, then add an MCP explorer/control surface with
  allowlist-oriented UX.
- Worktree support: part of AgentScope scope after session and workspace
  management are stable.
- Memory browser: part of AgentScope scope after session state and event
  rendering are stable.
- Hook/plugin inspector: part of AgentScope scope after the extension API is
  stable.
- DAD integration: an advanced AgentScope panel/example after the core
  dashboard, event model, and extension surfaces are stable.
- Public release target: tag `v0.1.0` when the first complete AgentScope core
  slice passes its Definition Of Done, then continue shipping the remaining
  AgentScope surfaces from this TODO.

## Intended Use Cases

- Internal code review console.
- Security audit dashboard.
- Migration or refactor assistant.
- Release checklist agent.
- Repo exploration UI.
- Custom IDE sidebar prototype.
- Agent observability viewer.
- Evaluation harness for repo-based agent prompts.
- Plugin demo shell for Grok Build workflows.

## Non-Goals For AgentScope

- Do not build a full IDE.
- Do not build cloud multi-user auth.
- Do not persist user data outside local session files unless explicitly enabled.
- Do not support arbitrary remote access to the local Grok process.
- Do not run with `--yolo` by default.
- Do not expose arbitrary destructive git/file operations from custom HTTP or
  WebSocket endpoints. Tool actions must flow through Grok/ACP and the
  permission/safety model.
- Do not attempt to replace the Grok TUI.

## AgentScope Architecture

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

Rationale:

- `grok agent stdio` is the documented ACP transport for IDEs, custom apps, and
  ACP clients. Source: [stdio transport](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:19),
  lines 19-31.
- ACP sends structured JSON-RPC messages and streamed updates. Source:
  [ACP lifecycle](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:67),
  lines 67-75 and [Rich Streaming](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:97),
  lines 97-108.
- The browser cannot directly own a local stdio process in a normal web app, so
  the Node bridge owns the Grok subprocess and forwards normalized events.

## Repository Structure

Target structure:

```text
agentscope/
  README.md
  TODO.md
  package.json
  tsconfig.json
  vite.config.ts
  .gitignore
  .env.example
  server/
    index.ts
    acp/
      AcpClient.ts
      AcpTypes.ts
      normalizeUpdate.ts
      JsonRpcStream.ts
    routes/
      websocket.ts
      health.ts
    config.ts
  src/
    main.tsx
    App.tsx
    lib/
      client.ts
      events.ts
    components/
      AppShell.tsx
      SessionHeader.tsx
      PromptComposer.tsx
      SessionControls.tsx
      MessageStream.tsx
      ThoughtPanel.tsx
      ToolCallTimeline.tsx
      PlanPanel.tsx
      PermissionPanel.tsx
      McpExplorer.tsx
      SessionsPanel.tsx
      MemoryBrowser.tsx
      HookPluginInspector.tsx
      DadPanel.tsx
      EventLog.tsx
      StatusBar.tsx
      SafetyBanner.tsx
    styles.css
  examples/
    prompts/
      repo-architecture.md
      refactor-plan-readonly.md
      code-review-readonly.md
  docs/
    architecture.md
    extending.md
    acp-event-map.md
    safety.md
    release.md
    scope.md
    forking.md
  .github/
    workflows/
      ci.yml
    ISSUE_TEMPLATE/
      bug_report.md
      feature_request.md
    pull_request_template.md
  LICENSE
  CONTRIBUTING.md
  CODE_OF_CONDUCT.md
  SECURITY.md
  CHANGELOG.md
  AGENTS.md
  .nvmrc
```

## Core Data Model

Define normalized events so forked apps do not need to deal with raw ACP payloads
everywhere.

Required normalized event types:

```ts
type AgentScopeEvent =
  | SessionReadyEvent
  | AgentMessageChunkEvent
  | AgentThoughtChunkEvent
  | ToolCallEvent
  | PlanUpdatedEvent
  | PermissionRequestedEvent
  | UnsupportedRequestEvent
  | ErrorEvent
  | RawAcpEvent;
```

Initial mapping:

- Raw `session/update` + `agent_message_chunk` -> `AgentMessageChunkEvent`.
- Raw `session/update` + `agent_thought_chunk` -> `AgentThoughtChunkEvent`.
- Raw `session/update` + `tool_call` -> `ToolCallEvent`.
- Raw `session/update` + `plan` -> `PlanUpdatedEvent`.

Source: [Rich Streaming](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:97),
lines 97-108.

## AgentScope Work Matrix

Every row must have implementation, tests, docs where applicable, and a manual
verification note before the related feature is considered done.

| ID | Area | Required Outcome | Verification |
| --- | --- | --- | --- |
| A0 | Open-source foundation | Repo has MIT license, README, contribution docs, security policy, changelog, CI, issue templates, PR template, and clear free/open-source positioning. | `npm run typecheck`, `npm run test`, `npm run build`, CI green. |
| A1 | ACP process bridge | Node can spawn `grok agent stdio`, initialize ACP, create/load a session, send prompts, parse JSON-RPC lines, route notifications, and shut down cleanly. | Unit tests with mocked child process plus one local smoke test with Grok installed. |
| A2 | WebSocket bridge | Browser can connect locally, submit prompts, receive normalized events, and see connection/session state. | Unit tests for message routing plus manual browser prompt. |
| A3 | Event normalization | `agent_message_chunk`, `agent_thought_chunk`, `tool_call`, `plan`, errors, and unknown events become stable TypeScript events. | Fixture tests for every event type and unknown payloads. |
| A4 | Dashboard UI | React app renders prompt composer, session header, message stream, thoughts, tool timeline, plan panel, event log, status bar, loading states, empty states, and errors. | Component tests plus Playwright smoke after UI is wired. |
| A5 | Safety defaults | Server binds locally, no `--yolo` by default, raw logs off by default, unsupported permission messages fail closed, active workspace visible. | Unit tests for config defaults and manual blocked/unsupported state check. |
| A6 | Forkability | Docs explain architecture, event map, extension points, prompt templates, safety model, and how to add panels/workflows. | README/doc review against all intended use cases. |
| A7 | Demo | Safe read-only demo prompt works on a local repo and produces visible streamed answer/tool/plan activity without file edits. | Manual demo run and clean `git status` after prompt. |
| A8 | Extension API | Forks can register panels, event handlers, and prompt templates without editing the core stream plumbing. | Unit tests for registration plus example fork points documented. |
| A9 | Permission control surface | ACP permission/request messages are rendered in a dedicated UI with fail-closed defaults, explicit user action, audit history, and no accidental approval path. | Fixture tests for request states plus manual blocked/allowed flows with safe test tools. |
| A10 | MCP explorer | AgentScope can display configured MCP servers, connection state, discovered tools, risk labels, and allowlist guidance without exposing secrets. | Mocked MCP/session config tests plus manual local MCP server check. |
| A11 | Sessions and workspaces | UI can create/load sessions, list recent local sessions where available, show workspace context, and create isolated worktree-backed sessions when explicitly requested. | Unit tests for session commands plus manual create/load/worktree verification. |
| A12 | Memory browser | UI can inspect relevant Grok memory/search surfaces safely, with redaction guidance and no default public logging of private memory. | Mocked memory fixture tests plus manual browse/search check. |
| A13 | Hook/plugin inspector | UI can show configured skills, hooks, plugins, trust state, and recent hook/plugin events without executing untrusted components from the browser. | Fixture tests plus manual inspection against local Grok plugin config. |
| A14 | DAD panel/example | AgentScope includes an advanced DAD-oriented panel/example showing supervision state, traces, watchdogs, loops, and evidence gates after the core extension model is stable. | Mocked DAD event tests plus manual demo against local DAD plugin if installed. |
| A15 | Shareable Grok Build demo | Repo includes a polished, repeatable demo flow that shows live streamed messages, thoughts, tools, plans, sessions, and safety posture clearly enough for screenshots/video. | Fresh clone run, demo prompt, screenshot/video checklist, and clean `git status`. |

## Phase 0 - Repo Foundation

- [x] Add `README.md` with product positioning:
  - [x] "AgentScope is a starter kit for building ACP-powered Grok Build agent apps."
  - [x] "Free and open source under the MIT license."
  - [x] Include public xAI links from the Source Basis section.
  - [x] Include local development instructions.
  - [x] Include safety warning that this starts a local Grok process.
  - [x] Include "What You Can Build" use-case list.
  - [x] Include "Fork Points" for backend, event model, and React panels.
- [x] Add `LICENSE`:
  - [x] MIT license.
- [x] Add `CONTRIBUTING.md`:
  - [x] Local setup.
  - [x] Branch naming.
  - [x] Test commands.
  - [x] PR expectations.
  - [x] No secrets or private session logs in issues/PRs.
- [x] Add `CODE_OF_CONDUCT.md`:
  - [x] Use Contributor Covenant-style expectations, written succinctly.
- [x] Add `SECURITY.md`:
  - [x] Explain local-process risk model.
  - [x] Explain private vulnerability report path.
  - [x] Explain not to paste secrets/session logs into public issues.
- [x] Add `CHANGELOG.md`:
  - [x] Keep a `## Unreleased` section.
  - [x] Use semantic version sections after release.
- [x] Add `AGENTS.md`:
  - [x] Project rules for future coding agents.
  - [x] Test commands.
  - [x] Safety constraints around ACP/local process changes.
- [x] Add `.nvmrc`:
  - [x] `20`
- [x] Add `package.json` `engines`:
  - [x] `node >=20`
- [x] Add `.github/workflows/ci.yml`:
  - [x] Run install.
  - [x] Run typecheck.
  - [x] Run tests.
  - [x] Run build.
- [x] Add GitHub issue templates:
  - [x] Bug report.
  - [x] Feature request.
- [x] Add PR template:
  - [x] Summary.
  - [x] Screenshots/video if UI changed.
  - [x] Test checklist.
  - [x] Safety notes if agent permissions/tools changed.
- [x] Add `.gitignore`:
  - [x] `node_modules/`
  - [x] `dist/`
  - [x] `.env`
  - [x] `.agentscope/`
  - [x] log files
- [x] Add `.env.example`:
  - [x] `AGENTSCOPE_WORKSPACE=/path/to/repo`
  - [x] `AGENTSCOPE_GROK_BIN=grok`
  - [x] `AGENTSCOPE_GROK_ARGS=agent stdio`
  - [x] `AGENTSCOPE_PORT=5179`
  - [x] `AGENTSCOPE_READ_ONLY_PROMPT=1`
  - [x] `AGENTSCOPE_SESSION_ID=`
  - [x] `AGENTSCOPE_DEBUG_RAW=0`
- [x] Add package scripts:
  - [x] `dev`
  - [x] `dev:server`
  - [x] `dev:web`
  - [x] `build`
  - [x] `typecheck`
  - [x] `lint`
  - [x] `test`
- [x] Implement selected stack:
  - [x] TypeScript
  - [x] Vite
  - [x] React
  - [x] Express
  - [x] `ws`
  - [x] `tsx` for development server
  - [x] Vitest
  - [x] Playwright smoke test dependency after UI is wired

## Phase 1 - ACP Bridge

Build a robust wrapper around `grok agent stdio`.

Requirements:

- [x] Implement `JsonRpcStream`.
  - [x] Spawn configured binary and args, default `grok agent stdio`.
  - [x] Parse stdout as newline-delimited JSON.
  - [x] Forward stderr to server logs.
  - [x] Track pending requests by `id`.
  - [x] Reject pending requests on timeout.
  - [x] Reject pending requests if ACP returns `error`.
  - [x] Cleanly kill child process on server shutdown.
- [x] Implement `AcpClient`.
  - [x] `initialize()`.
  - [x] `authenticate()` if required by current Grok version.
  - [x] `newSession(cwd, mcpServers)`.
  - [x] `loadSession(sessionId, cwd, mcpServers)`.
  - [x] `createOrLoadSession({ cwd, sessionId, mcpServers })`.
  - [x] `prompt(sessionId, text)`.
  - [x] `onUpdate(callback)`.
  - [x] `dispose()`.
- [x] Use protocol lifecycle from docs:
  - [x] initialize.
  - [x] create session.
  - [x] send prompt.
  - [x] receive updates.
  - [x] detect permission/request messages and fail closed before the
    permission control surface is implemented.
  Source: [ACP lifecycle](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:67),
  lines 67-75.
- [x] Include auth handling notes:
  - [x] Assume `grok` is already authenticated locally for the core app.
  - [x] Detect auth failure and show actionable message.
  - [x] Support API key path via `GROK_CODE_XAI_API_KEY` once the local-auth
    path is stable.
- [x] Include session methods because ACP sessions persist and can be loaded.
  Source: [Agent stdio Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:183),
  lines 183-202.
- [x] Implement fail-closed handling for unknown JSON-RPC requests from Grok:
  - [x] Log the method name.
  - [x] Emit `PermissionRequestedEvent` or `UnsupportedRequestEvent`.
  - [x] Do not auto-approve anything.
  - [x] Show UI guidance to rerun with a safer prompt or use the permission
    control surface once it exists.

Acceptance checks:

- [x] Server starts Grok subprocess.
- [x] Server initializes ACP connection.
- [x] Server creates a session for configured workspace.
- [x] Server loads a session when `AGENTSCOPE_SESSION_ID` is provided.
- [x] Server can send prompt and receive at least one raw `session/update`.
- [x] Server logs Grok process exit and exposes disconnected status to UI.
- [x] Unknown JSON-RPC request fails closed and appears in UI.

## Phase 2 - WebSocket Bridge

Expose a small local API for the React app.

Endpoints:

- [x] `GET /health`
  - [x] Returns server status.
  - [x] Includes whether Grok process is connected.
- [x] `GET /api/session`
  - [x] Returns current session metadata.
- [x] `POST /api/session/load`
  - [x] Accepts a session ID.
  - [x] Loads the session through ACP.
  - [x] Broadcasts new `SessionReadyEvent`.
- [x] WebSocket `/ws`
  - [x] Browser sends `{ type: "prompt", text: string }`.
  - [x] Browser sends `{ type: "resetSession" }`.
  - [x] Browser sends `{ type: "loadSession", sessionId: string }`.
  - [x] Browser receives normalized events.
  - [x] Browser receives raw events only when `AGENTSCOPE_DEBUG_RAW=1`.

Rules:

- [x] Only bind to `127.0.0.1` by default.
- [x] Refuse non-localhost origins by default.
- [x] Do not expose arbitrary shell command endpoints.
- [x] Do not expose arbitrary file read/write endpoints from AgentScope's own
  bridge API.

Why local-only:

- AgentScope controls a local Grok process with filesystem and terminal
  capabilities. It must not become an unauthenticated remote control surface.
  This follows the same caution implied by Grok plugin trust and sandbox docs.
  Sources: [Plugin Trust Model](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:149),
  lines 149-159 and [Sandbox Mode](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:1),
  lines 1-5.

Acceptance checks:

- [x] Browser connects to WebSocket.
- [x] Browser can send prompt.
- [x] Browser receives `SessionReadyEvent`.
- [x] Browser receives streamed message chunks.
- [x] Browser shows connection lost if server or Grok subprocess exits.
- [x] Browser can load a known session ID.
- [x] Raw ACP payloads are not sent when debug mode is disabled.

## Phase 3 - Event Normalization

Implement `normalizeUpdate(raw)` as the central compatibility layer.

Tasks:

- [x] Normalize `agent_message_chunk`.
  - [x] Extract text from `update.content.text`.
  - [x] Preserve raw payload in debug field.
- [x] Normalize `agent_thought_chunk`.
  - [x] Extract text from `update.content.text`.
  - [x] Store separately from answer text.
- [x] Normalize `tool_call`.
  - [x] Extract tool name.
  - [x] Extract arguments if present.
  - [x] Extract status if present.
  - [x] Add timestamp.
- [x] Normalize `plan`.
  - [x] Extract entries.
  - [x] Store full latest plan.
- [x] Preserve unknown `session/update` types as `RawAcpEvent`.
- [x] Normalize unsupported JSON-RPC requests from Grok as
  `UnsupportedRequestEvent`.
- [x] Add a `risk` field to tool events with initial values:
  - [x] `unknown`
  - [x] `read`
  - [x] `write`
  - [x] `execute`
  - [x] `network`
- [x] Add tests with fixture payloads.

Source: [Rich Streaming](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:97),
lines 97-108.

Acceptance checks:

- [x] Fixture for each documented stream type.
- [x] Unknown update does not crash.
- [x] UI can render event stream from normalized fixtures without live Grok.

## Phase 4 - React Dashboard

Build the first useful UI.

Layout:

```text
+-------------------------------------------------------------+
| SessionHeader: workspace, session id, connection, model      |
+--------------------------+----------------------------------+
| PromptComposer           | MessageStream                    |
|                          |                                  |
| PlanPanel                |                                  |
|                          |                                  |
| ToolCallTimeline         |                                  |
|                          |                                  |
| ThoughtPanel             |                                  |
|                          |                                  |
| EventLog/debug           |                                  |
+--------------------------+----------------------------------+
| StatusBar                                                   |
+-------------------------------------------------------------+
```

Components:

- [x] `AppShell`
  - [x] Stable two-column layout.
  - [x] Responsive single-column layout for narrow screens.
- [x] `SessionHeader`
  - [x] Workspace path.
  - [x] Session ID.
  - [x] Grok connection state.
  - [x] Prompt running state.
  - [x] Button to copy session ID.
- [x] `PromptComposer`
  - [x] Textarea.
  - [x] Submit button.
  - [x] Disabled state while disconnected.
  - [x] Example prompt dropdown.
  - [x] Read-only demo prompt as default option.
- [x] `SessionControls`
  - [x] New session.
  - [x] Load session by ID.
  - [x] Display current session creation/load errors.
- [x] `MessageStream`
  - [x] Append message chunks.
  - [x] Preserve line breaks.
  - [x] Auto-scroll while following.
- [x] `ThoughtPanel`
  - [x] Collapsible by default.
  - [x] Stream thought chunks separately.
  - [x] Clear labeling that content is model reasoning/trace stream.
- [x] `ToolCallTimeline`
  - [x] Add rows as tools are called.
  - [x] Show name, status, arguments preview, timestamp.
  - [x] Expand raw payload in debug mode.
- [x] `PlanPanel`
  - [x] Render latest plan entries.
  - [x] Show empty state until plan event arrives.
- [x] `EventLog`
  - [x] Raw normalized events.
  - [x] Toggle raw ACP payloads only if server allows debug raw mode.
- [x] `StatusBar`
  - [x] Connection.
  - [x] Prompt status.
  - [x] Error summary.
- [x] `SafetyBanner`
  - [x] Shows local-only mode.
  - [x] Shows whether raw debug payloads are enabled.
  - [x] Shows that `--yolo` is not enabled by default.

Visual direction:

- Utilitarian developer tool.
- Dense but readable.
- Avoid landing-page hero treatment; first screen is the actual app.
- Keep panels stable so streaming text does not shift controls.

Acceptance checks:

- [x] Start app and submit "Say hello in one short sentence."
- [x] Message stream updates incrementally.
- [x] No UI crash when only message chunks are present.
- [x] Tool and plan panels have good empty states.
- [x] Error state appears for missing `grok` binary.
- [x] Load-session control handles invalid session ID without crashing.
- [x] Unsupported permission/request state is visible and actionable.

## Phase 5 - Safe Demo Mode

Build a reproducible demo that does not mutate files.

Default demo prompt:

```text
Explore this repository, explain the architecture, and propose a refactor plan.
Do not edit files.
```

Tasks:

- [x] Add read-only prompt examples under `examples/prompts/`.
- [x] In README, recommend first run against a disposable or read-only repo.
- [x] Add optional startup flag for safer prompts:
  - [x] `AGENTSCOPE_DEFAULT_PROMPT_MODE=readonly`
- [x] Add UI badge:
  - [x] "Read-only prompt recommended"
- [x] Add docs explaining that true enforcement needs Grok permission rules,
  tool filtering, sandboxing, or permission UI.
- [x] Add a "No edits expected" demo verification step:
  - [x] Run `git status --short` before prompt.
  - [x] Run `git status --short` after prompt.
  - [x] Confirm no changed files from the demo run.

Relevant source:

- Tool filtering and permission rules: [Headless Tool Filtering](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:47),
  lines 47-111.
- Sandbox profiles: [Sandbox Profiles](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:24),
  lines 24-49.
- Sandbox enforcement: [How Sandbox Works](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:90),
  lines 90-120.

Acceptance checks:

- [x] Demo prompt completes on this repo without file edits.
- [x] README clearly distinguishes "read-only prompt" from enforced sandboxing.

## Phase 6 - Documentation

Required docs:

- [x] `README.md`
  - [x] What AgentScope is.
  - [x] Who should fork it.
  - [x] Quick start.
  - [x] Architecture diagram.
  - [x] Safety model.
  - [x] Demo prompt.
  - [x] Extension guide links.
  - [x] Official xAI links.
- [x] `docs/release.md`
  - [x] Versioning policy.
  - [x] Release checklist.
  - [x] Tagging process.
  - [x] Changelog update requirement.
- [x] `docs/scope.md`
  - [x] AgentScope core dashboard.
  - [x] Permission control surface and MCP explorer.
  - [x] Sessions, workspaces, worktrees, memory, hooks/plugins, and DAD panel.
  - [x] Stable extension API and example forks.
- [x] `docs/architecture.md`
  - [x] Browser -> Node bridge -> `grok agent stdio`.
  - [x] ACP lifecycle.
  - [x] Event normalization.
  - [x] Session lifecycle.
  - [x] Failure modes.
- [x] `docs/acp-event-map.md`
  - [x] Raw ACP update examples.
  - [x] Normalized event examples.
  - [x] UI component mapping.
- [x] `docs/extending.md`
  - [x] Add a panel.
  - [x] Add a custom prompt workflow.
  - [x] Connect MCP tools.
  - [x] Add a skill/plugin workflow.
  - [x] Swap WebSocket transport if desired.
- [x] `docs/safety.md`
  - [x] Local-only server.
  - [x] No `--yolo` by default.
  - [x] Permission limitations.
  - [x] Sandbox recommendations.
  - [x] Secrets handling.
- [x] `docs/forking.md`
  - [x] How to rename the app.
  - [x] How to add prompt templates.
  - [x] How to add panels.
  - [x] How to replace the backend bridge.
  - [x] How to keep upstream changes mergeable.

Documentation must cite:

- ACP: [Agent Mode](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:1),
  lines 1-15 and 67-108.
- Sessions: [Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:1),
  lines 1-18 and 183-202.
- Headless comparison: [Headless Mode](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:1),
  lines 1-8 and 115-160.
- Safety: [Sandbox Mode](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:1),
  lines 1-5 and 90-120.
- Extensibility: [Plugins](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:1),
  lines 1-17; [Skills](/home/tetsuo/.grok/docs/user-guide/08-skills.md:1),
  lines 1-12; [MCP](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:1),
  lines 1-13.

## Phase 7 - Tests

Backend tests:

- [x] JSON-RPC request writes expected line.
- [x] Pending request resolves on matching response id.
- [x] Pending request rejects on timeout.
- [x] Pending request rejects on JSON-RPC error.
- [x] `session/update` notifications route to update callbacks.
- [x] Malformed JSON line is handled without crashing process.
- [x] Grok process exit marks bridge disconnected.
- [x] Session loads when `AGENTSCOPE_SESSION_ID` is set.
- [x] Raw payloads are suppressed when `AGENTSCOPE_DEBUG_RAW=0`.
- [x] Unsupported JSON-RPC request emits fail-closed event.

Event normalization tests:

- [x] `agent_message_chunk`.
- [x] `agent_thought_chunk`.
- [x] `tool_call`.
- [x] `plan`.
- [x] unknown event.
- [x] unsupported request.
- [x] tool risk classification.

Frontend tests:

- [x] Message stream appends chunks.
- [x] Thought panel appends thoughts.
- [x] Tool timeline renders tool calls.
- [x] Plan panel renders latest plan.
- [x] Prompt composer sends WebSocket event.
- [x] Error banner renders.
- [x] Safety banner renders default local/no-yolo state.
- [x] Session load form handles invalid input.

Expanded feature tests:

- [x] Permission panel renders pending, blocked, approved, denied, expired, and
  unsupported states.
- [x] Permission approve/deny controls are unavailable for unknown request
  methods.
- [x] MCP explorer renders empty, connected, disconnected, auth error, and
  redacted-secret states.
- [x] Sessions panel handles create, load, invalid ID, and copied ID states.
- [x] Workspace validation rejects missing paths.
- [x] Worktree creation requires explicit user action.
- [x] Memory browser renders unavailable, empty, search result, redacted preview,
  and error states.
- [x] Hook/plugin inspector renders trusted, untrusted, missing, and malformed
  plugin metadata.
- [x] DAD panel renders unavailable and mocked supervision states.
- [x] Extension registration tests prove custom panels, event handlers, and
  prompt templates can be added without editing ACP bridge code.

Manual verification:

- [x] `npm run typecheck`.
- [x] `npm run test`.
- [x] `npm run build`.
- [x] Run app locally.
- [x] Submit safe demo prompt.
- [x] Confirm no file edits occurred in `git status`.
- [x] Load an existing session ID.
- [x] Kill the backend and confirm UI disconnect state.
- [x] Start without `grok` on PATH and confirm friendly setup error.

CI verification:

- [x] GitHub Actions runs on pull request.
- [x] GitHub Actions runs on push to `main`.
- [x] CI fails on type errors.
- [x] CI fails on unit test failure.
- [x] CI fails on production build failure.

## Phase 8 - Extension Hooks For Forks

Provide clean extension points:

- [x] `registerPanel(id, component)`.
- [x] `registerEventHandler(type, handler)`.
- [x] `registerPromptTemplate(template)`.
- [x] `server/config.ts` for Grok binary/args/workspace.
- [x] `src/lib/events.ts` as the single normalized event contract.
- [x] Docs for adding:
  - [x] Code review workflow.
  - [x] Security audit workflow.
  - [x] Migration assistant workflow.
  - [x] Release checklist workflow.

Acceptance checks:

- [x] A fork can add a custom panel without editing ACP process code.
- [x] A fork can add a prompt template without editing core React components.
- [x] A fork can subscribe to normalized events with a typed handler.
- [x] Docs include at least four concrete fork examples.

## Phase 9 - Permission Control Surface

Build a deliberate, fail-closed UI for ACP permission/request messages.

Requirements:

- [x] Model permission/request state:
  - [x] `pending`
  - [x] `blocked`
  - [x] `approved`
  - [x] `denied`
  - [x] `expired`
  - [x] `unsupported`
- [x] Capture ACP JSON-RPC requests from Grok that require host action.
- [x] Classify known permission/request methods based on the current Grok ACP
  behavior.
- [x] Treat unknown request methods as `unsupported` and fail closed.
- [x] Add `PermissionPanel`.
  - [x] Show request method.
  - [x] Show human-readable summary.
  - [x] Show workspace.
  - [x] Show risk label.
  - [x] Show raw payload only when debug raw mode is enabled.
  - [x] Provide explicit approve/deny controls only for request types that are
    implemented and tested.
- [x] Never auto-approve permission requests.
- [x] Add audit events for approved, denied, blocked, and unsupported requests.
- [x] Add docs explaining what AgentScope can and cannot enforce.
- [x] Add tests for known, unknown, approved, denied, and blocked flows.

Acceptance checks:

- [x] Unsupported request appears in UI and is denied/blocked by default.
- [x] Known request cannot be approved without explicit user action.
- [x] Permission action creates an audit event.
- [x] Raw permission payload is hidden unless `AGENTSCOPE_DEBUG_RAW=1`.

## Phase 10 - MCP Explorer

Expose MCP configuration and tool visibility in a way that is useful for Grok
Build users without becoming a secret leak or remote control panel.

Requirements:

- [x] Keep `mcpServers: []` as the safe default.
- [x] Document how to pass MCP servers through ACP session config.
- [x] Add config parsing for project/local MCP server definitions where
  supported by Grok.
- [x] Add `McpExplorer`.
  - [x] Show configured servers.
  - [x] Show connection status.
  - [x] Show discovered tools.
  - [x] Show tool descriptions.
  - [x] Show risk labels.
  - [x] Show whether a server is enabled/disabled.
- [x] Do not show secrets or raw OAuth tokens.
- [x] Add allowlist-oriented UI and docs.
- [x] Add clear error states for missing MCP server binaries, auth failures, and
  disabled servers.
- [x] Add tests with mocked MCP server/tool metadata.

Acceptance checks:

- [x] UI shows no MCP servers by default.
- [x] UI can display a mocked local stdio MCP server and tool list.
- [x] Secrets are redacted from rendered MCP config.
- [x] Docs explain MCP trust boundaries.

## Phase 11 - Sessions, Workspaces, And Worktrees

Make AgentScope useful across real repo sessions while keeping local safety
obvious.

Requirements:

- [x] Expand `SessionControls` into a full `SessionsPanel`.
  - [x] Create a new session.
  - [x] Load an existing session by ID.
  - [x] Copy current session ID.
  - [x] Show current workspace.
  - [x] Show session creation/load errors.
- [x] Track recent sessions locally in `.agentscope/` if explicit local state is
  enabled.
- [x] Add workspace display and validation.
  - [x] Default to server process cwd.
  - [x] Support `AGENTSCOPE_WORKSPACE`.
  - [x] Reject non-existent workspace paths.
  - [x] Warn when workspace is outside the repository used to start the server.
- [x] Add worktree session creation when explicitly requested by the user.
  - [x] Do not create worktrees automatically.
  - [x] Show source branch/ref, worktree path, and session ID.
  - [x] Keep this product feature separate from this repository's development
    rule that coding agents should commit directly to local `main`.
- [x] Add worktree apply/cleanup guidance where Grok exposes the needed session
  behavior.
- [x] Add tests for session create/load errors, workspace config, and worktree
  request validation.

Acceptance checks:

- [x] New session works.
- [x] Existing session ID loads.
- [x] Invalid session ID shows an error without crashing.
- [x] Workspace is visible in every agent-running state.
- [x] Worktree flow requires explicit user action.

## Phase 12 - Memory Browser

Add a safe browser for Grok memory/search surfaces so users can understand what
context may influence agent behavior.

Requirements:

- [x] Add `MemoryBrowser`.
  - [x] Show memory availability.
  - [x] Search memory where Grok exposes search.
  - [x] Show memory item title/path/source when available.
  - [x] Show redacted preview.
  - [x] Open full content only after explicit user action.
- [x] Keep private memory out of default logs and screenshots.
- [x] Add empty, loading, unavailable, and error states.
- [x] Add docs explaining memory storage and privacy expectations.
- [x] Add fixture tests for search results, empty state, redaction, and errors.

Acceptance checks:

- [x] Memory browser is hidden or disabled when memory APIs are unavailable.
- [x] Search results render from fixtures.
- [x] Obvious secrets are redacted in previews.
- [x] Docs warn users not to share private memory screenshots/logs.

## Phase 13 - Hook And Plugin Inspector

Show extension context without turning the browser into an untrusted execution
surface.

Requirements:

- [x] Add `HookPluginInspector`.
  - [x] Show discovered plugins.
  - [x] Show trust state where available.
  - [x] Show configured hooks.
  - [x] Show hook event names.
  - [x] Show skills/agents contributed by plugins where available.
  - [x] Show recent hook/plugin events when emitted.
- [x] Do not execute, trust, install, or mutate plugins from the browser in the
  first implementation.
- [x] Add warnings for untrusted or unknown plugin state.
- [x] Add docs explaining plugin trust and hook execution boundaries.
- [x] Add fixture tests for trusted, untrusted, missing, and malformed plugin
  metadata.

Acceptance checks:

- [x] Inspector renders mocked plugin and hook data.
- [x] Untrusted plugin state is visible.
- [x] Browser UI cannot execute or trust a plugin.
- [x] Docs explain why plugin trust is separate from AgentScope UI visibility.

## Phase 14 - DAD Panel And Advanced Example

Use the local DAD plugin as a high-signal example of how AgentScope can become a
custom Grok Build operations console.

Requirements:

- [x] Add `DadPanel` behind an optional example flag/config.
- [x] Show DAD runtime state where available.
- [x] Show supervision loops.
- [x] Show watchdog state.
- [x] Show traces.
- [x] Show evidence gates.
- [x] Show failure modes and remediation guidance.
- [x] Keep the panel optional so AgentScope remains useful without DAD
  installed.
- [x] Add mocked DAD fixtures so tests do not require a local DAD installation.
- [x] Add docs explaining DAD as an advanced example, not a required dependency.

Acceptance checks:

- [x] AgentScope runs cleanly without DAD installed.
- [x] DAD panel renders mocked supervision state.
- [x] DAD unavailable state is clear and non-fatal.
- [x] Docs show how this pattern can be copied for other Grok Build plugins.

## Phase 15 - Polish, Examples, And Shareable Demo

Make AgentScope feel like something people can actually use, fork, screenshot,
and talk about.

Requirements:

- [x] Add polished default prompt templates:
  - [x] repo architecture tour.
  - [x] code review console.
  - [x] migration plan.
  - [x] release checklist.
  - [x] security audit read-only pass.
- [x] Add example screenshots or screenshot checklist.
- [x] Add a demo script that shows:
  - [x] start app.
  - [x] connect to Grok.
  - [x] create/load session.
  - [x] submit read-only repo prompt.
  - [x] watch message stream.
  - [x] watch thought stream.
  - [x] watch tool timeline.
  - [x] watch plan panel.
  - [x] inspect event log.
  - [x] verify clean `git status`.
- [x] Add quick customization examples:
  - [x] change prompt templates.
  - [x] add a panel.
  - [x] add event handler.
  - [x] add MCP server docs.
  - [x] theme the dashboard.
- [x] Add launch checklist:
  - [x] fresh clone install.
  - [x] validation commands.
  - [x] local demo run.
  - [x] docs review.
  - [x] security review.
  - [x] tag release.

Acceptance checks:

- [x] Fresh clone can run the demo from README.
- [x] Demo produces visible streamed agent activity.
- [x] Screenshots show the actual app, not a landing page.
- [x] Docs make the project easy to fork.

Sources:

- MCP tool discovery: [MCP Live Toggle and Tool Discovery](/home/tetsuo/.grok/docs/user-guide/07-mcp-servers.md:125),
  lines 125-147.
- Session loading: [Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:67),
  lines 67-93 and [Agent stdio Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:183),
  lines 183-202.
- Worktrees: [Worktree Sessions](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:232),
  lines 232-242.
- Memory: [Memory Search](/home/tetsuo/.grok/docs/user-guide/12-memory.md:266),
  lines 266-318.
- Hooks and plugins: [Hooks](/home/tetsuo/.grok/docs/user-guide/10-hooks.md:1),
  lines 1-24 and [Plugins](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:1),
  lines 1-17.
- DAD example: [DAD runtime](/home/tetsuo/.grok/installed-plugins/dad-c158600c/README.md:113),
  lines 113-160.

## Security Plan

Safety defaults:

- [x] Bind server to `127.0.0.1`.
- [x] Do not enable `--yolo` by default.
- [x] Show active workspace prominently.
- [x] Do not provide raw shell/file endpoints.
- [x] Treat the dashboard as a local developer tool, not a hosted service.
- [x] Document that Grok itself may have filesystem and terminal capabilities.
- [x] Recommend disposable repos or sandbox mode for untrusted code.
- [x] Redact obvious secrets from debug logs if raw payload capture is enabled.
- [x] Keep raw logs disabled by default.
- [x] Refuse non-localhost browser origins by default.
- [x] Print a startup warning if `AGENTSCOPE_GROK_ARGS` contains `--yolo`.
- [x] Keep `.agentscope/` runtime data out of git.

Safety control surfaces:

- [x] Permission approval UI for ACP permission requests.
- [x] Read-only mode integration where possible.
- [x] Launch profile presets:
  - [x] `normal`
  - [x] `sandbox-workspace`
  - [x] `sandbox-read-only`
  - [x] `sandbox-strict`
- [x] MCP allowlist.
- [x] Tool-call risk labels.

Open-source maintenance requirements:

- [x] Security reports go through `SECURITY.md`, not public issues when secrets
  or exploitable behavior are involved.
- [x] Issues must ask users to redact paths, tokens, session logs, and raw ACP
  payloads.
- [x] PR template must ask whether a change expands local process, filesystem,
  network, MCP, or permission surface.
- [x] CI must run for all external pull requests.

Sources:

- ACP permission handling is part of ACP capabilities. See
  [ACP capabilities](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:7),
  lines 7-15.
- Sandbox is OS-level and irreversible once applied. See
  [Sandbox How It Works](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:90),
  lines 90-99.
- Sensitive paths are write-protected by sandbox profiles. See
  [Sensitive Path Protection](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:41),
  lines 41-49.
- Plugin trust protects against untrusted executable components. See
  [Plugin Trust Model](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:149),
  lines 149-159.

## Blog/Post Plan

Working title:

> I built AgentScope: a starter kit for ACP-powered Grok Build agent apps

Post outline:

- [x] Problem: `grok agent stdio` is powerful, but raw JSON-RPC is not a product.
- [x] What ACP gives you:
  - [x] sessions
  - [x] streamed messages
  - [x] tool visibility
  - [x] thought streams
  - [x] plans
  - [x] permission handling
- [x] Architecture:
  - [x] browser UI
  - [x] Node bridge
  - [x] Grok ACP stdio
- [x] Live demo:
  - [x] prompt against repo
  - [x] watch answer stream
  - [x] watch thoughts stream
  - [x] watch tool-call timeline
  - [x] watch plan panel populate
- [x] Why fork it:
  - [x] internal review console
  - [x] audit dashboard
  - [x] migration assistant
  - [x] agent observability tool
  - [x] evaluation harness
- [x] Safety defaults.
- [x] Link repo.

Public-facing sources:

- xAI launch: https://x.ai/news/grok-build-cli
- xAI docs overview: https://docs.x.ai/build/overview
- xAI headless/ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli

## Definition Of Done For AgentScope

Core app:

- [x] A developer can clone the repo, install dependencies, and run the app.
- [x] The repo is free/open-source with MIT license.
- [x] The repo has README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG,
  issue templates, PR template, and CI.
- [x] The backend starts `grok agent stdio`.
- [x] The backend initializes ACP and creates a session.
- [x] The backend can load an existing ACP session by ID.
- [x] The browser can submit prompts.
- [x] The UI renders streamed answer chunks.
- [x] The UI renders thought chunks separately when emitted.
- [x] The UI renders tool calls in a timeline.
- [x] The UI renders plan events when emitted.
- [x] The UI shows session metadata and connection status.
- [x] The app handles missing auth or missing Grok binary gracefully.
- [x] Unsupported permission/request messages fail closed and appear in UI.
- [x] README explains what to fork and where to customize.
- [x] Safety docs are clear and conservative.
- [x] Typecheck, tests, and build pass.
- [x] CI passes on GitHub Actions.
- [x] Safe demo prompt runs without file edits.
- [x] `docs/release.md` checklist is complete for the first public tag.

Complete AgentScope scope:

- [x] Extension API supports custom panels, event handlers, and prompt
  templates.
- [x] Permission control surface supports known ACP request flows with explicit
  approve/deny controls and fail-closed unknown handling.
- [x] MCP explorer shows configured servers, discovered tools, statuses, risk
  labels, allowlist guidance, and redacted config.
- [x] Sessions panel supports new sessions, existing session IDs, recent local
  sessions where enabled, workspace visibility, and explicit worktree-backed
  sessions.
- [x] Memory browser can inspect/search available memory surfaces with privacy
  warnings and redacted previews.
- [x] Hook/plugin inspector shows plugins, hooks, skills/agents, trust state,
  and recent extension events without executing untrusted components.
- [x] DAD panel/example works as an optional advanced example and does not break
  installs without DAD.
- [x] Shareable demo flow shows messages, thoughts, tools, plans, sessions,
  safety state, event logs, and a clean post-demo `git status`.
- [x] Docs cover architecture, safety, event map, extension points, MCP,
  permissions, sessions/worktrees, memory, hooks/plugins, DAD example, forking,
  and release process.
- [x] Playwright smoke tests cover the core demo UI.
- [x] Feature fixture tests cover permission, MCP, memory, hooks/plugins, DAD,
  and extension registration states.

## Suggested Implementation Order

1. Repo/package setup.
2. Minimal `AcpClient` that can run one prompt and print streamed chunks.
3. WebSocket bridge.
4. React shell with prompt and message stream.
5. Event normalization.
6. Thought/tool/plan panels.
7. Safety and error states.
8. Session loading.
9. Open-source project files and CI.
10. Extension API.
11. Permission control surface.
12. MCP explorer.
13. Sessions, workspace, and explicit worktree flows.
14. Memory browser.
15. Hook/plugin inspector.
16. DAD panel/example.
17. Polished examples and shareable demo assets.
18. Docs.
19. Tests.
20. Demo recording/post.

## Resolved Decisions

- [x] Default workspace is the server working directory, with
  `AGENTSCOPE_WORKSPACE` override.
- [x] AgentScope supports loading an existing session by ID through env and UI.
- [x] Raw ACP payloads are disabled by default and gated by
  `AGENTSCOPE_DEBUG_RAW=1`.
- [x] Permission handling starts fail-closed, then grows into a deliberate
  permission control surface.
- [x] AgentScope is Grok Build-specific in product messaging, with an isolated
  ACP layer that forks can adapt.
- [x] MCP explorer, worktrees, memory browser, hook/plugin inspector, and DAD
  panel are AgentScope scope after the core dashboard is stable.
- [x] The project is free and open source under MIT.
- [x] npm is the default package manager.
- [x] Express + `ws` is the backend stack.
- [x] Vite + React + TypeScript + plain CSS is the frontend stack.
