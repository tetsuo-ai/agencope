# Governance

AgentScope is a local-first open-source reference app for Grok Build ACP apps.
Governance should keep the project forkable, conservative about local process
access, and clear about what support the maintainers can and cannot provide.

## Maintainer Responsibilities

Maintainers own:

- Keeping `TODO.md`, `AGENTS.md`, README, docs, package scripts, and CI aligned.
- Requiring the deterministic validation gate before releases and substantial
  behavior changes.
- Reviewing changes that expand local process, filesystem, network, MCP,
  permission, hook, plugin, memory, or export behavior with the safety model in
  mind.
- Preserving the MIT license, npm/Node 20 LTS toolchain, local-only defaults,
  and no-`--yolo` default.
- Rejecting public artifacts that include private prompts, local paths,
  credentials, raw debug payloads, private session logs, screenshots, replay
  bundles, traces, or coverage output that has not been reviewed for sensitive
  data.

Maintainers should prefer small, reviewable changes that map to `TODO.md` rows.
If Grok changes an ACP behavior or documented feature, update the Grok feature
matrix, contract notes, docs, and tests in the same change that adapts the app.

## Issue Triage

Triage incoming issues into one of these categories:

| Category | Handling |
| --- | --- |
| Setup or install | Ask for redacted `npm run doctor` output and OS/Node/npm/Grok versions. |
| Runtime or ACP bridge | Ask for redacted steps, whether mock Grok or real Grok was used, and the failing validation command. |
| UI or accessibility | Ask for viewport, browser, reduced-motion/forced-colors state, screenshots only after redaction, and the relevant Playwright project when possible. |
| Docs or forkability | Link the stale file, expected behavior, and the corresponding `TODO.md` row or docs contract claim. |
| Security or privacy | Move out of public issue flow and use the private security reporting path in `SECURITY.md`. |
| Unsupported product scope | Close or redirect when the request asks AgentScope to become cloud multi-user auth, a remote Grok host, a full IDE, a destructive file manager, or a replacement Grok TUI unless `TODO.md` is intentionally updated first. |

For issues with missing reproduction details, request the smallest redacted
fixture or command output that proves the behavior. Do not ask users to attach
raw ACP payloads, `.grok` credential files, private session logs, unreviewed
Playwright traces, or screenshots that show private code, prompts, paths, or
tokens.

## Support Boundaries

AgentScope maintainers can support:

- The local AgentScope bridge, browser UI, validation scripts, docs, examples,
  and project templates.
- Compatibility with documented Grok Build and ACP behavior that is available
  to the local development environment.
- Safe fork guidance for local developer tools built from this reference app.

AgentScope maintainers do not provide:

- Emergency operations support for production systems built from forks.
- Review of private repositories, private prompts, raw session logs, or
  credential-bearing configuration.
- Cloud hosting, multi-user auth, remote process access, or managed Grok
  infrastructure.
- Guarantees that read-only prompt wording prevents Grok tool writes. Users
  need permission rules, tool filters, sandboxing, or equivalent controls for
  enforcement.

## Release Ownership

Release owners are responsible for:

- Running the full checklist in `docs/release.md`, including `npm run
  test:all`, `npm run test:real-grok` when available, and `npm audit
  --omit=dev`.
- Confirming `TODO.md` checked rows still have implementation, tests, docs,
  documented edge cases, category-specific manual verification notes, and
  contract coverage.
- Confirming README, `docs/release.md`, `CHANGELOG.md`, issue templates,
  package scripts, CI, and compatibility notes describe the release accurately.
- Reviewing deterministic screenshots, demo assets, replay fixtures, traces,
  and logs for sensitive data before publication.
- Publishing source, changelog, release notes, compatibility notes, migration
  notes, known gaps, and rollback guidance. Do not publish local diagnostics,
  raw debug payloads, coverage HTML, traces, replay bundles, or private logs by
  default.

## Data Users Should Never Share

Users and maintainers should never share the following in public issues, pull
requests, screenshots, demo assets, or release artifacts:

- Tokens, API keys, cookies, authorization headers, OAuth material, or private
  Grok credential files such as `~/.grok/auth.json` and
  `~/.grok/mcp_credentials.json`.
- Raw ACP payloads, raw debug logs, private session logs, replay bundles,
  Playwright traces, coverage HTML, or static replay exports unless reviewed
  and intentionally redacted.
- Private prompts, model responses, tool arguments/results, command output,
  memory previews, hook commands, plugin URLs, MCP headers, or env values that
  may contain secrets.
- Sensitive local paths, repository names, branch names, usernames, hostnames,
  file contents, or screenshots that reveal private source code or workspace
  structure.

When in doubt, replace the value with a short placeholder such as
`<redacted-token>`, `<redacted-path>`, or `<private-session-id>` and describe
the shape of the data instead of posting the data itself.
