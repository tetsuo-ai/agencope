# Release

## Versioning

Use semantic versioning once tagged releases begin.

## Release Checklist

- [ ] `npm ci`
- [ ] `npm run typecheck`
- [ ] `npm run test`
- [ ] `npm run build`
- [ ] `npm run test:smoke`
- [ ] Fresh clone quick start works.
- [ ] Safe demo prompt runs.
- [ ] `git status --short` is clean after the demo prompt.
- [ ] README and docs reflect current behavior.
- [ ] CHANGELOG has a release section.
- [ ] Security notes are reviewed.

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
