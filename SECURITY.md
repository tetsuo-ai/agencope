# Security Policy

AgentScope is a local developer tool that controls a local Grok Build process.
That process may have filesystem, terminal, MCP, and other tool capabilities
depending on the user's Grok configuration.

## Supported Versions

Security fixes are handled on the current `main` branch until the first tagged
release. After releases begin, supported versions will be listed here.

## Reporting A Vulnerability

Do not open public issues that include exploitable behavior, private session
logs, raw ACP payloads, tokens, or sensitive local paths.

Report vulnerabilities privately through the repository security advisory flow
when available. If that is not available yet, contact the maintainers directly
using the private channel listed by the repository owner.

## Local Process Risk Model

AgentScope binds to `127.0.0.1` by default, refuses non-localhost origins by
default, does not use `--yolo` by default, and keeps raw ACP payloads disabled
unless `AGENTSCOPE_DEBUG_RAW=1`. HTTP responses set a local
`Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, and
a restrictive `Permissions-Policy`.

HTTP JSON bodies, WebSocket client messages, WebSocket frames, and replay
imports are bounded before parsing. Unsupported browser messages, unsupported
ACP permission/request messages, unsupported replay versions, and malformed
schema payloads fail closed with visible errors.

When raw payloads are enabled, AgentScope redacts obvious token, password,
authorization, cookie, and API key fields before exposing payloads in app-owned
events. Raw payloads and normalized tool arguments also pass through display
size limits; oversized values are replaced with truncation metadata and a
bounded preview. Raw payloads may still contain sensitive local context, so do
not share debug screenshots or logs publicly.

Browser-side safety decisions emit `safety_audit` events for permission
decisions, session loads, exports, replay imports, fail-closed metadata actions,
Headless Lab command copies and safe runs, browser-state reset, and local-state
deletion.
Review `docs/threat-model.md` and `docs/security-review.md` before release
candidates.

Read-only prompts are not enforcement. Use Grok permission rules, tool filters,
sandboxing, or AgentScope's permission control surface for stronger controls.
