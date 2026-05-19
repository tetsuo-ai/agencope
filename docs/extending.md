# Extending AgentScope

AgentScope is meant to be forked. The extension API keeps custom panels and
prompt workflows away from ACP process plumbing.

## Check API Compatibility

Forks can inspect the current API version and negotiate capabilities before
registering extension surfaces.

```ts
import {
  getExtensionApiInfo,
  negotiateExtensionCapabilities
} from "../src/lib/extensions";

const api = getExtensionApiInfo();
const negotiated = negotiateExtensionCapabilities({
  id: "review-console",
  minApiVersion: 1,
  capabilities: ["panels", "timelineRenderers"]
});
```

Unsupported capabilities or future-only API versions fail closed with a
structured error. Duplicate registrations return a conflict result and keep the
existing registration. Deprecated panels, prompt templates, or timeline
renderers can expose replacement and removal metadata through
`getExtensionDeprecationWarnings()`.

## Add A Panel

The primary app surface is the cockpit shell:

- `RunTimeline` is the primary run activity surface.
- `InspectorRail` is the selected-event detail surface.
- `PromptDock` owns prompt entry and safety state.
- `EventLog` is the advanced/debug table, not the primary timeline.

Forks can keep the shell and replace individual panels as their product scope
gets more specific.
Registered panels render through `ExtensionPanelHost` and are contained by
per-panel error boundaries. Registered timeline renderers also render behind
inline boundaries, so a custom extension failure appears as a localized error
instead of blanking AgentScope.

```tsx
import { registerPanel } from "../src/lib/extensions";

function ReviewPanel() {
  return <section>Review workflow</section>;
}

registerPanel("review", "Review", ReviewPanel);
```

## Add A Command

Core command palette entries and discovered user-invocable skill entries live
in `src/lib/commandRegistry.ts`. Forks can register additional local commands
without changing the palette component.

```ts
import { registerCommandItem } from "../src/lib/commandRegistry";

registerCommandItem({
  id: "open-review",
  label: "Open review",
  description: "Open the review workflow",
  onRun: () => {
    window.dispatchEvent(new CustomEvent("agentscope:open-review"));
  }
});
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

## Add A Timeline Renderer

Custom timeline renderers consume normalized `AgentScopeEvent` objects, not raw
ACP payloads. Higher priority renderers sort first; `*` is a fallback renderer.

```tsx
import { registerTimelineRenderer, type TimelineRendererProps } from "../src/lib/extensions";

function ReviewTimelineItem({ event }: TimelineRendererProps) {
  return <article>{event.type}</article>;
}

registerTimelineRenderer({
  id: "review-tool",
  eventType: "tool_call",
  component: ReviewTimelineItem,
  priority: 20
});
```

## Connect MCP Tools

AgentScope discovers read-only MCP config from `AGENTSCOPE_MCP_SERVERS_JSON`,
user/project Claude-compatible JSON, project `.mcp.json`, global
`~/.grok/config.toml`, and project `.grok/config.toml`. The UI shows source,
transport, enabled state, timeout/OAuth metadata, tools, tool schema summaries,
resources, prompts, capabilities, and redacted env/header counts through the
browser validator in `src/lib/mcp.ts`. The ACP client sends only
Grok-compatible minimal stdio launch descriptors during `session/new`; UI-only
metadata and unsupported live-action state do not cross the ACP boundary. Keep
MCP actions allowlist-oriented; AgentScope ships visible fail-closed controls
for live enable/disable, status refresh, and tool execution until a fork
deliberately implements and tests that trust workflow.

## Add Config, Auth, Model, Or Theme Workflows

Use `/api/config-overview`, `src/lib/configOverview.ts`, and
`ConfigPanel.tsx` to render read-only Grok configuration metadata. The server
surface reports config precedence, effective settings, auth freshness without
credential contents, model catalog, project rule discovery order, `.grok/`
feature presence, themes, notifications, terminal support, and browser support
defaults. Keep model switching, theme switching, auth changes, and rule edits
fail-closed unless the fork adds a versioned backend contract, redaction,
confirmation/audit behavior, and tests.

## Add Headless Automation

Use `src/lib/headlessLab.ts` and `HeadlessLab.tsx` to offer safe `grok -p`
automation previews. Keep the workflow command-builder driven and pass
structured args, not arbitrary shell text, into backend runners. Preserve
copy-only/dry-run defaults, restrict browser-started runs to read-risk
`run-safe` requests in the configured workspace, keep yolo warnings and
explicit confirmation for write or execute-capable commands, surface nonzero
exits/timeouts, and preserve parsers for plain, JSON, and streaming-JSON
output.

## Add Skill, Subagent, Or Plugin Workflows

Use `/api/skills-agents`, `/api/skills-agents/skill-preview`,
`src/lib/skillsAgents.ts`, and `SubagentsPanel.tsx` to render skill, agent,
persona, and subagent task metadata. AgentScope discovers local, repo, user,
Claude-compatible, plugin, bundled, and extra skill locations; built-in/custom
agents; personas; and subagent settings without invoking skills or spawning
subagents. Skill content previews must stay opt-in, redacted, and bounded.
Keep `/skillify`, `/create-skill`, direct skill invocation, spawn, resume, and
worktree flows fail-closed unless the fork adds a versioned backend contract,
confirmation, audit logging, redaction, and tests.

Use `/api/hooks-plugins`, `src/lib/hooksPlugins.ts`, and
`HookPluginInspector.tsx` to render hook/plugin metadata and trust state.
AgentScope discovers global/project hooks, Claude-compatible settings hooks,
user/project/CLI/config plugin directories, installed plugins, and marketplace
sources without reading hook script bodies or running plugin code. Do not
execute, install, reload, remove, or trust hooks/plugins from the browser unless
you build a deliberate trust workflow with schema validation, redaction,
confirmation, audit logging, and tests.

## Add Memory Workflows

AgentScope only reads Grok memory metadata by default. The `/api/memory`
surface reports enablement sources, config settings, file stats, and session
summary counts without reading memory file bodies. Keep open, edit, delete,
import, and export workflows behind explicit trust controls with redaction,
confirmation, audit logging, and tests. The built-in open path is the bounded
redacted preview endpoint; edit and delete remain fail-closed until a safe trust
workflow exists.

## Add Observability Or Replay Workflows

Use `src/lib/observability.ts`, `EventLog.tsx`, and `/api/diagnostics` for
debugging surfaces. New exports should be schema-versioned, validated before
import, bounded, redacted by default, and explicit about whether raw payloads
are omitted or redacted. Keep replay viewers local/static unless a fork adds a
separate sharing threat model, user confirmation, redaction tests, and
unsupported-version handling.

## Add Performance Or Local Data Workflows

Use `src/lib/performance.ts` and `PerformanceDiagnosticsPanel.tsx` for shared
dashboard budgets, retention limits, render-strategy hints, and reliability
diagnostics. New cached, imported, exported, or replayed data shapes should
stay schema-versioned, bounded, redacted where needed, validated before
rendering, and deletable through an explicit local control.

## Swap Transport

The browser-facing transport is isolated in `src/lib/client.ts`. The ACP stdio
transport is isolated in `server/acp/JsonRpcStream.ts`. Forks can replace either
side while preserving `src/lib/events.ts`.
