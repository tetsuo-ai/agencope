# Contributing

Thanks for helping improve AgentScope.

## Local Setup

```bash
nvm use
npm install
npm run dev
```

Use Node 20 LTS and npm.

## Workflow

For this local repository, coding agents work directly on `main` and commit
completed work locally to `main`. Do not create branches or worktrees in this
repo unless a human explicitly asks for a one-off recovery or inspection task.

External contributors may use normal fork branches when opening pull requests.

## Tests

Before committing code, run the full deterministic validation gate:

```bash
npm run test:all
```

For ACP bridge, runtime, WebSocket, or release-readiness changes, also run:

```bash
npm run test:real-grok
```

## Pull Requests

Pull requests should include:

- A concise summary.
- Test results.
- Screenshots or video for UI changes.
- Safety notes if the change expands local process, filesystem, network, MCP,
  or permission behavior.

Do not include secrets, private file paths, raw ACP payloads, or private session
logs in issues or pull requests.
