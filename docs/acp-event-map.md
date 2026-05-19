# ACP Event Map

AgentScope keeps raw ACP payloads out of React panels unless
`AGENTSCOPE_DEBUG_RAW=1`. Debug raw payloads, normalized tool arguments, and
tool output are redacted before display. Tool output also strips ANSI escape
sequences, drops unsafe control characters, redacts binary-looking output, and
truncates extremely long lines. Oversized values are replaced with truncation
metadata and a bounded preview instead of the full payload.

## Normalized Events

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
  | ProcessLifecycleEvent
  | RawAcpEvent
  | SessionNotificationEvent
  | PermissionAuditEvent
  | PromptResultEvent
  | SafetyAuditEvent;
```

All WebSocket envelopes carry `AGENTSCOPE_MESSAGE_SCHEMA_VERSION`. Event
payloads sent over the WebSocket carry `AGENTSCOPE_EVENT_SCHEMA_VERSION`.
Unversioned browser messages remain readable for the initial compatibility
window, but unsupported message or event versions fail closed at the boundary.
Runtime fanout adds monotonic `sequence` values, `source` labels, and
client-command `correlationId` values. Events with `targetClientId` are sent
only to the matching WebSocket client; untargeted runtime events are broadcast.
`SessionReadyEvent` carries the session ID, workspace, created timestamp,
loaded-from-env flag, and active model metadata emitted after `session/new` or
`session/load`. The model is captured from ACP session results or local Grok
configuration and validated before WebSocket state or React panels render it.
The Event Log uses these normalized fields for searchable observability rows
with durations, severity, source labels, sequence numbers, correlation IDs, and
raw-debug details only when debug raw mode is enabled.

## Mapping

| ACP payload | AgentScope event | UI panel |
| --- | --- | --- |
| `session/update` + `agent_message_chunk` | `AgentMessageChunkEvent` | Message stream |
| `session/update` + `agent_thought_chunk` | `AgentThoughtChunkEvent` | Thought stream |
| `session/update` + `tool_call` or `tool_call_update` | `ToolCallEvent` | Tool timeline |
| `session/update` + `plan` | `PlanUpdatedEvent` | Plan panel |
| `session/update` + permission request variants | `PermissionRequestedEvent` | Permission panel |
| `session/update` + error variants | `ErrorEvent` | Timeline and Event Log |
| `session/update` + session notification variants | `SessionNotificationEvent` | Timeline and Event Log |
| `x.ai/session_notification` | `SessionNotificationEvent` | Timeline and Event Log |
| Unknown `session/update` | `RawAcpEvent` with session metadata | Event log |
| Host JSON-RPC request | `UnsupportedRequestEvent` and `PermissionRequestedEvent` | Permission panel |
| Permission decision result | `PermissionAuditEvent` | Permission panel |
| `session/prompt` final result, cancellation, or failure | `PromptResultEvent` | Timeline and Event Log |
| Browser safety action | `SafetyAuditEvent` | Timeline and Event Log |
| Grok process lifecycle | `ProcessLifecycleEvent` | Event log |

`ProcessLifecycleEvent.phase` covers `spawn`, `starting`, `ready`, `stderr`,
`exit`, `error`, `crash`, `reconnect`, `restart`, and `shutdown`. Intentional
shutdown exits include bounded details so restarts do not look like crashes.

## Examples

Raw ACP message chunk:

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "s1",
    "update": {
      "type": "agent_message_chunk",
      "content": { "text": "Hello" }
    }
  }
}
```

Normalized event:

```json
{
  "type": "agent_message_chunk",
  "sessionId": "s1",
  "text": "Hello"
}
```

`ToolCallEvent` carries a conservative `risk` and a `category` so forks can
render built-in tools, MCP calls, terminal work, background tasks, and scheduler
activity without inspecting raw ACP payloads. The task queue panel groups
terminal, background, scheduler, and task-category events by `taskId` when
available. Initial categories are
`filesystem`, `git`, `search`, `terminal`, `web`, `todo`, `task`, `memory`,
`mcp`, `background`, `scheduler`, and `unknown`. Terminal, background,
scheduler, and task events include `taskId` when Grok exposes one. Tool output
is optional and always sanitized before display. The tools panel maps those
categories into distinct read, edit, write, grep, web, todo, task, memory,
terminal, and unknown cards, renders file/diff/git/apply-patch metadata through
the diff viewer, and exposes preview, expanded, and inspector tabs for command
output with copy actions.

`RuntimeActivityEvent` covers file changes, diffs, terminal tasks, background
tasks, monitor events, volume-stop warnings, `/loop` work, scheduler-created
tasks, MCP tools, hooks, plugins, subagents, model changes, compaction, rewind,
sharing, and telemetry/status updates. Monitor, loop, scheduler, terminal, and
background events preserve task IDs when Grok provides them so the timeline,
inspector, and task queue can correlate foreground and background lifecycle
updates.

MCP `x.ai/mcp/search_tool` and `x.ai/mcp/use_tool` updates normalize to
`ToolCallEvent` with `category: "mcp"`. They appear in the MCP-filtered run
timeline, the selected-event inspector, and the tools panel with redacted
arguments and sanitized results.

Memory runtime updates normalize to `MemoryRuntimeEvent`. AgentScope recognizes
runtime enablement toggles, first-turn injection, post-compaction memory search,
`/flush`, and `/dream` updates. The Memory panel renders their status, result
counts, and output paths without reading memory file bodies.

`RuntimeActivityEvent` covers Grok activity that is not a chat chunk, plan,
permission, or normal tool call. It normalizes file changes, diffs, terminal
tasks, background tasks, MCP status/tool updates, hook events, plugin events,
subagent events, model changes, compaction checkpoints, rewind points, share
session updates, and telemetry/status updates into `kind`, `status`, `label`,
`summary`, `risk`, optional `target`, optional `taskId`, and optional sanitized
`details`. This keeps future Grok extension payloads renderable without
exposing raw ACP payloads unless `AGENTSCOPE_DEBUG_RAW=1`.

Tool risk labels start with `unknown`, `read`, `write`, `execute`, and
`network`. Classification is intentionally conservative and can be adapted by
forks.

Unsupported `x.ai/*` host requests are classified by
`server/acp/ExtensionRouter.ts` before they reach the UI. The router covers the
documented Grok extension categories for filesystem, Git, Git worktree, search,
terminal, code navigation, session, conversation/history, rewind, compaction,
auth, feedback, telemetry, and share-session methods. Each route owns a method
allowlist plus request, response, and error schema labels, and ACP initialize
capabilities are summarized into `GrokExtensionCapability` rows. AgentScope
still blocks these host requests by default, but `ExtensionAuditEvent`,
`UnsupportedRequestEvent`, and the companion fail-closed
`PermissionRequestedEvent` carry `extensionCategory` so the timeline,
inspector, exports, and forks can reason about the request without executing
it.

### Extension Fail-Closed Contract

AgentScope does not execute documented Grok host extension methods directly.
Every method below is classified, surfaced with schema/risk metadata, audited,
and blocked fail-closed unless a future version adds an explicit safe backend
contract with tests and docs.

| Category | Methods |
| --- | --- |
| Git worktree | `x.ai/git/worktree/list`, `x.ai/git/worktree/create`, `x.ai/git/worktree/remove` |
| Filesystem | `x.ai/fs/read_file`, `x.ai/fs/write_file`, `x.ai/fs/edit_file`, `x.ai/fs/delete_file`, `x.ai/fs/list` |
| Git | `x.ai/git/status`, `x.ai/git/diff`, `x.ai/git/log`, `x.ai/git/stage`, `x.ai/git/commit` |
| Search | `x.ai/search/grep`, `x.ai/search/rg`, `x.ai/search/files` |
| Terminal | `x.ai/terminal/create`, `x.ai/terminal/write`, `x.ai/terminal/output`, `x.ai/terminal/kill` |
| Code navigation | `x.ai/code/symbols`, `x.ai/code/definition`, `x.ai/code/references` |
| Conversation/history | `x.ai/history/list`, `x.ai/history/read`, `x.ai/conversation/load` |
| Share session | `x.ai/session/share`, `x.ai/share/create` |
| Rewind | `x.ai/session/rewind`, `x.ai/rewind/to_point` |
| Compaction | `x.ai/session/compact`, `x.ai/compaction/checkpoint` |
| Session | `x.ai/session/list`, `x.ai/session/load`, `x.ai/session/info` |
| Auth | `x.ai/auth/status`, `x.ai/auth/oauth_url`, `x.ai/oauth/get_url` |
| Feedback | `x.ai/feedback/send` |
| Telemetry | `x.ai/telemetry/status`, `x.ai/status/report` |

`SafetyAuditEvent` is emitted by browser-side AgentScope actions that affect
local trust or artifacts outside the live ACP stream. Initial actions cover
permission decisions, session loads, replay imports, exports, fail-closed MCP,
memory, hook/plugin, config, skill/subagent controls, Headless Lab command
copies and safe runs, browser-state reset, and local-state deletion. Blocked,
denied, and failed safety audits render as warnings.

`PermissionAuditEvent` and `PermissionRequestedEvent` are exported through the
same Markdown transcript and JSON replay paths as other normalized events.
Exported audit entries preserve correlation IDs and redact secret-looking
summaries or raw payload fields.

`PromptResultEvent` is emitted when a `session/prompt` turn completes, fails, or
is cancelled. It carries the ACP request ID when available, keeps raw result
payloads out of the UI unless raw debug mode is enabled, and uses the same
target-client and correlation metadata as the prompt that started the turn so a
browser reconnect with the same local client ID can receive the final result.

`SessionNotificationEvent` is used for bounded, redacted session notices such
as available command refreshes, turn completion, approval-required notices, task
completion, retry state, diff review state, and auto-compaction notices. It
stores `kind`, `severity`, `summary`, optional `sessionId`, and optional
sanitized details. Raw notification payloads are still gated behind
`AGENTSCOPE_DEBUG_RAW=1`.

## Replay And Export

`src/lib/observability.ts` exports redacted Markdown transcripts,
schema-versioned JSON replay bundles, and local static replay HTML from
normalized AgentScope events. Replay bundles carry the observability schema
version, event schema version, session metadata, redaction policy, diagnostics,
and warnings. Markdown transcript exports carry a transcript schema version and
event schema version. Legacy replay bundles and legacy markdown transcripts are
migrated into the current envelopes; unsupported future versions fail closed.
Imports are validated through the same event boundary validators before copied
events are replayed into the live timeline.

Explicit Grok session replay uses `/api/grok-sessions/replay`, not the summary
API. The server maps a browser-provided opaque `sessionKey` back to a local
`~/.grok/sessions/<workspace>/<session>/` directory, bounds `updates.jsonl`
reads, normalizes raw `session/update` rows through the same ACP mapper,
migrates supported AgentScope event rows, assigns deterministic replay IDs,
redacts secrets, omits raw payloads, quarantines malformed or unsupported rows,
and reports progress for huge or partial files. Replayed `compaction_checkpoint`
rows become `RuntimeActivityEvent` entries with `kind: "compaction"`.

The mock Grok test fixture also has an `all-events` mode that streams the
Grok-derived event families through the same normalization path. Replay fixture
coverage supplies the browser-only `SafetyAuditEvent` row, so the deterministic
fixture contract remains exhaustive for every normalized event type.
