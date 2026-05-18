# AgentScope TODO: Full Coverage Complete

Final measured with `npm run test:coverage` on 2026-05-18:

```text
Statements: 100%
Branches:   100%
Functions:  100%
Lines:      100%
```

Coverage thresholds in `vite.config.ts` are enforced at 100 for statements,
branches, functions, and lines.

## Definition Of Done

- [x] `npm run test:coverage` reports 100% statements, branches, functions, and
  lines for all app-owned source included in coverage.
- [x] Coverage thresholds in `vite.config.ts` are raised to 100 for statements,
  branches, functions, and lines.
- [x] No app-owned source file was removed from coverage to make the percentage
  pass.
- [x] Coverage exclusions are narrow and documented. The only app-owned V8
  ignore is the `server/index.ts` top-level entrypoint guard; the lifecycle it
  protects is covered by exported lifecycle tests and child-process integration.
- [x] `npm run test:all` passes after the 100% coverage threshold is enabled.
- [x] `npm run test:real-grok` passes locally against installed
  `grok agent stdio`.
- [x] `npm audit --omit=dev` passes with 0 vulnerabilities.
- [x] No skipped, focused, flaky, manual-only, or placeholder tests remain.
- [x] `TODO.md` includes the final passing coverage numbers.

## Completed Coverage Rows

### Server

- [x] `server/config.ts` reached 100% coverage.
- [x] `server/index.ts` reached 100% coverage.
- [x] `server/runtime.ts` reached 100% coverage.
- [x] `server/routes/health.ts` reached 100% coverage.
- [x] `server/routes/websocket.ts` reached 100% coverage.

### ACP Transport And Client

- [x] `server/acp/AcpClient.ts` reached 100% coverage.
- [x] `server/acp/JsonRpcStream.ts` reached 100% coverage.
- [x] `server/acp/normalizeUpdate.ts` reached 100% coverage.

### React App

- [x] `src/App.tsx` reached 100% coverage.

### Components

- [x] `src/components/DadPanel.tsx` reached 100% coverage.
- [x] `src/components/HookPluginInspector.tsx` reached 100% coverage.
- [x] `src/components/McpExplorer.tsx` reached 100% coverage.
- [x] `src/components/MemoryBrowser.tsx` reached 100% coverage.
- [x] `src/components/MessageStream.tsx` reached 100% coverage.
- [x] `src/components/PermissionPanel.tsx` reached 100% coverage.
- [x] `src/components/PromptComposer.tsx` reached 100% coverage.
- [x] `src/components/SafetyBanner.tsx` reached 100% coverage.
- [x] `src/components/SessionControls.tsx` reached 100% coverage.
- [x] `src/components/SessionHeader.tsx` reached 100% coverage.
- [x] `src/components/ToolCallTimeline.tsx` reached 100% coverage.

### Frontend Libraries

- [x] `src/lib/client.ts` reached 100% coverage.
- [x] `src/lib/dashboardState.ts` reached 100% coverage.
- [x] `src/lib/extensions.tsx` reached 100% coverage.

## Validation Evidence

- [x] `npm run test` passes through the `npm run test:all` coverage run.
- [x] `npm run test:coverage` passes: 15 test files, 113 tests, 100% coverage.
- [x] `npm run test:integration` passes: 3 test files, 12 tests.
- [x] `npm run test:e2e` passes: Chromium and mobile Chromium smoke tests.
- [x] `npm run test:e2e:raw` passes: raw-debug Playwright smoke test.
- [x] `npm run test:all` passes.
- [x] `npm run test:real-grok` passes with `grok 0.1.211 (2f2cd6d5c)`
  and streamed `AGENTSCOPE_REAL_GROK_OK`.
- [x] `npm run build` passes.
- [x] `npm audit --omit=dev` passes with 0 vulnerabilities.

## Anti-Shortcut Rules

- [x] Useful code was not deleted to improve coverage.
- [x] Test-only production branches were not added.
- [x] Behavior tests were added instead of snapshot-only assertions.
- [x] The only coverage ignore is narrow, documented, and limited to a
  top-level process side-effect branch whose behavior is covered elsewhere.
- [x] The full-coverage target is enforced, not loosened.
