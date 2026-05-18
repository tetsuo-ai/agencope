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

- [ ] Add `README.md` with product positioning:
  - [ ] "AgentScope is a starter kit for building ACP-powered Grok Build agent apps."
  - [ ] "Free and open source under the MIT license."
  - [ ] Include public xAI links from the Source Basis section.
  - [ ] Include local development instructions.
  - [ ] Include safety warning that this starts a local Grok process.
  - [ ] Include "What You Can Build" use-case list.
  - [ ] Include "Fork Points" for backend, event model, and React panels.
- [ ] Add `LICENSE`:
  - [ ] MIT license.
- [ ] Add `CONTRIBUTING.md`:
  - [ ] Local setup.
  - [ ] Branch naming.
  - [ ] Test commands.
  - [ ] PR expectations.
  - [ ] No secrets or private session logs in issues/PRs.
- [ ] Add `CODE_OF_CONDUCT.md`:
  - [ ] Use Contributor Covenant-style expectations, written succinctly.
- [ ] Add `SECURITY.md`:
  - [ ] Explain local-process risk model.
  - [ ] Explain private vulnerability report path.
  - [ ] Explain not to paste secrets/session logs into public issues.
- [ ] Add `CHANGELOG.md`:
  - [ ] Keep a `## Unreleased` section.
  - [ ] Use semantic version sections after release.
- [ ] Add `AGENTS.md`:
  - [ ] Project rules for future coding agents.
  - [ ] Test commands.
  - [ ] Safety constraints around ACP/local process changes.
- [ ] Add `.nvmrc`:
  - [ ] `20`
- [ ] Add `package.json` `engines`:
  - [ ] `node >=20`
- [ ] Add `.github/workflows/ci.yml`:
  - [ ] Run install.
  - [ ] Run typecheck.
  - [ ] Run tests.
  - [ ] Run build.
- [ ] Add GitHub issue templates:
  - [ ] Bug report.
  - [ ] Feature request.
- [ ] Add PR template:
  - [ ] Summary.
  - [ ] Screenshots/video if UI changed.
  - [ ] Test checklist.
  - [ ] Safety notes if agent permissions/tools changed.
- [ ] Add `.gitignore`:
  - [ ] `node_modules/`
  - [ ] `dist/`
  - [ ] `.env`
  - [ ] `.agentscope/`
  - [ ] log files
- [ ] Add `.env.example`:
  - [ ] `AGENTSCOPE_WORKSPACE=/path/to/repo`
  - [ ] `AGENTSCOPE_GROK_BIN=grok`
  - [ ] `AGENTSCOPE_GROK_ARGS=agent stdio`
  - [ ] `AGENTSCOPE_PORT=5179`
  - [ ] `AGENTSCOPE_READ_ONLY_PROMPT=1`
  - [ ] `AGENTSCOPE_SESSION_ID=`
  - [ ] `AGENTSCOPE_DEBUG_RAW=0`
- [ ] Add package scripts:
  - [ ] `dev`
  - [ ] `dev:server`
  - [ ] `dev:web`
  - [ ] `build`
  - [ ] `typecheck`
  - [ ] `lint`
  - [ ] `test`
- [ ] Implement selected stack:
  - [ ] TypeScript
  - [ ] Vite
  - [ ] React
  - [ ] Express
  - [ ] `ws`
  - [ ] `tsx` for development server
  - [ ] Vitest
  - [ ] Playwright smoke test dependency after UI is wired

## Phase 1 - ACP Bridge

Build a robust wrapper around `grok agent stdio`.

Requirements:

- [ ] Implement `JsonRpcStream`.
  - [ ] Spawn configured binary and args, default `grok agent stdio`.
  - [ ] Parse stdout as newline-delimited JSON.
  - [ ] Forward stderr to server logs.
  - [ ] Track pending requests by `id`.
  - [ ] Reject pending requests on timeout.
  - [ ] Reject pending requests if ACP returns `error`.
  - [ ] Cleanly kill child process on server shutdown.
- [ ] Implement `AcpClient`.
  - [ ] `initialize()`.
  - [ ] `authenticate()` if required by current Grok version.
  - [ ] `newSession(cwd, mcpServers)`.
  - [ ] `loadSession(sessionId, cwd, mcpServers)`.
  - [ ] `createOrLoadSession({ cwd, sessionId, mcpServers })`.
  - [ ] `prompt(sessionId, text)`.
  - [ ] `onUpdate(callback)`.
  - [ ] `dispose()`.
- [ ] Use protocol lifecycle from docs:
  - [ ] initialize.
  - [ ] create session.
  - [ ] send prompt.
  - [ ] receive updates.
  - [ ] detect permission/request messages and fail closed before the
    permission control surface is implemented.
  Source: [ACP lifecycle](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:67),
  lines 67-75.
- [ ] Include auth handling notes:
  - [ ] Assume `grok` is already authenticated locally for the core app.
  - [ ] Detect auth failure and show actionable message.
  - [ ] Support API key path via `GROK_CODE_XAI_API_KEY` once the local-auth
    path is stable.
- [ ] Include session methods because ACP sessions persist and can be loaded.
  Source: [Agent stdio Session Management](/home/tetsuo/.grok/docs/user-guide/16-sessions.md:183),
  lines 183-202.
- [ ] Implement fail-closed handling for unknown JSON-RPC requests from Grok:
  - [ ] Log the method name.
  - [ ] Emit `PermissionRequestedEvent` or `UnsupportedRequestEvent`.
  - [ ] Do not auto-approve anything.
  - [ ] Show UI guidance to rerun with a safer prompt or use the permission
    control surface once it exists.

Acceptance checks:

- [ ] Server starts Grok subprocess.
- [ ] Server initializes ACP connection.
- [ ] Server creates a session for configured workspace.
- [ ] Server loads a session when `AGENTSCOPE_SESSION_ID` is provided.
- [ ] Server can send prompt and receive at least one raw `session/update`.
- [ ] Server logs Grok process exit and exposes disconnected status to UI.
- [ ] Unknown JSON-RPC request fails closed and appears in UI.

## Phase 2 - WebSocket Bridge

Expose a small local API for the React app.

Endpoints:

- [ ] `GET /health`
  - [ ] Returns server status.
  - [ ] Includes whether Grok process is connected.
- [ ] `GET /api/session`
  - [ ] Returns current session metadata.
- [ ] `POST /api/session/load`
  - [ ] Accepts a session ID.
  - [ ] Loads the session through ACP.
  - [ ] Broadcasts new `SessionReadyEvent`.
- [ ] WebSocket `/ws`
  - [ ] Browser sends `{ type: "prompt", text: string }`.
  - [ ] Browser sends `{ type: "resetSession" }`.
  - [ ] Browser sends `{ type: "loadSession", sessionId: string }`.
  - [ ] Browser receives normalized events.
  - [ ] Browser receives raw events only when `AGENTSCOPE_DEBUG_RAW=1`.

Rules:

- [ ] Only bind to `127.0.0.1` by default.
- [ ] Refuse non-localhost origins by default.
- [ ] Do not expose arbitrary shell command endpoints.
- [ ] Do not expose arbitrary file read/write endpoints from AgentScope's own
  bridge API.

Why local-only:

- AgentScope controls a local Grok process with filesystem and terminal
  capabilities. It must not become an unauthenticated remote control surface.
  This follows the same caution implied by Grok plugin trust and sandbox docs.
  Sources: [Plugin Trust Model](/home/tetsuo/.grok/docs/user-guide/09-plugins.md:149),
  lines 149-159 and [Sandbox Mode](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:1),
  lines 1-5.

Acceptance checks:

- [ ] Browser connects to WebSocket.
- [ ] Browser can send prompt.
- [ ] Browser receives `SessionReadyEvent`.
- [ ] Browser receives streamed message chunks.
- [ ] Browser shows connection lost if server or Grok subprocess exits.
- [ ] Browser can load a known session ID.
- [ ] Raw ACP payloads are not sent when debug mode is disabled.

## Phase 3 - Event Normalization

Implement `normalizeUpdate(raw)` as the central compatibility layer.

Tasks:

- [ ] Normalize `agent_message_chunk`.
  - [ ] Extract text from `update.content.text`.
  - [ ] Preserve raw payload in debug field.
- [ ] Normalize `agent_thought_chunk`.
  - [ ] Extract text from `update.content.text`.
  - [ ] Store separately from answer text.
- [ ] Normalize `tool_call`.
  - [ ] Extract tool name.
  - [ ] Extract arguments if present.
  - [ ] Extract status if present.
  - [ ] Add timestamp.
- [ ] Normalize `plan`.
  - [ ] Extract entries.
  - [ ] Store full latest plan.
- [ ] Preserve unknown `session/update` types as `RawAcpEvent`.
- [ ] Normalize unsupported JSON-RPC requests from Grok as
  `UnsupportedRequestEvent`.
- [ ] Add a `risk` field to tool events with initial values:
  - [ ] `unknown`
  - [ ] `read`
  - [ ] `write`
  - [ ] `execute`
  - [ ] `network`
- [ ] Add tests with fixture payloads.

Source: [Rich Streaming](/home/tetsuo/.grok/docs/user-guide/14-agent-mode.md:97),
lines 97-108.

Acceptance checks:

- [ ] Fixture for each documented stream type.
- [ ] Unknown update does not crash.
- [ ] UI can render event stream from normalized fixtures without live Grok.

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

- [ ] `AppShell`
  - [ ] Stable two-column layout.
  - [ ] Responsive single-column layout for narrow screens.
- [ ] `SessionHeader`
  - [ ] Workspace path.
  - [ ] Session ID.
  - [ ] Grok connection state.
  - [ ] Prompt running state.
  - [ ] Button to copy session ID.
- [ ] `PromptComposer`
  - [ ] Textarea.
  - [ ] Submit button.
  - [ ] Disabled state while disconnected.
  - [ ] Example prompt dropdown.
  - [ ] Read-only demo prompt as default option.
- [ ] `SessionControls`
  - [ ] New session.
  - [ ] Load session by ID.
  - [ ] Display current session creation/load errors.
- [ ] `MessageStream`
  - [ ] Append message chunks.
  - [ ] Preserve line breaks.
  - [ ] Auto-scroll while following.
- [ ] `ThoughtPanel`
  - [ ] Collapsible by default.
  - [ ] Stream thought chunks separately.
  - [ ] Clear labeling that content is model reasoning/trace stream.
- [ ] `ToolCallTimeline`
  - [ ] Add rows as tools are called.
  - [ ] Show name, status, arguments preview, timestamp.
  - [ ] Expand raw payload in debug mode.
- [ ] `PlanPanel`
  - [ ] Render latest plan entries.
  - [ ] Show empty state until plan event arrives.
- [ ] `EventLog`
  - [ ] Raw normalized events.
  - [ ] Toggle raw ACP payloads only if server allows debug raw mode.
- [ ] `StatusBar`
  - [ ] Connection.
  - [ ] Prompt status.
  - [ ] Error summary.
- [ ] `SafetyBanner`
  - [ ] Shows local-only mode.
  - [ ] Shows whether raw debug payloads are enabled.
  - [ ] Shows that `--yolo` is not enabled by default.

Visual direction:

- Utilitarian developer tool.
- Dense but readable.
- Avoid landing-page hero treatment; first screen is the actual app.
- Keep panels stable so streaming text does not shift controls.

Acceptance checks:

- [ ] Start app and submit "Say hello in one short sentence."
- [ ] Message stream updates incrementally.
- [ ] No UI crash when only message chunks are present.
- [ ] Tool and plan panels have good empty states.
- [ ] Error state appears for missing `grok` binary.
- [ ] Load-session control handles invalid session ID without crashing.
- [ ] Unsupported permission/request state is visible and actionable.

## Phase 5 - Safe Demo Mode

Build a reproducible demo that does not mutate files.

Default demo prompt:

```text
Explore this repository, explain the architecture, and propose a refactor plan.
Do not edit files.
```

Tasks:

- [ ] Add read-only prompt examples under `examples/prompts/`.
- [ ] In README, recommend first run against a disposable or read-only repo.
- [ ] Add optional startup flag for safer prompts:
  - [ ] `AGENTSCOPE_DEFAULT_PROMPT_MODE=readonly`
- [ ] Add UI badge:
  - [ ] "Read-only prompt recommended"
- [ ] Add docs explaining that true enforcement needs Grok permission rules,
  tool filtering, sandboxing, or permission UI.
- [ ] Add a "No edits expected" demo verification step:
  - [ ] Run `git status --short` before prompt.
  - [ ] Run `git status --short` after prompt.
  - [ ] Confirm no changed files from the demo run.

Relevant source:

- Tool filtering and permission rules: [Headless Tool Filtering](/home/tetsuo/.grok/docs/user-guide/13-headless-mode.md:47),
  lines 47-111.
- Sandbox profiles: [Sandbox Profiles](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:24),
  lines 24-49.
- Sandbox enforcement: [How Sandbox Works](/home/tetsuo/.grok/docs/user-guide/17-sandbox.md:90),
  lines 90-120.

Acceptance checks:

- [ ] Demo prompt completes on this repo without file edits.
- [ ] README clearly distinguishes "read-only prompt" from enforced sandboxing.

## Phase 6 - Documentation

Required docs:

- [ ] `README.md`
  - [ ] What AgentScope is.
  - [ ] Who should fork it.
  - [ ] Quick start.
  - [ ] Architecture diagram.
  - [ ] Safety model.
  - [ ] Demo prompt.
  - [ ] Extension guide links.
  - [ ] Official xAI links.
- [ ] `docs/release.md`
  - [ ] Versioning policy.
  - [ ] Release checklist.
  - [ ] Tagging process.
  - [ ] Changelog update requirement.
- [ ] `docs/scope.md`
  - [ ] AgentScope core dashboard.
  - [ ] Permission control surface and MCP explorer.
  - [ ] Sessions, workspaces, worktrees, memory, hooks/plugins, and DAD panel.
  - [ ] Stable extension API and example forks.
- [ ] `docs/architecture.md`
  - [ ] Browser -> Node bridge -> `grok agent stdio`.
  - [ ] ACP lifecycle.
  - [ ] Event normalization.
  - [ ] Session lifecycle.
  - [ ] Failure modes.
- [ ] `docs/acp-event-map.md`
  - [ ] Raw ACP update examples.
  - [ ] Normalized event examples.
  - [ ] UI component mapping.
- [ ] `docs/extending.md`
  - [ ] Add a panel.
  - [ ] Add a custom prompt workflow.
  - [ ] Connect MCP tools.
  - [ ] Add a skill/plugin workflow.
  - [ ] Swap WebSocket transport if desired.
- [ ] `docs/safety.md`
  - [ ] Local-only server.
  - [ ] No `--yolo` by default.
  - [ ] Permission limitations.
  - [ ] Sandbox recommendations.
  - [ ] Secrets handling.
- [ ] `docs/forking.md`
  - [ ] How to rename the app.
  - [ ] How to add prompt templates.
  - [ ] How to add panels.
  - [ ] How to replace the backend bridge.
  - [ ] How to keep upstream changes mergeable.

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

- [ ] JSON-RPC request writes expected line.
- [ ] Pending request resolves on matching response id.
- [ ] Pending request rejects on timeout.
- [ ] Pending request rejects on JSON-RPC error.
- [ ] `session/update` notifications route to update callbacks.
- [ ] Malformed JSON line is handled without crashing process.
- [ ] Grok process exit marks bridge disconnected.
- [ ] Session loads when `AGENTSCOPE_SESSION_ID` is set.
- [ ] Raw payloads are suppressed when `AGENTSCOPE_DEBUG_RAW=0`.
- [ ] Unsupported JSON-RPC request emits fail-closed event.

Event normalization tests:

- [ ] `agent_message_chunk`.
- [ ] `agent_thought_chunk`.
- [ ] `tool_call`.
- [ ] `plan`.
- [ ] unknown event.
- [ ] unsupported request.
- [ ] tool risk classification.

Frontend tests:

- [ ] Message stream appends chunks.
- [ ] Thought panel appends thoughts.
- [ ] Tool timeline renders tool calls.
- [ ] Plan panel renders latest plan.
- [ ] Prompt composer sends WebSocket event.
- [ ] Error banner renders.
- [ ] Safety banner renders default local/no-yolo state.
- [ ] Session load form handles invalid input.

Expanded feature tests:

- [ ] Permission panel renders pending, blocked, approved, denied, expired, and
  unsupported states.
- [ ] Permission approve/deny controls are unavailable for unknown request
  methods.
- [ ] MCP explorer renders empty, connected, disconnected, auth error, and
  redacted-secret states.
- [ ] Sessions panel handles create, load, invalid ID, and copied ID states.
- [ ] Workspace validation rejects missing paths.
- [ ] Worktree creation requires explicit user action.
- [ ] Memory browser renders unavailable, empty, search result, redacted preview,
  and error states.
- [ ] Hook/plugin inspector renders trusted, untrusted, missing, and malformed
  plugin metadata.
- [ ] DAD panel renders unavailable and mocked supervision states.
- [ ] Extension registration tests prove custom panels, event handlers, and
  prompt templates can be added without editing ACP bridge code.

Manual verification:

- [ ] `npm run typecheck`.
- [ ] `npm run test`.
- [ ] `npm run build`.
- [ ] Run app locally.
- [ ] Submit safe demo prompt.
- [ ] Confirm no file edits occurred in `git status`.
- [ ] Load an existing session ID.
- [ ] Kill the backend and confirm UI disconnect state.
- [ ] Start without `grok` on PATH and confirm friendly setup error.

CI verification:

- [ ] GitHub Actions runs on pull request.
- [ ] GitHub Actions runs on push to `main`.
- [ ] CI fails on type errors.
- [ ] CI fails on unit test failure.
- [ ] CI fails on production build failure.

## Phase 8 - Extension Hooks For Forks

Provide clean extension points:

- [ ] `registerPanel(id, component)`.
- [ ] `registerEventHandler(type, handler)`.
- [ ] `registerPromptTemplate(template)`.
- [ ] `server/config.ts` for Grok binary/args/workspace.
- [ ] `src/lib/events.ts` as the single normalized event contract.
- [ ] Docs for adding:
  - [ ] Code review workflow.
  - [ ] Security audit workflow.
  - [ ] Migration assistant workflow.
  - [ ] Release checklist workflow.

Acceptance checks:

- [ ] A fork can add a custom panel without editing ACP process code.
- [ ] A fork can add a prompt template without editing core React components.
- [ ] A fork can subscribe to normalized events with a typed handler.
- [ ] Docs include at least four concrete fork examples.

## Phase 9 - Permission Control Surface

Build a deliberate, fail-closed UI for ACP permission/request messages.

Requirements:

- [ ] Model permission/request state:
  - [ ] `pending`
  - [ ] `blocked`
  - [ ] `approved`
  - [ ] `denied`
  - [ ] `expired`
  - [ ] `unsupported`
- [ ] Capture ACP JSON-RPC requests from Grok that require host action.
- [ ] Classify known permission/request methods based on the current Grok ACP
  behavior.
- [ ] Treat unknown request methods as `unsupported` and fail closed.
- [ ] Add `PermissionPanel`.
  - [ ] Show request method.
  - [ ] Show human-readable summary.
  - [ ] Show workspace.
  - [ ] Show risk label.
  - [ ] Show raw payload only when debug raw mode is enabled.
  - [ ] Provide explicit approve/deny controls only for request types that are
    implemented and tested.
- [ ] Never auto-approve permission requests.
- [ ] Add audit events for approved, denied, blocked, and unsupported requests.
- [ ] Add docs explaining what AgentScope can and cannot enforce.
- [ ] Add tests for known, unknown, approved, denied, and blocked flows.

Acceptance checks:

- [ ] Unsupported request appears in UI and is denied/blocked by default.
- [ ] Known request cannot be approved without explicit user action.
- [ ] Permission action creates an audit event.
- [ ] Raw permission payload is hidden unless `AGENTSCOPE_DEBUG_RAW=1`.

## Phase 10 - MCP Explorer

Expose MCP configuration and tool visibility in a way that is useful for Grok
Build users without becoming a secret leak or remote control panel.

Requirements:

- [ ] Keep `mcpServers: []` as the safe default.
- [ ] Document how to pass MCP servers through ACP session config.
- [ ] Add config parsing for project/local MCP server definitions where
  supported by Grok.
- [ ] Add `McpExplorer`.
  - [ ] Show configured servers.
  - [ ] Show connection status.
  - [ ] Show discovered tools.
  - [ ] Show tool descriptions.
  - [ ] Show risk labels.
  - [ ] Show whether a server is enabled/disabled.
- [ ] Do not show secrets or raw OAuth tokens.
- [ ] Add allowlist-oriented UI and docs.
- [ ] Add clear error states for missing MCP server binaries, auth failures, and
  disabled servers.
- [ ] Add tests with mocked MCP server/tool metadata.

Acceptance checks:

- [ ] UI shows no MCP servers by default.
- [ ] UI can display a mocked local stdio MCP server and tool list.
- [ ] Secrets are redacted from rendered MCP config.
- [ ] Docs explain MCP trust boundaries.

## Phase 11 - Sessions, Workspaces, And Worktrees

Make AgentScope useful across real repo sessions while keeping local safety
obvious.

Requirements:

- [ ] Expand `SessionControls` into a full `SessionsPanel`.
  - [ ] Create a new session.
  - [ ] Load an existing session by ID.
  - [ ] Copy current session ID.
  - [ ] Show current workspace.
  - [ ] Show session creation/load errors.
- [ ] Track recent sessions locally in `.agentscope/` if explicit local state is
  enabled.
- [ ] Add workspace display and validation.
  - [ ] Default to server process cwd.
  - [ ] Support `AGENTSCOPE_WORKSPACE`.
  - [ ] Reject non-existent workspace paths.
  - [ ] Warn when workspace is outside the repository used to start the server.
- [ ] Add worktree session creation when explicitly requested by the user.
  - [ ] Do not create worktrees automatically.
  - [ ] Show source branch/ref, worktree path, and session ID.
  - [ ] Keep this product feature separate from this repository's development
    rule that coding agents should commit directly to local `main`.
- [ ] Add worktree apply/cleanup guidance where Grok exposes the needed session
  behavior.
- [ ] Add tests for session create/load errors, workspace config, and worktree
  request validation.

Acceptance checks:

- [ ] New session works.
- [ ] Existing session ID loads.
- [ ] Invalid session ID shows an error without crashing.
- [ ] Workspace is visible in every agent-running state.
- [ ] Worktree flow requires explicit user action.

## Phase 12 - Memory Browser

Add a safe browser for Grok memory/search surfaces so users can understand what
context may influence agent behavior.

Requirements:

- [ ] Add `MemoryBrowser`.
  - [ ] Show memory availability.
  - [ ] Search memory where Grok exposes search.
  - [ ] Show memory item title/path/source when available.
  - [ ] Show redacted preview.
  - [ ] Open full content only after explicit user action.
- [ ] Keep private memory out of default logs and screenshots.
- [ ] Add empty, loading, unavailable, and error states.
- [ ] Add docs explaining memory storage and privacy expectations.
- [ ] Add fixture tests for search results, empty state, redaction, and errors.

Acceptance checks:

- [ ] Memory browser is hidden or disabled when memory APIs are unavailable.
- [ ] Search results render from fixtures.
- [ ] Obvious secrets are redacted in previews.
- [ ] Docs warn users not to share private memory screenshots/logs.

## Phase 13 - Hook And Plugin Inspector

Show extension context without turning the browser into an untrusted execution
surface.

Requirements:

- [ ] Add `HookPluginInspector`.
  - [ ] Show discovered plugins.
  - [ ] Show trust state where available.
  - [ ] Show configured hooks.
  - [ ] Show hook event names.
  - [ ] Show skills/agents contributed by plugins where available.
  - [ ] Show recent hook/plugin events when emitted.
- [ ] Do not execute, trust, install, or mutate plugins from the browser in the
  first implementation.
- [ ] Add warnings for untrusted or unknown plugin state.
- [ ] Add docs explaining plugin trust and hook execution boundaries.
- [ ] Add fixture tests for trusted, untrusted, missing, and malformed plugin
  metadata.

Acceptance checks:

- [ ] Inspector renders mocked plugin and hook data.
- [ ] Untrusted plugin state is visible.
- [ ] Browser UI cannot execute or trust a plugin.
- [ ] Docs explain why plugin trust is separate from AgentScope UI visibility.

## Phase 14 - DAD Panel And Advanced Example

Use the local DAD plugin as a high-signal example of how AgentScope can become a
custom Grok Build operations console.

Requirements:

- [ ] Add `DadPanel` behind an optional example flag/config.
- [ ] Show DAD runtime state where available.
- [ ] Show supervision loops.
- [ ] Show watchdog state.
- [ ] Show traces.
- [ ] Show evidence gates.
- [ ] Show failure modes and remediation guidance.
- [ ] Keep the panel optional so AgentScope remains useful without DAD
  installed.
- [ ] Add mocked DAD fixtures so tests do not require a local DAD installation.
- [ ] Add docs explaining DAD as an advanced example, not a required dependency.

Acceptance checks:

- [ ] AgentScope runs cleanly without DAD installed.
- [ ] DAD panel renders mocked supervision state.
- [ ] DAD unavailable state is clear and non-fatal.
- [ ] Docs show how this pattern can be copied for other Grok Build plugins.

## Phase 15 - Polish, Examples, And Shareable Demo

Make AgentScope feel like something people can actually use, fork, screenshot,
and talk about.

Requirements:

- [ ] Add polished default prompt templates:
  - [ ] repo architecture tour.
  - [ ] code review console.
  - [ ] migration plan.
  - [ ] release checklist.
  - [ ] security audit read-only pass.
- [ ] Add example screenshots or screenshot checklist.
- [ ] Add a demo script that shows:
  - [ ] start app.
  - [ ] connect to Grok.
  - [ ] create/load session.
  - [ ] submit read-only repo prompt.
  - [ ] watch message stream.
  - [ ] watch thought stream.
  - [ ] watch tool timeline.
  - [ ] watch plan panel.
  - [ ] inspect event log.
  - [ ] verify clean `git status`.
- [ ] Add quick customization examples:
  - [ ] change prompt templates.
  - [ ] add a panel.
  - [ ] add event handler.
  - [ ] add MCP server docs.
  - [ ] theme the dashboard.
- [ ] Add launch checklist:
  - [ ] fresh clone install.
  - [ ] validation commands.
  - [ ] local demo run.
  - [ ] docs review.
  - [ ] security review.
  - [ ] tag release.

Acceptance checks:

- [ ] Fresh clone can run the demo from README.
- [ ] Demo produces visible streamed agent activity.
- [ ] Screenshots show the actual app, not a landing page.
- [ ] Docs make the project easy to fork.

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

- [ ] Bind server to `127.0.0.1`.
- [ ] Do not enable `--yolo` by default.
- [ ] Show active workspace prominently.
- [ ] Do not provide raw shell/file endpoints.
- [ ] Treat the dashboard as a local developer tool, not a hosted service.
- [ ] Document that Grok itself may have filesystem and terminal capabilities.
- [ ] Recommend disposable repos or sandbox mode for untrusted code.
- [ ] Redact obvious secrets from debug logs if raw payload capture is enabled.
- [ ] Keep raw logs disabled by default.
- [ ] Refuse non-localhost browser origins by default.
- [ ] Print a startup warning if `AGENTSCOPE_GROK_ARGS` contains `--yolo`.
- [ ] Keep `.agentscope/` runtime data out of git.

Safety control surfaces:

- [ ] Permission approval UI for ACP permission requests.
- [ ] Read-only mode integration where possible.
- [ ] Launch profile presets:
  - [ ] `normal`
  - [ ] `sandbox-workspace`
  - [ ] `sandbox-read-only`
  - [ ] `sandbox-strict`
- [ ] MCP allowlist.
- [ ] Tool-call risk labels.

Open-source maintenance requirements:

- [ ] Security reports go through `SECURITY.md`, not public issues when secrets
  or exploitable behavior are involved.
- [ ] Issues must ask users to redact paths, tokens, session logs, and raw ACP
  payloads.
- [ ] PR template must ask whether a change expands local process, filesystem,
  network, MCP, or permission surface.
- [ ] CI must run for all external pull requests.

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

- [ ] Problem: `grok agent stdio` is powerful, but raw JSON-RPC is not a product.
- [ ] What ACP gives you:
  - [ ] sessions
  - [ ] streamed messages
  - [ ] tool visibility
  - [ ] thought streams
  - [ ] plans
  - [ ] permission handling
- [ ] Architecture:
  - [ ] browser UI
  - [ ] Node bridge
  - [ ] Grok ACP stdio
- [ ] Live demo:
  - [ ] prompt against repo
  - [ ] watch answer stream
  - [ ] watch thoughts stream
  - [ ] watch tool-call timeline
  - [ ] watch plan panel populate
- [ ] Why fork it:
  - [ ] internal review console
  - [ ] audit dashboard
  - [ ] migration assistant
  - [ ] agent observability tool
  - [ ] evaluation harness
- [ ] Safety defaults.
- [ ] Link repo.

Public-facing sources:

- xAI launch: https://x.ai/news/grok-build-cli
- xAI docs overview: https://docs.x.ai/build/overview
- xAI headless/ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli

## Definition Of Done For AgentScope

Core app:

- [ ] A developer can clone the repo, install dependencies, and run the app.
- [ ] The repo is free/open-source with MIT license.
- [ ] The repo has README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG,
  issue templates, PR template, and CI.
- [ ] The backend starts `grok agent stdio`.
- [ ] The backend initializes ACP and creates a session.
- [ ] The backend can load an existing ACP session by ID.
- [ ] The browser can submit prompts.
- [ ] The UI renders streamed answer chunks.
- [ ] The UI renders thought chunks separately when emitted.
- [ ] The UI renders tool calls in a timeline.
- [ ] The UI renders plan events when emitted.
- [ ] The UI shows session metadata and connection status.
- [ ] The app handles missing auth or missing Grok binary gracefully.
- [ ] Unsupported permission/request messages fail closed and appear in UI.
- [ ] README explains what to fork and where to customize.
- [ ] Safety docs are clear and conservative.
- [ ] Typecheck, tests, and build pass.
- [ ] CI passes on GitHub Actions.
- [ ] Safe demo prompt runs without file edits.
- [ ] `docs/release.md` checklist is complete for the first public tag.

Complete AgentScope scope:

- [ ] Extension API supports custom panels, event handlers, and prompt
  templates.
- [ ] Permission control surface supports known ACP request flows with explicit
  approve/deny controls and fail-closed unknown handling.
- [ ] MCP explorer shows configured servers, discovered tools, statuses, risk
  labels, allowlist guidance, and redacted config.
- [ ] Sessions panel supports new sessions, existing session IDs, recent local
  sessions where enabled, workspace visibility, and explicit worktree-backed
  sessions.
- [ ] Memory browser can inspect/search available memory surfaces with privacy
  warnings and redacted previews.
- [ ] Hook/plugin inspector shows plugins, hooks, skills/agents, trust state,
  and recent extension events without executing untrusted components.
- [ ] DAD panel/example works as an optional advanced example and does not break
  installs without DAD.
- [ ] Shareable demo flow shows messages, thoughts, tools, plans, sessions,
  safety state, event logs, and a clean post-demo `git status`.
- [ ] Docs cover architecture, safety, event map, extension points, MCP,
  permissions, sessions/worktrees, memory, hooks/plugins, DAD example, forking,
  and release process.
- [ ] Playwright smoke tests cover the core demo UI.
- [ ] Feature fixture tests cover permission, MCP, memory, hooks/plugins, DAD,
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
