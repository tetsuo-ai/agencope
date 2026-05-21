# E2E Coverage

AgenCope requires 100% end-to-end user-flow coverage before any user-facing
TODO row can be called complete.

The executable source is `docs/e2e-coverage-matrix.json`. Each TODO section is
classified as either:

- `userFacing: true`, requiring Playwright projects, viewport coverage,
  coverage types, test files, and manual verification.
- `userFacing: false`, requiring an explicit non-browser contract test and
  manual verification.

Run the gate with:

```bash
npm run check:e2e-coverage
```

Category-specific gates are also available through:

```bash
npm run test:a11y
npm run test:visual
npm run test:performance
npm run test:security
```

`npm run test:a11y` also runs the Chromium smoke flow with accessibility
assertions for semantic landmarks, accessible form/button names, icon-button
tooltip labels, visible focus outlines, native keyboard activation for every
click action, command-palette modal focus looping, Event Log row navigation and
copy actions, unique session action names, live status, and
text risk labels that do not depend on color alone, plus reduced-motion mode
with disabled spinner animations. It also checks WCAG AA contrast ratios for
core text, muted text, buttons, badges, and risk labels in dark and light
themes, plus visual accessibility CSS coverage for forced-colors mode,
coarse-pointer touch targets, reduced transparency, zoom-equivalent reflow, and
readable wrapping code blocks on small screens.

`npm run test:visual` runs deterministic Playwright screenshot regression
coverage through `playwright.visual.config.ts`. The visual gate starts the mock
Grok bridge, fixes the workspace to `/tmp`, stubs setup-doctor output, and
compares committed cockpit and command-palette screenshots for desktop, tablet,
and mobile projects. The smoke suite also renders every typed Setup Doctor check
ID from `DOCTOR_CHECK_IDS` through the browser panel.

The smoke flow also checks visual-system invariants that are easier to assert
directly than compare by pixels, including the 8px maximum radius for cards and
panels, the required semantic CSS tokens for surfaces, text, status, and risk
colors, and semantic hue roles for electric-purple live/streaming, green
read/safe, warm-orange caution/write, red destructive/blocked, and violet
unknown/system states.
It verifies the app shell is a neutral dark cockpit instead of a brown panel
grid by checking responsive cockpit columns and surface background hue/lightness.
Light-theme coverage verifies GrokDay/light theme metadata maps onto the shell
and that the same surfaces invert to readable light backgrounds with dark text.
It also enforces visual-discipline bounds for 1px borders, dense core spacing,
restrained shadow blur, heading hierarchy, and absence of decorative gradient,
blob, or orb CSS.
The same smoke flow verifies required `lucide-react` icon roles for tools,
plans, permissions, sessions, memory, MCP, terminal, plugins, hooks, sandbox,
errors, search, copy, stop, retry, settings, and export.
It also checks font semantics so code, commands, paths, JSON, logs, keyboard
shortcuts, and tool output use monospace while headings, buttons, body copy, and
assistant prose streams remain sans-serif.
Syntax style coverage verifies distinct token colors for keywords, properties,
numbers, strings, comments, and distinct diff add/remove/context treatments.
Interactive state coverage checks visible focus rings, hover border changes,
selected timeline styling, disabled affordances, loading text/spinners, empty
states, and error states.

`npm run check:e2e-coverage` also enforces named workflow and state coverage for
the Testing Contract section. The matrix must map first run, setup doctor,
connect/reconnect, session create/load/replay/browser flows, prompt send,
streaming, stop, retry, command palette, slash commands, filters/search,
inspector, permissions, raw-debug off/on, MCP, memory, hooks/plugins, DAD,
import/export, settings, local-state clear, error recovery, unsupported
requests, and safe demo mode. It also requires coverage for loading, empty,
success, running, disconnected, reconnecting, error, permission denied,
unsupported, redacted, raw-debug disabled/enabled, degraded capability, and
recovery states.
Compact-density coverage verifies persisted browser density and Grok compact-mode
metadata both map onto the cockpit shell, and the smoke flow asserts the compact
shell reduces panel spacing and control height from the comfortable baseline.
Print/export coverage verifies the app stylesheet defines print rules for
Markdown transcripts, transcript exports, JSON previews, static replay views,
and page-break-safe event surfaces, while unit coverage asserts copied static
replay HTML carries local transcript and print styles.

The matrix is intentionally stricter than the current UI. It records the
coverage each shipped user-facing TODO row must have before the row can be
checked off.

Current shipped user-facing metadata panels and labs, including MCP, memory,
hooks/plugins, skills/subagents, config overview, Headless Lab, Event Log
export/replay controls, and Performance diagnostics, add focused non-Playwright
tests for browser schema rejection, loading/error/empty/success states,
redaction, MCP `search_tool` and `use_tool` timeline/inspector rendering,
tool card modes, file/diff/git/apply-patch metadata, command output inspector
tabs, background output polling, confirmed kill/scheduler controls,
monitor/volume-stop/loop/scheduler runtime activity, replay-bundle import into
the timeline, navigable/copyable Event Log rows, command-palette focus traps,
unique session load/replay action names, retention limits, local-data reset,
Headless Lab safe-run success and fail-closed unsafe run controls, then keep the
full smoke suite mapped for desktop, tablet, and mobile end-to-end coverage.

Security/privacy rows are non-user-facing contract coverage until a dedicated
browser security workflow exists. The current evidence is the integration
WebSocket/origin gate plus frontend/server tests for `Content-Security-Policy`
headers, payload limits, replay import validation, raw-debug redaction, and
`safety_audit` events. The redaction surface contract also checks normalized
events, raw payloads, tool arguments/results, command output, MCP config, auth
state, memory metadata, exports, screenshots, logs, errors, and deterministic
fixtures for secret-looking values.

The deterministic mock Grok fixture contract keeps the replay fixture
exhaustive for every normalized event type and keeps every fake Grok behavior
and error mode mapped to tests before a testing row can be checked off.
The real Grok smoke contract keeps the live `npm run test:real-grok` script
mapped to setup, prompt, permission handling, session load, reconnect, MCP
status, memory disabled/enabled probes, and unsupported-request fail-closed
checks.
