# AgentScope Scope

AgentScope is the product name and the scope. It is not framed as a separate
minimal label.

## Core Dashboard

- Local Express + `ws` bridge.
- `grok agent stdio` ACP subprocess.
- Session create/load.
- Prompt submission.
- Browser reconnect with stable client identity and one-shot restore of the
  last safe browser-stored session when the server has no active session.
- Normalized events.
- Timeline-first cockpit shell.
- Center run timeline for submitted user prompts, assistant messages, thoughts,
  tools, plans, permissions, file changes, terminal tasks, background tasks,
  MCP calls, memory events, hooks, plugin events, session events, lifecycle
  events, raw-debug events, and errors.
- Responsive cockpit layout with desktop three panes, tablet collapsed icon
  rail plus inspector drawer, and mobile timeline-first ordering with a
  full-width inspector sheet and sticky prompt dock.
- Timeline search, category filters, follow-stream controls, selected-entry
  persistence, and scroll-anchor restoration.
- Right inspector rail for the selected timeline item, including audit
  metadata, related events, copy actions, redacted JSON, and raw-debug-gated
  payloads.
- Sticky prompt dock with templates, slash autocomplete, mode controls, safety
  profile, send, stop, retry, and plan-template actions.
- Command palette.
- Prompt slash-command suggestions and local command routing for supported
  AgentScope commands.
- Message stream.
- Thought stream.
- Tool timeline.
- Task queue panel for terminal, background, scheduler, and task events.
- Plan panel.
- Event log.
- Safety banner.

## Control Surfaces

- Permission panel with fail-closed defaults.
- MCP explorer with redacted config and allowlist guidance.
- Sessions and workspace panel.
- Validated local-state refresh/delete controls and bounded recent-session load
  actions.
- Explicit worktree flows.
- Memory browser.
- Hook/plugin inspector.
- Skills, agents, personas, and subagent task inspector.
- Config overview for read-only Grok config, auth, model, rules, theme,
  notification, terminal, and browser-support metadata.
- Headless Lab for structured `grok -p` copy/dry-run automation previews,
  read-risk `run-safe` execution, output parsing examples, session ID
  extraction, tool filters, permission rules, and yolo warnings.
- Observability and export controls for searchable normalized event metadata,
  navigable and copyable log rows, raw-debug-gated details, redacted Markdown
  transcripts, schema-versioned JSON replay bundles, local static replay HTML,
  and replay import validation.
- Confirmed destructive controls for rewind, kill task, clear run, discard,
  worktree apply/remove, memory delete, plugin uninstall, and hook remove, with
  restore affordances for reversible browser-only drafts.
- Performance diagnostics for shared retention limits, render-strategy hints,
  event-memory estimates, local/browser state counters, reliability counters,
  diagnostics refresh, and browser-state reset.
- Optional DAD panel/example.

## Stable Fork Points

- `src/lib/events.ts` for normalized events.
- `src/lib/observability.ts` for diagnostics, transcript, export, replay, and
  event-log helpers.
- `src/lib/performance.ts` for dashboard budgets, retention limits,
  render-strategy hints, and reliability/local-data snapshots.
- `server/acp/*` for ACP lifecycle and transport.
- `src/lib/extensions.tsx` for panels, event handlers, and prompt templates.
- `examples/prompts/*` for workflow prompts.

## Example Forks

- Code review console.
- Security audit dashboard.
- Migration assistant.
- Release checklist agent.
