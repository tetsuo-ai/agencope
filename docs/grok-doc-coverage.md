# Grok Doc Coverage

This document tracks the local Grok sources that must map into AgentScope
surfaces, tests, and docs. The source snapshot is
`docs/grok-docs-inventory.json`. The executable matrix is
`docs/grok-feature-matrix.json`; `npm run check:grok-docs` verifies that every
source listed in `TODO.md` appears here, that every snapshot heading has a
matrix row, and that changed local docs are re-snapshotted before completion.

Local source availability may differ across machines. Missing local Grok docs
must be reported as compatibility/setup state, not ignored.

| Source | Coverage status |
| --- | --- |
| `~/.grok/README.md` | Required |
| `~/.grok/CHANGELOG.md` | Required |
| `~/.grok/docs/user-guide/01-getting-started.md` | Required |
| `~/.grok/docs/user-guide/02-authentication.md` | Required |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | Required |
| `~/.grok/docs/user-guide/04-slash-commands.md` | Required |
| `~/.grok/docs/user-guide/05-configuration.md` | Required |
| `~/.grok/docs/user-guide/06-theming.md` | Required |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | Required |
| `~/.grok/docs/user-guide/08-skills.md` | Required |
| `~/.grok/docs/user-guide/09-plugins.md` | Required |
| `~/.grok/docs/user-guide/10-hooks.md` | Required |
| `~/.grok/docs/user-guide/11-project-rules.md` | Required |
| `~/.grok/docs/user-guide/12-memory.md` | Required |
| `~/.grok/docs/user-guide/13-headless-mode.md` | Required |
| `~/.grok/docs/user-guide/14-agent-mode.md` | Required |
| `~/.grok/docs/user-guide/15-subagents.md` | Required |
| `~/.grok/docs/user-guide/16-sessions.md` | Required |
| `~/.grok/docs/user-guide/17-sandbox.md` | Required |
| `~/.grok/docs/user-guide/18-plan-mode.md` | Required |
| `~/.grok/docs/user-guide/19-background-tasks.md` | Required |
| `~/.grok/docs/user-guide/20-terminal-support.md` | Required |
| `~/.grok/hooks/README.md` | Required |
| `~/.grok/bundled/agents/general-purpose.md` | Required |
| `~/.grok/bundled/agents/explore.md` | Required |
| `~/.grok/bundled/agents/plan.md` | Required |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | Required |
