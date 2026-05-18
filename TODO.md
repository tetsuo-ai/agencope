# AgentScope TODO: Remaining Full Coverage Work

This file is now only the unfinished work required to reach literal full
coverage and prove AgentScope works end to end.

Last measured with `npm run test:coverage` on 2026-05-18:

```text
Statements: 88.44%
Branches:   76.23%
Functions:  87.69%
Lines:      88.44%
```

Current thresholds are lower than the actual goal:

```text
statements: 85
branches:   72
functions:  85
lines:      85
```

## Definition Of Done

- [ ] `npm run test:coverage` reports 100% statements, branches, functions, and
  lines for all app-owned source included in coverage.
- [ ] Coverage thresholds in `vite.config.ts` are raised to 100 for statements,
  branches, functions, and lines.
- [ ] No app-owned source file is removed from coverage just to make the
  percentage pass.
- [ ] Any coverage exclusion is narrow, documented next to the exclusion, and
  limited to code that cannot execute in tests, such as ambient type files.
- [ ] `npm run test:all` passes after the 100% coverage threshold is enabled.
- [ ] `npm run test:real-grok` passes locally against installed
  `grok agent stdio`.
- [ ] `npm audit --omit=dev` passes or has a documented, justified exception.
- [ ] No skipped, focused, flaky, manual-only, or placeholder tests remain.
- [ ] `TODO.md` is updated with the final passing coverage numbers before this
  work is considered done.

## Coverage Gaps To Close

These files were below 100% in the latest coverage report.

### Server

- [ ] `server/config.ts`
  - Current: statements 91.89%, branches 70.91%.
  - Cover every remaining config branch: env fallbacks, invalid numeric env
    values, optional host/port inputs, workspace resolution, raw-debug flags,
    origin allow/deny combinations, and edge-case defaults.

- [ ] `server/index.ts`
  - Current: statements 12.00%, branches 0.00%, functions 0.00%.
  - Cover the server entrypoint or refactor it into a testable boot function.
  - Exercise successful listen, startup failure, graceful shutdown, signal
    handling, runtime shutdown, and logging behavior.

- [ ] `server/runtime.ts`
  - Current: statements 70.93%, branches 84.38%, functions 73.33%.
  - Cover all runtime transitions: init success/failure, degraded state, fatal
    state, create session, load session, prompt success, prompt failure, prompt
    timeout, cancel, close, restart/error recovery, bounded event history, and
    broadcast behavior.

- [ ] `server/routes/health.ts`
  - Current: statements 81.48%.
  - Cover every health response shape: cold boot, connected, degraded, failed,
    closed, active session present, no session present, and error summary.

- [ ] `server/routes/websocket.ts`
  - Current: statements 70.48%, branches 65.52%.
  - Cover upgrade rejection, local-origin acceptance, snapshot send failure,
    malformed client messages, unknown commands, prompt command, session load
    command, raw-debug disabled behavior, close cleanup, and runtime error
    propagation.

### ACP Transport And Client

- [ ] `server/acp/AcpClient.ts`
  - Current: statements 90.16%, branches 71.43%, functions 85.71%.
  - Cover initialize edge cases, session create/load failures, prompt timeout,
    prompt cancellation, unsupported permission/request messages, raw payload
    gating, malformed ACP responses, and shutdown while requests are pending.

- [ ] `server/acp/JsonRpcStream.ts`
  - Current: statements 95.71%, branches 93.88%, functions 93.33%.
  - Cover the remaining line-framing, closed-stream, timeout, unknown-response,
    late-response, stderr, and child-process exit branches.

- [ ] `server/acp/normalizeUpdate.ts`
  - Current: statements 90.53%, branches 68.83%.
  - Cover every documented and observed ACP update shape: message chunks,
    thoughts, tool calls with string/object forms, plan create/update,
    `sessionUpdate`, errors, permissions, unknown notifications, malformed
    payloads, empty payloads, and raw-debug on/off.

### React App

- [ ] `src/App.tsx`
  - Current: statements 86.43%, functions 66.67%.
  - Cover WebSocket lifecycle paths: initial connect, reconnect, close,
    explicit env URL, prompt submit, session load, invalid form state,
    server-sent error, and state recovery after a healthy snapshot.

### Components

- [ ] `src/components/DadPanel.tsx`
  - Current: branches 33.33%.
  - Cover empty and populated states for the roadmap panel without enabling a
    roadmap feature.

- [ ] `src/components/HookPluginInspector.tsx`
  - Current: statements 96.00%, branches 33.33%.
  - Cover empty, populated, disabled, and fallback-render branches.

- [ ] `src/components/McpExplorer.tsx`
  - Current: branches 55.56%.
  - Cover empty, populated, disabled, and fallback-render branches.

- [ ] `src/components/MemoryBrowser.tsx`
  - Current: statements 97.50%, branches 88.89%.
  - Cover the remaining empty/populated metadata branch.

- [ ] `src/components/MessageStream.tsx`
  - Current: statements 90.48%, branches 83.33%.
  - Cover empty state, user messages, assistant chunks, merged chunks, error
    messages, and timestamp/fallback rendering.

- [ ] `src/components/PermissionPanel.tsx`
  - Current: statements 91.11%, branches 71.43%, functions 33.33%.
  - Cover no permissions, unsupported permission surfaced as an error, pending
    permission display, callback handlers, and disabled states.

- [ ] `src/components/PromptComposer.tsx`
  - Current: statements 91.11%, branches 70.00%, functions 75.00%.
  - Cover empty submit, keyboard submit, button submit, disabled while
    disconnected, disabled while sending, and re-enabled after send.

- [ ] `src/components/SafetyBanner.tsx`
  - Current: branches 50.00%.
  - Cover raw-debug enabled, raw-debug disabled, local-only host, and exposed
    host warnings.

- [ ] `src/components/SessionControls.tsx`
  - Current: statements 97.83%, branches 80.00%.
  - Cover create session, load existing session, invalid ID, disabled state,
    loading state, and error callback branches.

- [ ] `src/components/SessionHeader.tsx`
  - Current: branches 71.43%.
  - Cover no session, active session, workspace present/missing, debug on/off,
    and connection status variations.

- [ ] `src/components/ToolCallTimeline.tsx`
  - Current: statements 84.85%, branches 71.43%.
  - Cover empty state, pending tool call, successful tool call, failed tool
    call, missing name/input/output fields, and multiple-call ordering.

### Frontend Libraries

- [ ] `src/lib/client.ts`
  - Current: statements 92.73%, branches 80.00%.
  - Cover dev/prod URL construction, explicit `VITE_AGENTSCOPE_WS_URL`,
    secure/insecure protocol mapping, localhost port handling, message send
    while closed, JSON parse failures, and close/error callbacks.

- [ ] `src/lib/dashboardState.ts`
  - Current: statements 85.71%, branches 63.64%.
  - Cover every reducer branch: snapshot replace, connection changes, session
    updates, message chunks, thought chunks, tool calls, plans, errors,
    raw-debug events, bounded history, unknown events, and recovery after error.

- [ ] `src/lib/extensions.tsx`
  - Current: statements 95.74%, branches 91.67%.
  - Cover every extension panel enabled/disabled branch and fallback label.

## Integration And Browser Evidence To Keep Passing

These gates already exist, but they must still pass after the coverage work.

- [ ] `npm run test`
- [ ] `npm run test:coverage`
- [ ] `npm run test:integration`
- [ ] `npm run test:e2e`
- [ ] `npm run test:e2e:raw`
- [ ] `npm run test:all`
- [ ] `npm run test:real-grok`
- [ ] `npm run build`
- [ ] `npm audit --omit=dev`

## Anti-Shortcut Rules

- [ ] Do not delete useful code to improve coverage.
- [ ] Do not add test-only production branches.
- [ ] Do not replace behavior tests with snapshot-only assertions.
- [ ] Do not mark branches uncovered with ignore comments unless the branch is
  genuinely impossible to execute and documented.
- [ ] Do not loosen the full-coverage target after enabling it.
