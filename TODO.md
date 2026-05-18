# AgentScope TODO: Full End-to-End Coverage

AgentScope is a forkable React + Node starter kit for building ACP-powered
Grok Build agent apps. It embeds Grok Build through `grok agent stdio`, streams
ACP events into a browser UI, and provides reusable panels for messages,
thoughts, tool calls, plans, session state, raw debug payloads, and errors.

This TODO replaces feature expansion as the immediate priority. The project is
not done until the whole app is reproducible, covered, and passing from a clean
checkout.

## Non-Negotiable Goal

Build a complete test and validation harness for AgentScope.

- Every app-owned behavior must have automated coverage.
- Every supported user flow must have browser coverage.
- Every server/client protocol path must have deterministic integration tests.
- Real `grok agent stdio` must be exercised by a local release gate.
- No skipped, flaky, or "manual only" critical paths.
- No feature is considered complete without its test evidence.

## Project Scope Under Test

AgentScope must cover these product surfaces end to end:

- Open-source project foundation: README, license, contribution docs, security
  policy, changelog, AGENTS guidance, env example, CI, issue templates, and PR
  template.
- npm/Node 20 LTS project setup: Vite, React, TypeScript, Express, `ws`,
  Vitest, Playwright, linting, type checking, and production build.
- Local-only bridge server: host binding, origin checks, workspace selection,
  environment loading, health reporting, API routes, WebSocket upgrade, and
  graceful shutdown.
- Grok process management: spawn `grok agent stdio`, pass the configured
  workspace, avoid `--yolo` by default, handle missing binaries, process exits,
  stderr, restarts, and port conflicts.
- ACP JSON-RPC transport: line framing, parse errors, request IDs,
  notifications, unknown responses, pending request cleanup, timeouts, process
  backpressure, and closed streams.
- ACP client behavior: initialize, create session, load session, prompt, cancel,
  permission/request handling, unsupported message failure, raw payload gating,
  and event normalization.
- Runtime state: connection state, active session, event history, message
  chunks, thought chunks, tool calls, plans, errors, raw debug events, and
  bounded in-memory state.
- Browser WebSocket protocol: initial snapshot, prompt submission, session load,
  reconnects, invalid client messages, server errors, and close behavior.
- React UI: messages panel, thoughts panel, tool calls panel, plans panel,
  session panel, errors panel, raw payload panel, connection state, prompt form,
  session load form, loading/empty states, and responsive layout.
- Safety controls: no remote exposure by default, no raw ACP payloads unless
  `AGENTSCOPE_DEBUG_RAW=1`, unsupported permission messages fail closed, and no
  custom endpoint bypasses Grok/ACP permissions.
- Documentation accuracy: every documented command, env var, port, test command,
  and setup step must match the working project.

## Current Breakage To Lock Down First

Before adding new features, reproduce and permanently cover the current failure
class:

- `npm run dev` must start both server and web client without Vite WebSocket
  proxy `EPIPE` errors.
- The browser must connect directly to the backend WebSocket in dev.
- The backend must stay healthy when Grok emits JSON-RPC responses for unknown
  IDs or late responses.
- Prompt submission must not mark the whole runtime failed because of a normal
  long-running Grok prompt.
- The same checks must run in automation with a deterministic fake Grok process.
- A local real-Grok gate must prove the app works with the installed
  `grok agent stdio` binary.

## Required Test Layers

### 1. Static Gates

- [x] `npm run lint` passes.
- [x] `npm run typecheck` passes.
- [x] `npm run build` passes.
- [x] `npm run format:check` exists and passes, or formatting is enforced by
  the existing lint command.
- [x] `npm audit --omit=dev` is documented and either passes or has tracked,
  justified exceptions.
- [x] CI runs on Node 20.
- [x] CI fails on warnings that indicate broken tests, missing scripts, or
  skipped critical paths.

### 2. Unit Coverage

- [x] Add coverage reporting for app-owned source.
- [x] Set thresholds high enough to prevent untested app logic from landing.
- [x] Cover config parsing, env defaults, host/port handling, workspace
  resolution, debug flags, and origin allow/deny behavior.
- [x] Cover JSON-RPC ID generation, request resolution, request rejection,
  timeout cleanup, unknown response handling, invalid JSON, stdout chunking,
  stderr forwarding, and stream close behavior.
- [x] Cover ACP event normalization for message chunks, thought chunks, tool
  calls, plans, session updates, permission/request messages, errors, and raw
  payload handling.
- [x] Cover runtime reducer/state transitions for connecting, connected,
  degraded, failed, closed, session created, session loaded, prompt started,
  prompt completed, prompt failed, and error recovery.
- [x] Cover frontend client URL construction for dev, production, explicit
  `VITE_AGENTSCOPE_WS_URL`, localhost ports, and secure/insecure protocols.
- [x] Cover every UI state helper and reducer with deterministic fixtures.

### 3. Backend Integration Coverage

- [x] Build a fake Grok stdio fixture that implements enough ACP JSON-RPC to
  run deterministic tests without the real CLI.
- [x] Test server startup against fake Grok.
- [x] Test `/health` before initialization, after initialization, after session
  creation, after prompt, after recoverable warnings, and after fatal errors.
- [x] Test `/api/session` for fresh session creation and existing session load.
- [x] Test WebSocket snapshot delivery immediately after connect.
- [x] Test prompt submission over WebSocket and verify streamed ACP events reach
  the client in order.
- [x] Test multiple WebSocket clients receive the same runtime updates.
- [x] Test invalid WebSocket payloads produce visible UI-safe errors without
  crashing the server.
- [x] Test origin rejection for non-local origins.
- [x] Test local origins for Vite dev ports are accepted.
- [x] Test raw ACP payloads are omitted by default.
- [x] Test raw ACP payloads appear only with `AGENTSCOPE_DEBUG_RAW=1`.
- [x] Test unsupported ACP permission/request messages fail closed and are
  exposed as errors.
- [x] Test child process exit, missing `grok`, malformed output, request timeout,
  and server shutdown.

### 4. Frontend Component Coverage

- [x] Render the full app from fixture state.
- [x] Cover connected, connecting, degraded, error, and closed connection states.
- [x] Cover prompt input disabled/enabled states.
- [x] Cover session ID load field validation and submission.
- [x] Cover streamed assistant message rendering.
- [x] Cover streamed thought rendering.
- [x] Cover tool call pending/success/error rendering.
- [x] Cover plan creation and plan update rendering.
- [x] Cover session metadata rendering.
- [x] Cover error list rendering and recovery after subsequent healthy events.
- [x] Cover raw payload toggle visibility when debug is enabled/disabled.
- [x] Cover empty states for every panel.
- [x] Cover keyboard submission and button submission.
- [x] Cover narrow and wide layout snapshots without text overlap.

### 5. Browser End-to-End Coverage

- [x] Playwright starts the real server and Vite client with isolated ports.
- [x] Playwright runs against fake Grok in CI.
- [x] Initial page load shows the dashboard without console errors.
- [x] Browser establishes a WebSocket connection to the backend.
- [x] Prompt submission streams message chunks into the messages panel.
- [x] Thought chunks appear in the thoughts panel.
- [x] Tool call events appear in the tool calls panel.
- [x] Plan events appear in the plans panel.
- [x] Session metadata appears in the session panel.
- [x] Unsupported permission/request events appear in the errors panel.
- [x] Existing session ID load works from the UI.
- [x] Raw payload panel is hidden by default.
- [x] Raw payload panel is visible only when the server enables debug raw mode.
- [x] Reconnecting after a WebSocket close restores the latest snapshot.
- [x] Mobile viewport and desktop viewport both pass screenshot checks.
- [x] Test fails on browser console errors, uncaught page errors, and failed
  network requests.

### 6. Real Grok Integration Gate

This gate is required before claiming the project works on a developer machine.
It may be separate from CI if CI does not have Grok installed, but it must be
easy to run and documented.

- [x] `npm run test:real-grok` exists.
- [x] The command verifies `grok --version`.
- [x] The command starts AgentScope against the real `grok agent stdio`.
- [x] The command opens a WebSocket client and waits for a healthy session.
- [x] The command sends a harmless prompt and verifies streamed output.
- [x] The command verifies the server remains healthy after the prompt.
- [x] The command captures useful diagnostics on failure.
- [x] The command exits nonzero on timeout, connection error, or missing output.

### 7. Failure-Mode Coverage

- [x] Missing `grok` binary.
- [x] `grok agent stdio` exits immediately.
- [x] `grok agent stdio` emits invalid JSON.
- [x] Grok sends unknown notifications.
- [x] Grok sends responses for unknown IDs.
- [x] Grok sends late responses after timeout.
- [x] ACP initialize times out.
- [x] ACP session create fails.
- [x] ACP session load fails.
- [x] ACP prompt fails.
- [x] ACP prompt takes longer than the short default request timeout.
- [x] Unsupported ACP permission/request message arrives.
- [x] Server port already in use.
- [x] Vite dev server port already in use.
- [x] Browser WebSocket closes mid-stream.
- [x] Browser reconnects after server restart.
- [x] Client sends malformed JSON.
- [x] Client sends an unknown command.
- [x] Raw debug payloads are requested while disabled.
- [x] Non-local origin attempts to connect.

### 8. Documentation Coverage

- [x] README quickstart works from a clean checkout.
- [x] README dev command starts the app.
- [x] README test commands exist and pass.
- [x] `.env.example` includes every supported env var.
- [x] `SECURITY.md` accurately describes local-only defaults and raw debug
  behavior.
- [x] `CONTRIBUTING.md` requires the full validation command before commit.
- [x] `AGENTS.md` states work is committed locally to `main`; no branches or
  worktrees.
- [x] Changelog reflects testing and runtime fixes.

## Required npm Scripts

Add or verify these scripts:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run test:integration
npm run test:e2e
npm run test:real-grok
npm run test:all
npm run build
```

`npm run test:all` must run every deterministic gate required in CI. The
real-Grok gate may be separate, but release notes must include its latest local
result.

## CI Requirements

- [x] Run on every push and pull request.
- [x] Use Node 20.
- [x] Install with `npm ci`.
- [x] Run lint, typecheck, unit tests, integration tests, Playwright e2e, and
  production build.
- [x] Upload Playwright traces/screenshots/videos on failure.
- [x] Upload coverage artifacts.
- [x] Fail if critical e2e tests are skipped.
- [x] Fail if test snapshots are stale.
- [x] Fail if TypeScript emits build errors.

## Implementation Order

1. Reproduce the current `npm run dev` and WebSocket/Grok failure.
2. Add fake Grok stdio fixture and backend integration harness.
3. Add regression tests for the current failure.
4. Fix the current failure with the smallest production change.
5. Add frontend client and component coverage.
6. Add Playwright e2e flows against fake Grok.
7. Add real-Grok local integration command.
8. Add coverage thresholds and `test:all`.
9. Wire all deterministic gates into CI.
10. Update docs so a new developer can run the exact same gates.
11. Run every command and commit the passing state on `main`.

## Definition Of Done

AgentScope is done only when:

- [x] `npm run test:all` passes from a clean checkout.
- [x] `npm run test:real-grok` passes locally with the installed Grok CLI.
- [x] `npm run dev` works without proxy errors, runtime errors, or browser
  console errors.
- [x] Every app-owned server behavior has unit or integration coverage.
- [x] Every app-owned browser behavior has component or Playwright coverage.
- [x] Every safety requirement has an automated regression test.
- [x] Every documented command has been run and verified.
- [x] No critical path is skipped in CI.
- [x] No roadmap or future feature is added until the covered current product is
  passing.

## Commit Discipline

- Commit completed work locally to `main`.
- Do not create branches.
- Do not create worktrees.
- Do not add AI attribution to commits, docs, comments, issues, or PR text.
