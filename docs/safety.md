# Safety

AgentScope controls a local Grok Build process. Treat it as a local developer
tool, not a hosted service.

## Defaults

- Server binds to `127.0.0.1`.
- Non-localhost browser origins are refused.
- HTTP API responses allow browser CORS only for localhost origins.
- HTTP responses set `Content-Security-Policy`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Cross-Origin-Opener-Policy`, and a restrictive
  `Permissions-Policy`.
- HTTP JSON bodies, WebSocket client messages, WebSocket frames, and replay
  imports are bounded before parsing.
- `--yolo` is not enabled by default.
- Raw ACP payloads are disabled unless `AGENTSCOPE_DEBUG_RAW=1`.
- Raw debug payloads, normalized tool arguments, and tool output are redacted
  and size-limited before display.
- Unsupported host permission/request messages fail closed.
- `.agentscope/` runtime data is ignored by git.
- Browser storage is schema-versioned and refuses secret-looking or oversized
  prompt drafts and history/workspace convenience records.
- Optional `.agentscope/` local state is schema-versioned, redacted, retained
  within fixed limits, backed up before corruption reset, and deletable through
  the local API.
- Dashboard event, Event Log, timeline, permission, audit, process, and error
  histories use shared retention limits from `src/lib/performance.ts`.
- Browser state can be reset from the Performance panel; the reset clears only
  local browser prompt drafts, prompt history, command history, recent sessions,
  recent workspaces, demo state, and UI preferences.
- Safety-sensitive browser actions emit `safety_audit` events before or after
  permission decisions, session loads, exports, replay imports, fail-closed
  metadata actions, Headless Lab command copies and safe runs, browser-state
  reset, and local-state deletion.
- Destructive browser actions require a second confirmation with explicit
  irreversible-warning copy, while reversible browser-only drafts expose restore
  controls.
- Skill content previews require explicit user action, are redacted and
  size-limited, and are never loaded automatically during skills/subagents
  metadata discovery.
- Config/auth/model/rules/theme metadata is read-only, redacted, and validated
  before rendering. Private Grok credential contents are not read.
- The Setup Doctor runs as both `npm run doctor` and `/api/doctor`, then renders
  persistently in the UI so unsafe local configuration is visible before prompts
  are sent.

## Setup Doctor

The doctor checks Node/npm, lockfile integrity, workspace presence/readability,
package install state, filesystem permissions, disk space, local-state
writability when enabled, local bind, Grok command shape, Grok binary
availability, `grok --version`, `grok agent stdio` initialize, ACP
protocol/capabilities, Grok auth file presence/freshness, raw-debug mode,
`--yolo`, MCP JSON, `.envrc`, public browser/server hostnames, invalid or
secret-looking AgentScope env values, supported platform, sandbox status,
browser smoke configuration, Playwright browser cache, TODO source presence,
validation-script parity, and CLI bridge/Vite port conflicts. Current doctor
check IDs are typed in the shared browser/server schema and covered by unit,
route integration, component/app, and Playwright tests before a new outcome is
considered complete.

Credential files such as `~/.grok/auth.json` are never read or displayed. The
doctor only reports presence/timestamps and shows remediation commands such as
the local Grok install command or `grok login`. The UI route does not launch a
second Grok process; it uses the running bridge configuration and negotiated
ACP metadata, while the CLI doctor performs direct process startup checks.

## Permissions

ACP includes permission handling. AgentScope first blocks unsupported host
requests and renders them in the permission panel. Known request types should
only get approve/deny controls after they are mapped, tested, and documented.
Unsupported requests render with their fail-closed reason and no approve/deny
action path.

Never auto-approve permission requests.

Permission requests carry both a risk label and an operation classification.
Risk remains limited to read, write, execute, network, and unknown. Operation
classification covers read, write, execute, network, MCP, terminal, filesystem,
git, worktree, memory, hook, plugin, and unknown so forks can route policy
display without parsing raw ACP payloads.

Permission approve and deny actions emit `safety_audit` events with execute
risk. Unsupported and blocked controls stay visible in the timeline and Event
Log so the denial can be reviewed without exposing an unsafe action path.
Permission and tool risk labels use visible text, color, and an icon together
for `read`, `write`, `execute`, `network`, and `unknown` risk levels.
Tool argument/result copy actions and raw payload copy actions use the same
redaction checks before placing text on the clipboard.
When Grok launch arguments include CLI permission rules, AgentScope displays
redacted `--allow` and `--deny` values in the permission panel so reviewers can
see active policy context without exposing secret-looking text. Deny rules are
shown as taking precedence. Policy editing, session-scoped approvals,
workspace-scoped approvals, and time-bounded approvals render as blocked unless
the underlying Grok permission request advertises safe support; the current ACP
bridge only sends one-time approve or deny decisions.

## Tools, Terminal, Background Tasks, And Scheduler

Tool calls render from normalized categories, not raw ACP payloads. Read, edit,
write, grep, web, todo, task, memory, terminal, and unknown cards keep risk
labels visible and render file changes, diffs, git status, git diff, and
apply-patch-like metadata through the diff viewer. Command output uses redacted
preview, expanded, and inspector views, with truncation state shown before any
copy action.

Foreground terminal calls are labeled as foreground commands. Terminal,
background, monitor, `/loop`, and scheduler-created task updates preserve task
IDs when Grok provides them, and the task queue shows event counts, output-poll
history, latest sanitized output, next fire time, and lifecycle state. Kill
task and scheduler delete controls require confirmation and remain fail-closed;
scheduler list/delete actions emit blocked errors until Grok exposes a safe
host control surface with schema validation and audit coverage.

## MCP

MCP servers can expose external tools and credentials. AgentScope starts with no
MCP servers unless `AGENTSCOPE_MCP_SERVERS_JSON`, user/project
Claude-compatible JSON, project `.mcp.json`, global `~/.grok/config.toml`, or
project `.grok/config.toml` provides read-only config. It redacts env/header
values and credential-bearing URLs before rendered config or ACP session setup,
records the source path, displays env-expansion, timeout, and OAuth metadata
without reading `~/.grok/mcp_credentials.json`, validates tool
schema/resource/prompt and capability summaries before rendering them, and
treats MCP as an allowlist/trust surface. Live MCP enable, disable, status
refresh, and tool-use
controls emit recoverable blocked errors in the UI and do not execute backend
actions until a safe ACP control surface is mapped and tested.

## Config, Auth, Rules, And Themes

Grok configuration can reference credentials, providers, local paths, and
project instructions. AgentScope exposes only a read-only overview through
`/api/config-overview`: config source precedence, effective settings, auth
method/freshness metadata, model catalog, project rule discovery order, `.grok/`
feature presence, themes, notifications, terminal support, and browser support
defaults. Values are redacted before display, project rule contents are not
rendered, and private Grok credential files such as `~/.grok/auth.json` are not
read.

Model and theme switch controls are visible as product affordances but emit
recoverable blocked errors until Grok exposes a safe mutation surface with
schema validation, tests, confirmation/audit behavior, and docs.

## Headless Lab

Headless mode can run tools, write files, and execute commands through
`grok -p`. AgentScope keeps the Headless Lab command-builder driven: users edit
structured fields for prompt, output format, session/resume mode, tool filters,
max turns, effort, permission mode, allow/deny rules, yolo, and run mode. The
browser shows copy-only and dry-run previews, session ID extraction,
CI/pre-commit examples, and output parsing for plain, JSON, and streaming-JSON
responses.

AgentScope does not expose an arbitrary shell endpoint for headless commands.
`/api/headless/run` accepts only structured read-risk `run-safe` requests in
the configured workspace. Malformed, non-run-safe, write-capable,
execute-capable, yolo, and cross-workspace requests fail closed before Grok is
spawned. Run output is parsed and redacted through the same Headless Lab schema,
and nonzero exits or timeouts are surfaced in the UI. `--yolo` is always
flagged as high risk because it auto-approves file writes and command
execution.

## Observability And Exports

Event logs, diagnostics, transcripts, replay bundles, and screenshots can
contain private prompts, paths, tool arguments, raw ACP payloads, command
output, or secrets. AgentScope treats observability data as local and bounded:
the Event Log renders normalized metadata first, raw details only when
`AGENTSCOPE_DEBUG_RAW=1`, and copied exports are redacted before leaving the
app surface. Markdown transcripts carry transcript/event schema versions and
omit raw payloads. JSON replay bundles carry schema versions, omit raw payloads
by default, redact secret-looking values, bound exported event counts, and
validate imports before replaying events.
Replay import text larger than the shared security limit is rejected before JSON
parsing.

`/api/diagnostics` exposes only bounded process, WebSocket, HTTP, and
local-state counters. Static replay HTML is generated from the redacted
transcript and should still be treated as local data unless reviewed for
project-specific sensitive content.

## Browser Hardening

The Node bridge applies local browser hardening headers to every HTTP response:
`Content-Security-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`,
`Referrer-Policy`, and `X-Content-Type-Options`. The policy permits app-owned
scripts/styles, data images/fonts, and local HTTP/WebSocket connections needed
for the dev bridge; it blocks plugins, framing, arbitrary base URLs, and remote
form targets.

The bridge rejects non-localhost origins and oversized JSON bodies. The
WebSocket server rejects oversized frames, while shared client-message parsing
rejects oversized text messages with a visible `CLIENT_MESSAGE_INVALID` error.

## Performance And Local Data

The Performance panel is a diagnostic surface, not a telemetry exporter. It
combines local event counts, estimated event-memory size, shared retention
limits, browser-storage counters, optional local-state counters, and bounded
WebSocket reliability counters. It does not upload diagnostics or reveal raw
ACP payloads.

Browser-state reset is intentionally scoped to `localStorage` data owned by
AgentScope plus browser-only cached diagnostics and imported replay state. It
does not delete `.agentscope/`, Grok sessions, workspace files, or user/project
configuration. Disabled storage, private browsing, quota failures, and multi-tab
storage changes are surfaced as visible browser-state warnings.

Large runs stay bounded before rendering: dashboard events, message/thought/tool
panels, event logs, raw JSON previews, replay detail lists, session lists, and
browser/local state histories all use explicit retention or preview limits.
WebSocket clients over the buffered-send limit are counted as dropped sends
instead of allowing runtime fanout to grow without bound.

## Grok Sessions

The Grok sessions view is metadata-only. `/api/grok-sessions` reads bounded
`summary.json` and `signals.json` files under `~/.grok/sessions/`, computes a
bounded disk footprint from directory stats, and redacts display strings before
returning them to the browser. The summary view does not read `updates.jsonl`,
`chat_history.jsonl`, plans, rewind points, or other transcript-bearing files.

Malformed, oversized, undecodable, missing, and truncated session metadata is
reported as recoverable warnings in the Sessions panel. The browser validates
the versioned response before rendering filters, metadata, or load controls.

Session replay is explicit and separate from summary discovery. The browser
posts an opaque `sessionKey` to `/api/grok-sessions/replay`; the server
rediscovers the local session, reads bounded `updates.jsonl`, `chat_history.jsonl`,
`plan.json`, and `rewind_points.jsonl` files, and never exposes the raw encoded
workspace directory. Replayed events get deterministic IDs, migrate supported
legacy AgentScope event rows, omit raw payloads, redact secret-looking values,
quarantine malformed or unsupported entries, and report large-file progress.
Missing files, unsupported chat schemas, corrupt plan files, partial huge lines,
and permission errors are recoverable warnings. Rewind points are visible only
as destructive confirm actions and remain fail-closed until Grok exposes a safe
rewind control surface.

## Memory

Grok memory can contain private project and session context. AgentScope inspects
memory enablement and file metadata only by default: CLI flags, `GROK_MEMORY`,
`[memory]` config, `~/.grok/memory/MEMORY.md`, workspace memory directories,
session-log counts, and index file stats. Memory previews require an explicit
user click, are limited to discovered memory item IDs, and return bounded
redacted content. Malformed session-log metadata is reported as a warning
without reading session file bodies. Open controls use the explicit bounded
redacted preview path. Edit and delete controls require explicit confirmation,
show irreversible warnings, and then emit recoverable blocked errors until a
safe trust workflow exists.
Retention, disabled-by-policy, stale-index rebuild, clear, export, and import
states are displayed from metadata; clear, import, rebuild, edit, delete, and
other destructive paths stay fail-closed, and export is limited to the visible
metadata snapshot rather than memory file contents.

## Hooks And Plugins

Hooks and plugins can execute local commands, call HTTP endpoints, and expose
MCP servers. AgentScope only reads metadata from documented hook and plugin
locations: hook JSON, plugin manifests, component directory names, config
plugin paths, installed-plugin registry metadata, and marketplace source
settings. It does not read hook script bodies, does not run plugin code, and
redacts secret-looking commands or credential-bearing URLs before display.

Project hooks and plugins are shown as trust-sensitive. Reload, add, remove,
enable, disable, trust, untrust, install, update, and uninstall controls emit
recoverable blocked errors until a safe trust workflow exists. Hook removal and
plugin uninstall require a second confirmation and surface irreversible-warning
copy before the blocked action is recorded.

## Skills And Subagents

Skills, agents, personas, and subagent settings can reveal local paths, command
allowlists, model choices, and workflow structure. AgentScope reads metadata
from documented locations only, applies `.gitignore` and configured skill
ignore paths for project scopes, redacts secret-looking values, and does not
invoke skills or spawn subagents from the browser.

Skill previews are opt-in per skill. The preview API only accepts a discovered
skill ID, returns a bounded redacted preview, and replaces workspace and home
path prefixes before display. `/skillify`, `/create-skill`, skill invocation,
subagent spawning, and worktree actions emit recoverable blocked errors until a
safe backend command contract, confirmation/audit flow, tests, and docs exist.

## Read-Only Prompts

Read-only prompts are useful demos, but they are not enforcement. Stronger
controls require Grok permission rules, tool filtering, sandboxing, or a mapped
permission UI.

## Secrets

Do not paste secrets, private session logs, raw ACP payloads, or sensitive local
paths into public issues or PRs. Debug raw mode should be used sparingly and
only with redaction. Tool output display strips ANSI escapes, drops unsafe
control characters, redacts binary-looking strings, and truncates extremely long
lines before applying size limits. Oversized raw/debug values are exposed as
truncation metadata with a bounded preview, not as the full payload.

Browser-local prompt drafts, prompt history, command history, and recent
workspaces are convenience state, not a secret store. AgentScope refuses drafts
and history entries that look like tokens, API keys, bearer values, passwords,
or authorization headers, and drops malformed or unsupported stored payloads
during normalization. Prompt controls let users reload recent safe prompts,
clear or restore the last draft, and large pasted text is truncated before draft
autosave. `@file` references in the prompt dock are text-only; AgentScope does
not read or upload the referenced file.

Workspace-local `.agentscope/state.json` is disabled by default. When enabled,
it stores recent sessions and replay event metadata only after normalization and
redaction, derives a workspace-scoped session index, and records that raw ACP
payload persistence is disabled. Corrupt state is copied into
`.agentscope/backups/` before reset. Clear history removes recent sessions and
replay events while preserving the state directory and backups; delete state
removes only the current workspace `.agentscope/` tree.

Source basis: Grok Build sandbox docs, ACP permission handling, and plugin trust
model in the local Grok docs.
