# Demo And Screenshots

AgentScope ships a deterministic demo path for README screenshots, release
reviews, and local smoke checks. It uses the mock Grok bridge from the visual
test harness, fixed doctor output, fixed time, reduced motion, masked timestamps,
and committed Playwright baselines.

## Local Demo Script

Run the regular local app first:

```bash
npm install
npm run doctor
npm run dev
```

Open the Vite URL, usually `http://127.0.0.1:5173`, and submit this read-only
prompt in a disposable repository:

```text
Explore this repository, explain the architecture, and propose a refactor plan.
Do not edit files.
```

Before and after the demo prompt, verify the working tree is unchanged:

```bash
git status --short
```

The prompt wording is demo guidance only. Use Grok permission rules, tool
filtering, sandboxing, or AgentScope permission controls for enforcement.

## Deterministic Screenshot Script

Regenerate and compare the committed screenshot baselines with:

```bash
npm run test:visual
```

The visual harness in `tests/visual/app.visual.spec.ts` starts the mock bridge,
stubs `/api/doctor`, disables animations, masks timestamps and inspector time
metadata, and captures desktop, tablet, and mobile views. The committed assets
are:

- `tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-desktop-visual-desktop-linux.png`
- `tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-tablet-visual-tablet-linux.png`
- `tests/visual/app.visual.spec.ts-snapshots/cockpit-visual-mobile-visual-mobile-linux.png`
- `tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-desktop-visual-desktop-linux.png`
- `tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-tablet-visual-tablet-linux.png`
- `tests/visual/app.visual.spec.ts-snapshots/command-palette-visual-mobile-visual-mobile-linux.png`

These screenshots are safe to publish because they come from local fixtures and
mocked ACP events, not private prompts, private session logs, credentials, or
raw ACP payload capture.

## Release Review

For release checks, review the screenshots after `npm run test:visual`, confirm
they show only fixture data, and do not publish Playwright traces, coverage
artifacts, replay bundles, local workspace paths, or raw debug payloads unless
they have been intentionally redacted and reviewed.
