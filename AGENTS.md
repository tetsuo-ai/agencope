# AgentScope Agent Instructions

These instructions apply to the entire repository.

## Git Workflow

- Work directly on `main` for this repository.
- Do not create feature branches.
- Do not create git worktrees.
- Do not switch branches unless the user explicitly asks for a one-off recovery
  or inspection task.
- Commit completed work locally to `main`.
- Use conventional commit messages.
- Never add AI attribution to commits, documentation, comments, PR text, or any
  other project output.

## Source Of Truth

- Read `TODO.md` before implementation work.
- Treat `TODO.md` as the source of truth for product decisions, AgentScope
  scope, implementation phases, safety requirements, documentation
  requirements, tests, and definition of done.
- Keep work aligned with the AgentScope work matrix in `TODO.md`.
- Do not reframe the product with alternate release labels; call it AgentScope
  and use the scope language from `TODO.md`.
- If code and `TODO.md` disagree, stop and reconcile the mismatch before
  expanding implementation scope.

## What We Are Building

AgentScope is a free, open-source starter kit for building ACP-powered Grok
Build agent apps.

The project is a forkable React + Node reference app that:

- Embeds Grok Build through `grok agent stdio`.
- Owns the local Grok subprocess from a Node bridge server.
- Speaks JSON-RPC over stdio to the ACP agent process.
- Streams ACP activity into a browser UI over WebSocket.
- Normalizes raw ACP updates into stable app-facing TypeScript events.
- Provides reusable panels for messages, thoughts, tool calls, plans, session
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
- Test runner: Vitest.
- Browser smoke tests: Playwright after the UI is wired.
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

## AgentScope Architecture

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

The browser must not directly own a local stdio process. The Node server owns the
Grok subprocess, manages ACP session lifecycle, normalizes events, and forwards
only the intended local API to the UI.

## Target Repository Shape

AgentScope should grow toward this structure from `TODO.md`:

```text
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
docs/
.github/
```

Do not add unrelated frameworks, component libraries, databases, cloud auth, or
hosted-service infrastructure for the core local app.

## AgentScope Work Matrix

Every AgentScope row needs implementation, tests, docs where applicable, and
manual verification notes before the related feature is considered done.

- A0: Open-source foundation with MIT license, README, contribution docs,
  security policy, changelog, CI, issue templates, PR template, and clear
  free/open-source positioning.
- A1: ACP process bridge that can spawn `grok agent stdio`, initialize ACP,
  create/load sessions, send prompts, parse JSON-RPC, route notifications, and
  shut down cleanly.
- A2: WebSocket bridge so the browser can connect locally, submit prompts,
  receive normalized events, and see connection/session state.
- A3: Event normalization for message chunks, thought chunks, tool calls, plan
  updates, errors, unknown events, and unsupported requests.
- A4: Dashboard UI with prompt composer, session header, message stream,
  thoughts, tool timeline, plan panel, event log, status bar, loading states,
  empty states, and errors.
- A5: Safety defaults for localhost binding, no default `--yolo`, raw logs off
  by default, fail-closed unsupported permissions, and visible workspace.
- A6: Forkability docs for architecture, event map, extension points, prompt
  templates, safety model, panels, and workflows.
- A7: Safe read-only demo prompt that produces visible activity without file
  edits.
- A8-A15: Extension API, permission control surface, MCP explorer, sessions and
  workspaces, explicit worktree flows, memory browser, hook/plugin inspector,
  DAD panel/example, and shareable Grok Build demo polish.

## Event Model

Use normalized events so forked apps do not handle raw ACP payloads throughout
the UI.

Required initial event types:

- `SessionReadyEvent`
- `AgentMessageChunkEvent`
- `AgentThoughtChunkEvent`
- `ToolCallEvent`
- `PlanUpdatedEvent`
- `PermissionRequestedEvent`
- `UnsupportedRequestEvent`
- `ErrorEvent`
- `RawAcpEvent`

Initial mapping:

- Raw `session/update` + `agent_message_chunk` -> `AgentMessageChunkEvent`.
- Raw `session/update` + `agent_thought_chunk` -> `AgentThoughtChunkEvent`.
- Raw `session/update` + `tool_call` -> `ToolCallEvent`.
- Raw `session/update` + `plan` -> `PlanUpdatedEvent`.
- Unknown updates must not crash the app.
- Raw payload fields are only exposed when debug mode is enabled.

## Safety Rules

- Treat AgentScope as a local developer tool, not a hosted multi-user service.
- Do not add arbitrary shell command endpoints.
- Do not add arbitrary file read/write endpoints in AgentScope's own bridge API.
- Keep `.agentscope/` runtime data out of git.
- Show the active workspace prominently in the UI.
- Detect unsupported ACP permission/request messages, fail closed, and surface a
  useful UI error.
- Print or display a warning if configured Grok args contain `--yolo`.
- Recommend disposable repos, permission rules, tool filtering, or sandboxing
  for risky prompts.
- Do not log secrets, tokens, private session logs, or raw ACP payloads by
  default.
- If raw debug payload capture is enabled, keep it explicitly gated and redact
  obvious secrets where practical.

## AgentScope Non-Goals

Do not implement these unless `TODO.md` is updated first:

- Full IDE behavior.
- Cloud multi-user auth.
- Remote access to the local Grok process.
- Destructive git/file operations from the UI.
- Replacement for the Grok TUI.

AgentScope full scope includes:

- Permission control surface.
- MCP explorer.
- Session, workspace, and explicit worktree flows.
- Memory browser.
- Hook/plugin inspector.
- DAD panel/example.
- Stable public event and extension APIs.

## Development Expectations

- Prefer small, focused changes that match the phase currently being
  implemented.
- Preserve the separation between ACP process code, WebSocket routing, event
  normalization, and React rendering.
- Add tests with behavior changes.
- Keep frontend design utilitarian and developer-tool focused.
- The first screen should be the working app, not a marketing landing page.
- Use plain CSS for core app styling.
- Avoid adding abstractions before AgentScope needs them.

## Validation

Run the available validation commands after changes and report any command that
cannot run because the project has not been scaffolded yet.

Expected commands once Phase 0 exists:

```bash
npm run typecheck
npm run test
npm run build
```

Additional checks when relevant:

- `npm run lint` after the lint script exists.
- Playwright smoke tests after the UI is wired.
- Manual local app run for WebSocket, session, and streaming behavior.
- `git status --short` before and after the safe demo prompt to confirm no demo
  file edits.

## Definition Of Done For AgentScope

AgentScope core is not complete until:

- A developer can clone, install dependencies, and run the app.
- The repo is MIT licensed and clearly free/open source.
- Open-source project docs, templates, and CI exist.
- The backend starts `grok agent stdio`.
- The backend initializes ACP and creates a session.
- The backend can load an existing ACP session ID.
- The browser can submit prompts.
- The UI renders streamed answer chunks, thought chunks, tool calls, plan
  events, session metadata, connection status, errors, and fail-closed
  unsupported requests.
- Missing auth or missing Grok binary produces a friendly setup error.
- Safety docs are conservative and clear.
- Typecheck, tests, build, and CI pass.
- The safe demo prompt runs without file edits.
- `docs/release.md` is ready for `v0.1.0`.

The full AgentScope scope also includes the extension API, permission control
surface, MCP explorer, sessions/workspaces/worktrees, memory browser,
hook/plugin inspector, optional DAD panel/example, and shareable demo polish
listed in `TODO.md`.
