# Threat Model

AgentScope is a local developer tool. The trusted boundary is the developer's
machine and the configured workspace. The browser UI, Node bridge, Grok process,
Grok config files, MCP configuration, replay imports, and local state are all
treated as local but potentially sensitive surfaces.

## Assets

- Workspace files and paths.
- Grok auth state and local configuration metadata.
- ACP session IDs, prompts, streamed output, tool arguments, and tool output.
- MCP, hooks, plugins, memory, skills, and subagent metadata.
- Browser storage, optional `.agentscope/` local state, replay bundles, and
  static replay HTML.
- Screenshots, visual regression artifacts, logs, and copied/exported debug
  data.

## Boundaries

- The browser never starts `grok agent stdio`; only the Node bridge owns stdio.
- HTTP and WebSocket access is local-only by default and rejects non-local
  browser origins.
- AgentScope bridge APIs do not expose arbitrary shell or file read/write
  endpoints.
- Raw ACP payload display is disabled unless `AGENTSCOPE_DEBUG_RAW=1`.
- Raw debug payloads, tool arguments, command output, exports, and replay data
  are redacted and bounded before display or copy actions.

## Threats And Controls

| Threat | Control |
| --- | --- |
| Remote browser drives the local bridge | Local bind, localhost CORS, WebSocket origin checks, CSP, and no remote access guidance |
| Oversized HTTP, WebSocket, or replay payload exhausts the app | Shared byte limits in `src/lib/security.ts`, Express JSON limits, WebSocket max payloads, and replay import validation |
| Raw payloads, screenshots, logs, or artifacts leak secrets | Raw debug gate, redaction, truncation metadata, deterministic screenshot fixtures, schema-versioned exports, and docs warnings |
| Unsupported ACP permission/request is accidentally approved | Fail-closed request handling, visible unsupported UI state, and tests |
| Browser-only destructive controls mutate local state silently | Explicit confirmations, irreversible warnings, restore affordances where possible, and safety audit events for session load, exports, replay import, permission decisions, fail-closed actions, browser reset, and local-state deletion |
| Forks weaken security without updating docs/tests | Schema, TODO, E2E, docs, and security contract checks |

## Non-Goals

AgentScope is not a hosted multi-user service, not a remote control plane for
Grok, and not a replacement for Grok sandboxing or permission rules. Read-only
prompts are convenience guidance, not enforcement.
