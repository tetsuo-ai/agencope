# Extending AgentScope

AgentScope is meant to be forked. The extension API keeps custom panels and
prompt workflows away from ACP process plumbing.

## Add A Panel

The primary app surface is the cockpit shell:

- `RunTimeline` is the primary run activity surface.
- `InspectorRail` is the selected-event detail surface.
- `PromptDock` owns prompt entry and safety state.
- `EventLog` is the advanced/debug table, not the primary timeline.

Forks can keep the shell and replace individual panels as their product scope
gets more specific.

```tsx
import { registerPanel } from "../src/lib/extensions";

function ReviewPanel() {
  return <section>Review workflow</section>;
}

registerPanel("review", "Review", ReviewPanel);
```

## Add An Event Handler

```ts
import { registerEventHandler } from "../src/lib/extensions";

registerEventHandler("tool_call", (event) => {
  console.log(event);
});
```

## Add A Prompt Template

```ts
import { registerPromptTemplate } from "../src/lib/extensions";

registerPromptTemplate({
  id: "release",
  label: "Release checklist",
  readOnly: true,
  body: "Inspect this repo and produce a release checklist. Do not edit files."
});
```

## Connect MCP Tools

AgentScope starts with `mcpServers: []`. Add MCP servers through Grok Build
configuration and pass the session config through the ACP bridge once the server
is trusted. Keep secrets redacted and use allowlist-oriented UI for tools.

## Add Skill Or Plugin Workflows

Use the hook/plugin inspector pattern to render plugin metadata and trust state.
Do not execute, install, or trust plugins from the browser unless you build a
deliberate trust workflow.

## Swap Transport

The browser-facing transport is isolated in `src/lib/client.ts`. The ACP stdio
transport is isolated in `server/acp/JsonRpcStream.ts`. Forks can replace either
side while preserving `src/lib/events.ts`.
