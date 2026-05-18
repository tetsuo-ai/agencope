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
