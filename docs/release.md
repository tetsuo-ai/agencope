# Release

## Versioning

Use semantic versioning once tagged releases begin. Until the first tag,
`package.json` stays at `0.0.0` and health/UI release metadata should still
report the package version exactly.

Release branches and tags:

- Work locally on `main` for this repository's agent workflow.
- Tag public releases as `vMAJOR.MINOR.PATCH`.
- Keep rollback guidance in the release notes for any schema, event, or command
  behavior change.
- Do not publish coverage, Playwright traces, raw-debug logs, replay bundles, or
  screenshots unless they have been reviewed for secrets.

## Compatibility Matrix

| Surface | Policy |
| --- | --- |
| AgentScope version | Package version from `package.json`, surfaced through health and cockpit release metadata |
| Grok Build version | `grok --version` and `grok agent stdio` startup checked by `npm run doctor` and `npm run test:real-grok` |
| ACP protocol | Protocol `1` expected; incompatible versions remain visible in setup diagnostics and state metadata |
| Node | Node 20 LTS or newer |
| Package manager | npm |
| Browser targets | Desktop Chromium and Mobile Chrome smoke coverage |
| Supported OS families | Linux, macOS, and Windows-style path handling through Node path/platform diagnostics; unsupported sandbox/platform states remain visible |
| Event schemas | Versioned AgentScope/WebSocket/replay/local-state/browser-storage schemas with fail-closed unsupported versions |

Health output and the cockpit header must display AgentScope version, build
mode, raw-debug state, ACP protocol version, and Grok ACP server version before
release.

## Release Checklist

- [ ] `npm ci`
- [ ] `npm run check:validation`
- [ ] `npm run check:grok-docs`
- [ ] `npm run check:todo`
- [ ] `npm run check:e2e-coverage`
- [ ] `npm run check:surface-states`
- [ ] `npm run check:schemas`
- [ ] `npm run check:docs`
- [ ] `npm run doctor`
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] `npm run test:coverage`
- [ ] `npm run test:integration`
- [ ] `npm run test:a11y`
- [ ] `npm run test:visual`
- [ ] `npm run test:performance`
- [ ] `npm run test:security`
- [ ] `npm run test:e2e`
- [ ] `npm run test:e2e:raw`
- [ ] `npm run build`
- [ ] `npm run test:all`
- [ ] `npm run test:real-grok`
- [ ] `npm audit --omit=dev`
- [ ] Fresh clone quick start works.
- [ ] Safe demo prompt runs.
- [ ] `git status --short` is clean after the demo prompt.
- [ ] Health output and cockpit header show AgentScope version, build mode,
  raw-debug state, ACP protocol version, and Grok ACP server version.
- [ ] Deterministic screenshots have been regenerated or reviewed for secrets.
- [ ] README and docs reflect current behavior.
- [ ] CHANGELOG has a release section.
- [ ] GitHub release notes summarize user-facing changes, compatibility notes,
  migration notes, known gaps, and rollback guidance.
- [ ] Post-release verification confirms the published tag, GitHub release
  notes, fresh clone quick start, and safe demo prompt.
- [ ] Security notes are reviewed.

`npm run check:docs` validates public docs, templates, package scripts, CI, and
`AGENTS.md` for required files, package-script references, local path
references, env-var docs, safety claims, and AgentScope event names.

## Artifacts

Do not publish local-only artifacts by default. Static build output from
`dist/`, coverage HTML, Playwright traces, screenshots, static replay HTML,
replay bundles, raw-debug panels, and diagnostics can contain prompts, paths,
session IDs, tool output, and redacted but still sensitive context. Public
release artifacts should be limited to source, package metadata, changelog,
release notes, and intentionally reviewed screenshots or demos.

## Fork Upgrades

Forks should treat `src/lib/events.ts`, `src/lib/observability.ts`,
`src/lib/extensions.tsx`, local-state/browser-storage schemas, and package
scripts as compatibility surfaces. Breaking changes need changelog entries,
migration notes, schema handling, a deprecation window when practical, and a
rollback path.

## Dependency Governance

Update React, Vite, Express, `ws`, Playwright, Vitest, TypeScript, and Grok
compatibility in small batches. For every dependency update:

- Run the full release checklist, `npm audit --omit=dev`, and a real Grok
  smoke when available.
- Triage audit findings before release; document accepted risk or update the
  affected package.
- Review package licenses before adding new dependencies.
- Check stale dependencies and prefer focused updates over broad churn.
- Treat security updates as priority maintenance and keep lockfile changes
  paired with the corresponding `package.json` change.
- Use `npm ci` in CI and release validation to verify lockfile integrity.

## Tagging

```bash
git tag v0.1.0
git push origin v0.1.0
```

This repository's local agent workflow commits directly to `main`; external
contributors may still use fork branches and pull requests.

## Changelog

Move entries from `## Unreleased` into the release version section before
tagging.
