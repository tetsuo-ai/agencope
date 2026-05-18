# Forking

AgentScope is designed to be forked into custom Grok Build agent apps.

## Rename The App

Update:

- `package.json`
- README title and description
- UI copy in `src/components/SessionHeader.tsx`
- Any deployment or release metadata you add

## Add Prompt Templates

Add Markdown prompts under `examples/prompts/` and register UI templates through
`src/lib/promptTemplates.ts` or `registerPromptTemplate`.

## Fork Recipes

### Code Review Console

- Start from `examples/prompts/code-review-readonly.md`.
- Add a review panel with `registerPanel` and keep findings tied to
  normalized `tool_call`, `agent_message_chunk`, and `plan_updated` events.
- Keep write, format, and branch actions fail-closed unless the fork adds
  explicit permission, confirmation, and audit handling.

### Migration Assistant

- Start from `examples/prompts/migration-plan-readonly.md`.
- Add timeline renderers for plan and tool events so migration phases, risks,
  rollback points, and test gates stay visible.
- Keep generated migration scripts copy-only until a backend execution contract
  is tested.

### Security Audit Dashboard

- Start from `examples/prompts/security-audit-readonly.md`.
- Add panels for findings, affected files, and evidence while keeping raw ACP
  payloads gated behind `AGENTSCOPE_DEBUG_RAW=1`.
- Do not store secrets, raw logs, or screenshots without adding a matching
  threat-model update.

### Release Checklist Agent

- Start from `examples/prompts/release-checklist.md`.
- Reuse `docs/release.md` validation steps and surface missing checks through
  normalized plan and tool events.
- Keep tagging, publishing, and artifact upload workflows outside the browser
  unless the fork adds explicit release ownership controls.

### Plugin Demo Shell

- Use `HookPluginInspector`, `McpExplorer`, and `SubagentsPanel` as read-only
  metadata surfaces for plugin capabilities.
- Keep plugin install, update, trust, reload, and uninstall controls
  fail-closed until the fork adds a signed/trusted plugin workflow with tests.

## Add Panels

Add React components under `src/components/` and register them through
`registerPanel`. Keep custom panels consuming normalized events instead of raw
ACP payloads.

## Replace The Backend Bridge

The ACP process boundary is in `server/acp/`. Keep the browser contract in
`src/lib/events.ts` stable so UI panels continue to work.

## Keep Upstream Mergeable

- Avoid broad formatting-only rewrites.
- Keep custom workflows in new panels, prompt templates, and event handlers.
- Document any changed safety defaults.
