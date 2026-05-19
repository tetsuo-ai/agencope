# Security Review

Run this checklist before calling the Security, Privacy, And Abuse Resistance
TODO row complete and before release candidates.

## Required Evidence

- `npm run check:todo`
- `npm run check:e2e-coverage`
- `npm run check:schemas`
- `npm run check:docs`
- `npm run test -- tests/frontend/security.test.ts tests/frontend/events.test.ts tests/frontend/observability.test.ts tests/server/routes.test.ts tests/integration/backend.test.ts`
- `npm run test:coverage`
- `npm run test:security`
- `npm audit --omit=dev`

## Checklist

- Confirm HTTP responses include `Content-Security-Policy`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Opener-Policy: same-origin`, and a restrictive
  `Permissions-Policy`.
- Confirm non-localhost HTTP and WebSocket origins are rejected.
- Confirm malformed, unknown-version, unknown-field, and oversized HTTP and
  WebSocket bodies fail closed with visible errors.
- Confirm replay import size, schema, and event validation reject malformed or
  unsupported bundles before replay.
- Confirm raw ACP payloads are hidden by default and redacted when raw debug is
  enabled.
- Confirm `safety_audit` events are emitted for permission decisions, session
  loads, exports, replay imports, fail-closed metadata actions, Headless Lab
  copies and safe runs, browser-state reset, and local-state deletion.
- Confirm exported Markdown, replay JSON, static replay HTML, local state, and
  diagnostics remain schema-versioned, bounded, redacted, and deletable.
- Confirm docs and matrices mention any new event, API, env var, data shape,
  command, safety boundary, or failure mode introduced by the change.
