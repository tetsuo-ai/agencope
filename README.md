# AgentScope

AgentScope is a starter kit for building ACP-powered Grok Build agent apps.

It is a free and open-source React + Node reference app for embedding Grok
Build through `grok agent stdio`, streaming ACP activity into a browser UI, and
forking the pieces into custom agent products.

## What You Can Build

- Internal code review consoles.
- Security audit dashboards.
- Migration and refactor assistants.
- Release checklist agents.
- Repo exploration UIs.
- Custom IDE sidebar prototypes.
- Agent observability viewers.
- Evaluation harnesses for repo-based prompts.
- Grok Build plugin demo shells.

## Architecture

```text
Browser React UI
  WebSocket
Node bridge server
  JSON-RPC over stdio
grok agent stdio
```

The browser never owns the local stdio process. The Node bridge starts Grok,
tracks ACP sessions, normalizes streamed events, and forwards only AgentScope's
local API to the UI.

## Quick Start

Requirements:

- Node 20 LTS.
- npm.
- Grok Build installed and authenticated locally.

```bash
npm install
npm run dev
```

The Vite UI normally runs on `127.0.0.1:5173`. The bridge server runs on
`127.0.0.1:5179`. If `5173` is busy, Vite may choose the next available
localhost port; the backend accepts localhost browser origins only.

In development, the browser connects directly to `ws://127.0.0.1:5179/ws` to
avoid noisy WebSocket proxy shutdown errors from Vite. If you change
`AGENTSCOPE_PORT`, set `VITE_AGENTSCOPE_WS_URL` as well.

Useful environment variables:

```bash
AGENTSCOPE_WORKSPACE=/path/to/repo
AGENTSCOPE_GROK_BIN=grok
AGENTSCOPE_GROK_ARGS="agent stdio"
AGENTSCOPE_SESSION_ID=
AGENTSCOPE_DEBUG_RAW=0
VITE_AGENTSCOPE_WS_URL=ws://127.0.0.1:5179/ws
```

## Safety Model

AgentScope starts a local Grok process that may have filesystem and terminal
capabilities through Grok itself. The app is local-only by default, does not use
`--yolo` by default, keeps raw ACP payloads disabled unless
`AGENTSCOPE_DEBUG_RAW=1`, and fails closed on unsupported ACP permission/request
messages.

For first runs, use a disposable repo or a read-only prompt:

```text
Explore this repository, explain the architecture, and propose a refactor plan.
Do not edit files.
```

That prompt is guidance, not hard enforcement. True enforcement needs Grok
permission rules, tool filtering, sandboxing, or AgentScope's permission control
surface.

## Fork Points

- Backend: `server/config.ts`, `server/acp/*`, and `server/routes/*`.
- Event model: `src/lib/events.ts` and `server/acp/normalizeUpdate.ts`.
- React panels: `src/components/*`.
- Extension API: panel, event handler, and prompt template registration.
- Prompt workflows: `examples/prompts/*`.

## Docs

- [Architecture](docs/architecture.md)
- [ACP event map](docs/acp-event-map.md)
- [Extending](docs/extending.md)
- [Safety](docs/safety.md)
- [Scope](docs/scope.md)
- [Forking](docs/forking.md)
- [Release](docs/release.md)
- [Blog/post draft](docs/blog-post.md)

## Official Grok Build Links

- xAI launch post: https://x.ai/news/grok-build-cli
- xAI Build overview: https://docs.x.ai/build/overview
- xAI Headless and ACP docs: https://docs.x.ai/build/cli/headless-scripting
- Grok Build landing page: https://x.ai/cli

## Validation

```bash
npm run typecheck
npm run test
npm run build
npm run test:smoke
```

Smoke tests require local browser dependencies. Live Grok checks require Grok
Build on `PATH`; unit tests use fixtures and mocks where local integrations are
not reliable.
