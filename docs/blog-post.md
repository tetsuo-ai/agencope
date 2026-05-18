# I built AgentScope: a starter kit for ACP-powered Grok Build agent apps

`grok agent stdio` is powerful, but raw JSON-RPC is not a product. AgentScope
turns the ACP stream into a forkable React + Node dashboard that developers can
customize for review consoles, audit dashboards, migration assistants, release
checklists, observability views, and evaluation harnesses.

## What ACP Gives You

- Sessions that can be created, loaded, and resumed.
- Streamed messages.
- Thought streams.
- Tool visibility.
- Plan updates.
- Permission/request handling.

## Architecture

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

The browser never owns the local process. The Node bridge owns Grok Build,
normalizes ACP updates, and streams AgentScope events to the UI.

## Live Demo

1. Start the app with `npm run dev`.
2. Connect to Grok Build through `grok agent stdio`.
3. Submit the read-only repo architecture prompt.
4. Watch the message stream, thought stream, tool timeline, and plan panel.
5. Inspect the normalized event log.
6. Confirm `git status --short` is clean after the demo.

## Why Fork It

- Build an internal review console.
- Build a security audit dashboard.
- Build a migration assistant.
- Build an agent observability tool.
- Build an evaluation harness.

## Safety Defaults

AgentScope binds locally, refuses non-localhost origins, does not use `--yolo`
by default, hides raw ACP payloads unless explicitly enabled, and blocks unknown
host requests by default.

## Links

- xAI launch: https://x.ai/news/grok-build-cli
- xAI docs overview: https://docs.x.ai/build/overview
- xAI headless/ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli
