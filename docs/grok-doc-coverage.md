# Grok Doc Coverage

This document tracks the local Grok sources that must map into AgentScope
surfaces, tests, and docs. The source snapshot is
`docs/grok-docs-inventory.json`. The executable matrix is
`docs/grok-feature-matrix.json`; `npm run check:grok-docs` verifies that every
source listed in `TODO.md` appears here and that every snapshot heading has a
matrix row. `npm run check:grok-docs:snapshot` reruns the inventory in
non-mutating mode in CI and fails when committed snapshot artifacts are stale.

Local source availability may differ across machines. Missing local Grok docs
must be reported as compatibility/setup state, not ignored.

## Updating The Matrix

When local Grok docs change, run:

```bash
npm run snapshot:grok-docs
npm run check:grok-docs
npm run check:grok-docs:snapshot
```

Review `docs/grok-docs-inventory.json` for source availability, line counts,
and hashes. Review `docs/grok-feature-matrix.json` for each new heading's
AgentScope behavior, UI surface, server surface, tests, docs, status, and
notes before marking related TODO rows complete. Missing local docs must remain
visible as source availability metadata instead of being removed from the
matrix.

## Source Availability

| Source | Available | Lines | Hash | Coverage status |
| --- | --- | ---: | --- | --- |
| `~/.grok/README.md` | yes | 2581 | `6c22a0f9ee21138f13d895ed08b46134abc46a717267c46a818ff5f229c74759` | Required |
| `~/.grok/CHANGELOG.md` | yes | 10 | `d94b863512b62b6d137190f86da63fffc6be5dfa503dffe96151f12b323f085c` | Required |
| `~/.grok/docs/user-guide/01-getting-started.md` | yes | 232 | `76c144c936ddb5a10188b94f05b81a000730e09eb6fcc1fd8e0bb307e62db1ae` | Required |
| `~/.grok/docs/user-guide/02-authentication.md` | yes | 279 | `a6742eacdd128e0539d28403ab18cd6645555d1d112bfb9c0e193bc10632a22f` | Required |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | yes | 207 | `62ab2ca026203bb250316fe686d61076fa4ca73c561216f910917a4f3a76b399` | Required |
| `~/.grok/docs/user-guide/04-slash-commands.md` | yes | 330 | `620862a3e364722aa14dcd3d40d2c03c2db74619fc644dac0df71b9a8bd4d34f` | Required |
| `~/.grok/docs/user-guide/05-configuration.md` | yes | 589 | `c06484213663ff56ae79bf94b01c032d7e814cc097112e3b84bbeb74458cbd17` | Required |
| `~/.grok/docs/user-guide/06-theming.md` | yes | 296 | `b74714fba1d00c02163227300b57dd5d604a549c3955b6f6d7cb2ccc6007a788` | Required |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | yes | 291 | `c65fc946ec6ccf14d0d8ca3b64c800e4bae176dc463d7fca51123e25cad9564d` | Required |
| `~/.grok/docs/user-guide/08-skills.md` | yes | 205 | `3a4b4ad8e386223d4e9b72ec57a6f2378adb2773023c0a2867075f478b779078` | Required |
| `~/.grok/docs/user-guide/09-plugins.md` | yes | 193 | `1adc376cafece4866a485c9c878e01c7923879d4b84103a3bf11862f650fd21f` | Required |
| `~/.grok/docs/user-guide/10-hooks.md` | yes | 302 | `61e83b04a1d11383b5418d255a372b92354fcb0eb7f2368472a68c8be36604e4` | Required |
| `~/.grok/docs/user-guide/11-project-rules.md` | yes | 214 | `5cbdfe4d629ee048d2b13f9b58baae100a92601c3a136825c3fc83791fea1a9d` | Required |
| `~/.grok/docs/user-guide/12-memory.md` | yes | 469 | `155054fc83cc613a3ad784cec959f9b2c9de9237695938aaef2e2e373e1d6974` | Required |
| `~/.grok/docs/user-guide/13-headless-mode.md` | yes | 408 | `7fde121996c25b6dab008778feab510da94f1d8771c8387b9349b6f8cf872126` | Required |
| `~/.grok/docs/user-guide/14-agent-mode.md` | yes | 275 | `cf3e67c0a9b0ce42a93e57650305490e47699c005058e51e42270c0ac1640fad` | Required |
| `~/.grok/docs/user-guide/15-subagents.md` | yes | 216 | `c7f17d8ac8146e42407bb0b71a0214fad652c843fddc9011b21331c0209f5eee` | Required |
| `~/.grok/docs/user-guide/16-sessions.md` | yes | 284 | `e4f31aa3a2cb4a2f07c66d96a8bede1cda9c97a7fb4b31c3052954f4ded3a89f` | Required |
| `~/.grok/docs/user-guide/17-sandbox.md` | yes | 170 | `e6b7be89d9285842f3c4ddbf3ef06a0e190fc0f359c70f55a5aa13394ba37803` | Required |
| `~/.grok/docs/user-guide/18-plan-mode.md` | yes | 168 | `fce047c55cccf5bcff77135acf4997b6c0b8a5fd848d18f00bb65d8633a170d9` | Required |
| `~/.grok/docs/user-guide/19-background-tasks.md` | yes | 227 | `eccf863badf2aa79386a3a2958461f15344c16b6236891f48debde80164c4c4e` | Required |
| `~/.grok/docs/user-guide/20-terminal-support.md` | yes | 135 | `f73a70f3a2809715f9c2e728cf2a761536744bc22082789d8c74dbebb0247838` | Required |
| `~/.grok/hooks/README.md` | yes | 51 | `03c634dd8ae78e0ac8150e04606507e45558780dab36a84206b1967c62e6e71c` | Required |
| `~/.grok/bundled/agents/general-purpose.md` | yes | 40 | `e8094f1d6c0f5092b2b773182b9d4fde1621f4c8206a39d377881a2dd0f81304` | Required |
| `~/.grok/bundled/agents/explore.md` | yes | 41 | `81099dcd53ee3b1d1365fb88030e58498f2c46e8058771f289f09a2704fbaf8f` | Required |
| `~/.grok/bundled/agents/plan.md` | yes | 32 | `d0ed9a8b1e0f4d5221191b12d1cb720788b0789ddec93624b6e6fab506ccd004` | Required |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | yes | 314 | `5e786a65011f0f5bb208ea7da1c7e4408d808b3bd83217b3d7852311cfaf06eb` | Required |

## Heading Coverage

| Source | Heading ID | Line | Heading | Matrix status | Tests | Docs |
| --- | --- | ---: | --- | --- | --- | --- |
| `~/.grok/README.md` | `6ca5f9f4a91b` | 1 | Grok | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e1cc7ccad1a8` | 7 | Quick Start | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b4a4ed17b37c` | 10 | Install | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1184fa5795e6` | 13 | Interactive TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `800b5737418a` | 16 | Headless (for scripts/automation) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `931fa82fc57f` | 19 | Agent mode (for IDE/app integration) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ce23c15d03f1` | 23 | Contents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `415be0859bb0` | 58 | Installation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5614141ae8f2` | 61 | Install latest stable | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5ea924d1e264` | 64 | Install a specific version | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `42cf2479a2b2` | 82 | Authentication | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8874f644cf37` | 84 | Browser Login (Default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `cfa3ecc1c0ea` | 94 | Re-authenticate | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1658ddffa580` | 102 | API Key | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1781ee37c7e0` | 113 | OIDC (Customer SSO) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `eed2a07a2d5d` | 125 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e033253bf02d` | 132 | Or via environment variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `617cacfd366a` | 151 | External Auth Provider | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b8d13bdd6d93` | 157 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b9b1b0cdec3f` | 175 | The stdout / stderr Contract | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `bde21de27341` | 186 | stdout Token Format | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `caf08ed5a0ca` | 202 | Minimal Example | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `413db69bd6b8` | 206 | Print login URL / status to stderr (user sees this) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `cbf788b17bab` | 210 | ... do the auth flow, get a token ... | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `de1ae5df8231` | 212 | Print ONLY the token to stdout (Grok captures this) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ee55e6c7da12` | 216 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d4f50692f67f` | 219 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b86b64916c2d` | 227 | Or via environment variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ec1efe1cbcc3` | 241 | Example: Device Code Flow Provider | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d8e04327cb96` | 245 | 1. Request device code from your IdP | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `fa69e58a3e95` | 251 | 2. Show login URL to user (stderr — user sees this in their terminal) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4ab3fc12d341` | 254 | 3. Poll until user approves | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `2ad39cfbad05` | 263 | 4. Print token to stdout — JSON format enables auto-refresh | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9bddd5dac1a9` | 267 | Example: Auth Binary with Refresh Support | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `15c0c30ab399` | 293 | Automatic Credential Refresh | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `3d8c6502ed0e` | 308 | Grok refreshes tokens 5 minutes before expiry by default. | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4f9b67277bf0` | 309 | Set to 0 to only refresh on 401. Set higher for very short-lived tokens. | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `91f7a7610392` | 318 | Troubleshooting Auth | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f9bd4298573d` | 337 | Using auth.json for API Access | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `749761f1d3ad` | 374 | Interactive TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6267b0562aab` | 378 | Launch | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a02af454fce9` | 384 | Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d9b19c5c3340` | 403 | Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5c85e3335c5e` | 406 | Start in a specific project | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `dfe3c12507be` | 409 | Start with an initial task | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `28c927a881be` | 412 | Add project-specific rules | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ac56b429de40` | 415 | Auto-approve mode for trusted tasks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `08698a67e0a7` | 419 | Keyboard Shortcuts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `842a647934f3` | 436 | Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `942ffecf0e63` | 460 | Example usage in TUI: | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8235a93a1aec` | 467 | Features | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a078ebeaaa7a` | 476 | File References (`@`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `36099091f3c0` | 500 | Headless Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8c22a65dfd26` | 511 | Basic Usage | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `dd61436359dd` | 517 | Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `aae4c323001a` | 538 | Tool Filtering (`--tools` / `--disallowed-tools`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5b9c7197a702` | 557 | Only allow read-only tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b27ab29da83c` | 560 | Remove web access and file editing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `158ede124242` | 563 | Remove shell access | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `541296739b5c` | 576 | Allow tools but prevent the agent from spawning any subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0060c355a419` | 579 | Block only the explore subagent | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `407591df82b9` | 587 | Permission Rules (`--allow` / `--deny`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6e1fb9a5260c` | 606 | Deny all shell commands matching "rm*" | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f2ffbd6a7d86` | 609 | Allow npm commands, deny everything else dangerous | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `78aae4b4e2e3` | 612 | Deny edits outside src/ | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0675628d9c0b` | 615 | Allow all bash commands (auto-approve without prompting) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0e2a873338c0` | 618 | Combine: allow fetching docs sites, deny other URLs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `cec41a0e7641` | 624 | Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `da468eaa1883` | 627 | Simple question | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ba9ec33cf628` | 630 | Use a specific model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a3828cb2ca27` | 633 | Get JSON output for parsing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9b4e4106eca1` | 636 | Streaming JSON for real-time processing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c37d5df6f12b` | 639 | Multi-turn conversation (session ID is returned in JSON output) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `60950fe29156` | 643 | Resume most recent session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1bdd3aeee44a` | 646 | Run in a different directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4d6fa3f67240` | 650 | Scripting with Named Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `92dfabfc5879` | 655 | Start a session namespaced to a PR | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0a66a3bcdd96` | 658 | Continue in the same session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e1a815e4e270` | 668 | Output Formats | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8b3b30ae421f` | 696 | Scripting Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `03dc9daabfa7` | 699 | Pipe output to a file | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `150f664dafcc` | 702 | Parse JSON output with jq | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5a15f3dfccbe` | 705 | CI/CD: automated code review | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f1160f60a649` | 709 | Pipeline: chain with other tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `55df8adf57a0` | 712 | Batch: process multiple files | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `bf66c20459ef` | 717 | Pre-commit hook | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e98348957b62` | 726 | Agent Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e5366d90e9a1` | 730 | stdio Transport | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0bcc1bd1a6f5` | 744 | Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `df5d9ada72ed` | 767 | SSH Passthrough (`grok ssh`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8e029d3eab3f` | 772 | Basic usage (same args as ssh) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `fbb753076578` | 775 | With SSH flags | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `16e543af75cc` | 779 | With remote command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `142bf80b6a3f` | 789 | Building with Grok | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a2755aef9caf` | 800 | Headless Mode (Simple Chat Completion) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `99b401b9a497` | 804 | Python - Headless | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ab3bdd8f8e6b` | 857 | Usage | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `bba9a7ca740c` | 874 | TypeScript - Headless | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `da91443128c1` | 957 | ACP SDK (Rich Agent Integration) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ce9de1cb4e5e` | 961 | Python - ACP SDK | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6340c42fd1d8` | 1066 | Usage | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `dc234ac6c29a` | 1088 | TypeScript - ACP SDK | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4f05f9f78f89` | 1224 | ACP Protocol Reference | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4cdce78c4f47` | 1228 | Architecture | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `736f522efdcc` | 1246 | SDKs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `aff249bbf2f5` | 1256 | Resources | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6ac488ab5601` | 1261 | Compatible Clients | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8477c23d12e5` | 1273 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `11a727e7295a` | 1279 | General Settings | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8bf7a16b82a8` | 1321 | Telemetry | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e97d89e71ce9` | 1334 | LSP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `611c43dc6b88` | 1345 | Config locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `651af213d52c` | 1354 | Tool enablement | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b18b6438cd08` | 1376 | Example `lsp.json` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `00d10468e3f0` | 1392 | Required fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c783097a5e7a` | 1399 | Optional fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8d05604c487e` | 1414 | Installing language servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ffe1f0fc4555` | 1426 | Notes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `fb0645e13274` | 1434 | Enterprise Deployment | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `28abd82c7b53` | 1468 | AGENTS.md | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b577934d02b8` | 1488 | Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4948d4beb37a` | 1492 | Skill Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0efd209919be` | 1507 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `02710456ed57` | 1517 | Creating a Skill | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0ff40d0a98be` | 1535 | Git Commit Skill | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d0027e25a8eb` | 1539 | Steps | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0c7aa34f3629` | 1554 | Using Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f080d48295f2` | 1573 | Agent Profiles | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ed1a0e72785f` | 1585 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a410cfcfdbc6` | 1588 | definition = "/path/to/agent.md"   # OR: explicit path | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a77574b773d1` | 1593 | or | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6b4f6ddba6eb` | 1599 | Subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `007fbc2c1346` | 1603 | Disabling | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d64ce61a91ae` | 1610 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8c137c7551a6` | 1615 | Global Default Model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `7031bcc62247` | 1627 | Toggles and Model Overrides | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b9dabde1d4a1` | 1642 | Roles and Personas | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f88123f5400a` | 1655 | instructions_file = ".grok/personas/concise.md"  # or load from file | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d023670fc2aa` | 1662 | Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `7b1a2397bfc3` | 1666 | Plugin Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1d9549dbd076` | 1674 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `133a0b7beb50` | 1677 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `fd9346440f2c` | 1687 | Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5bdf8e56d6dd` | 1701 | Custom Models | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `45093d2ca596` | 1705 | Model Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5c9bb43688d7` | 1728 | Overriding Built-in Models | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `65a839d17098` | 1733 | Override just the API key for a default model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `037b65ce492b` | 1737 | Override temperature and add a custom API key | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `3cc426019636` | 1767 | Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `25a52df0cf7d` | 1808 | Using Custom Models | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4369595f4f7d` | 1811 | List available models (including custom) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4fc1c95d7559` | 1814 | Use in TUI via slash command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d715a694ba46` | 1817 | Use in headless mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `2b4d0f2c920e` | 1820 | Set as default | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8e48f7b83640` | 1821 | In config.toml: | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `66f66ce9cde7` | 1826 | Custom Models Endpoint | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `09527d1b95b4` | 1856 | Override just the API key for a specific model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `88faf15a301e` | 1867 | MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c78cf75db9ae` | 1871 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c999d52351d7` | 1887 | Project-Scoped MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `329f90b24e20` | 1910 | .grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `589f6c121a21` | 1920 | Tool Naming | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `3c4a0988629d` | 1927 | Example Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `1eb817ea999e` | 1972 | Available MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `855d9a2a0139` | 1984 | Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `081edec5774f` | 1990 | How it works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e7fe16fb1af4` | 2001 | Enabling memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `f45edd997201` | 2004 | Per-session flag | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `254f95ff88fe` | 2007 | Environment variable (persists for the shell session) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4c52512d3aa7` | 2011 | Config file (persists permanently) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `2a1b1a528a63` | 2012 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `612f9433a40c` | 2017 | What gets saved automatically | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0772a7bf4e91` | 2033 | Capturing rich knowledge with `/flush` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b3f5e9ae7d55` | 2043 | Appending to memory manually | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e877217578f2` | 2055 | Searching memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `37c984605e0e` | 2064 | CLI commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d5d3663830e9` | 2067 | Open workspace MEMORY.md in $EDITOR / $VISUAL | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `6be69f3b53ed` | 2070 | Open global MEMORY.md | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d7bb47fe8e6b` | 2073 | Show memory statistics: file count, chunk count, and index size | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `04feba80adcf` | 2077 | Configuration reference | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8875efef2e18` | 2093 | Observability | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `605778150e10` | 2103 | Sandbox | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `700ff7dc0040` | 2109 | Quick Start | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `ccaad797d975` | 2112 | Run with workspace sandbox (read everywhere, write only to CWD + /tmp) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `d140f51bc40a` | 2115 | Read-only mode (agent can read but not write anything) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `716b5add3474` | 2118 | Maximum isolation (read/write CWD only, no child network) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `067b7274aae0` | 2122 | Built-in Profiles | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `619307a66a9b` | 2134 | Custom Profiles | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e6619ebd7504` | 2140 | Start from a built-in profile, then add overrides | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `abcb6bd2363a` | 2144 | Paths the agent can read but NOT write/delete | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c2943a40bee1` | 2147 | Additional writable paths | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `7cf39b7b0ea3` | 2150 | Paths denied entirely | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c120a19904eb` | 2160 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4c50a81d6ce9` | 2173 | Current Limitations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b4853d6cd49f` | 2186 | Event Logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `96b5f6bd9ee4` | 2193 | Introspection | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `69a67dbaa4d5` | 2217 | Claude Code Compatibility | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `302d3589fe12` | 2221 | What is picked up | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `54ed75569821` | 2234 | Plugin components | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `131afd3befea` | 2240 | Built-in Tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e00fdd858e4d` | 2263 | Controlling Available Tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `49755d094d30` | 2281 | `web_fetch` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `53681e6843ab` | 2289 | Session Persistence | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `afb5bc20421e` | 2293 | Storage Layout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8ab1e0ce382e` | 2312 | TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `95446eb94b3d` | 2322 | Headless Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `2b4d37501b23` | 2327 | New session each time (default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `61d41a1a1a93` | 2330 | Create or resume a named session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `c056d148aecc` | 2334 | Resume existing session (errors if not found) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5e372104810d` | 2337 | Continue most recent session in current directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `3799e40113a4` | 2347 | Agent stdio (ACP) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `edc09455cf5c` | 2370 | File Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9e692898ebb4` | 2394 | Environment Variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4056452a9582` | 2422 | Shell Completions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `01e3b6eb4574` | 2428 | Bash | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9ecba3df7dba` | 2452 | Zsh | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `15e967d91dd7` | 2484 | After Upgrading | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a59a1bc35071` | 2490 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `63851d9fe8ed` | 2492 | Debug logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `785c7ff3d965` | 2497 | Log to the default file (~/.grok/logs/tracing.log) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `024945b580d4` | 2500 | Log to a custom path | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `96b2e37456be` | 2503 | Control the log level (default: info) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `4d9aeba461dd` | 2506 | Tail the log in another terminal | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a340633d4a38` | 2510 | Authentication fails | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0cfcf64c9a57` | 2513 | Clear credentials and re-login | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `8e01d5f8807e` | 2516 | Debug auth issues — check the log for "auth:" entries | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `338679b8662e` | 2521 | Model not found | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e5c403ed3500` | 2524 | List available models | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `b42b322f81c5` | 2527 | Check config.toml for typos in [model.*] sections | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `7606b8e94b17` | 2530 | MCP server not starting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `05aa8ba95f8c` | 2533 | Test the server command manually | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `2dea573f1998` | 2536 | Increase startup timeout in config | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `51b527f3a3e6` | 2541 | Command timeout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `e12bfa8361c6` | 2544 | Increase bash timeout in config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9e8328b128e8` | 2549 | Inspecting session data | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `97d8d8a24233` | 2554 | Find sessions for the current directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `0bbd04a2fb73` | 2557 | Read session metadata | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a17baeadc595` | 2560 | View conversation history | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `9af8d76ba303` | 2563 | Count turns in a session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `5f5dce044654` | 2567 | Context window full | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/README.md` | `a3b06f108f14` | 2578 | License | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/CHANGELOG.md` | `6eac58319cd4` | 1 | 0.1.211-alpha.2 | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/CHANGELOG.md` | `f60709118695` | 3 | Bug Fixes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `252ddae19bda` | 1 | Getting Started | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `f098791dd54e` | 9 | Installation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `eeed23569aab` | 39 | First Launch | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `186ebcd5411f` | 60 | Basic Interaction | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `555835bd171b` | 71 | File References | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `4ad7e92755e4` | 88 | Permissions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `0e3cad812153` | 98 | Key Concepts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `2a2b026294f5` | 100 | Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `126d53af285f` | 108 | Scrollback | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `2be04c023f85` | 120 | Tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `f65ec79d7225` | 137 | Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `2bb859fdf88a` | 152 | Common Launch Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `c4c054a8d31e` | 155 | Start in a specific project directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `9cd8ec68d005` | 158 | Start with an initial task | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `737940e366ee` | 161 | Add project-specific rules | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `0c4679d60698` | 164 | Auto-approve all tool executions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `242fce5d1b85` | 167 | Use a specific model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `937c6e278cc9` | 170 | Resume a previous session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `52a31594c598` | 173 | Continue the most recent session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `2de59ebea935` | 176 | Headless mode (for scripts) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `32fa77dd967e` | 182 | Headless Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `cabef66776b9` | 206 | Project Rules (AGENTS.md) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/01-getting-started.md` | `51eb258ee4ac` | 220 | Where to Go Next | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `f5f743cf56f3` | 1 | Authentication | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `2331963c8275` | 7 | Browser Login (Default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `101dcce5d015` | 17 | Re-authenticate | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `ef920c622d16` | 34 | API Key | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `1b9b9dc99000` | 47 | OIDC (Customer SSO) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `2e824119d366` | 51 | 1. Register a public client in your IdP | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `cf6d2ac1e5cc` | 57 | 2. Configure the CLI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `6c2e032b11ce` | 62 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `6718c996b86c` | 81 | 3. Run `grok` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `d76e02397185` | 85 | Optional fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `10d1ef36f70a` | 94 | External Auth Provider | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `b923dce1c763` | 98 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `cc796fd03271` | 116 | The stdout / stderr Contract | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `c819522b6418` | 125 | stdout Token Format | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `fd1109ed94c9` | 141 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `f29aff043a22` | 146 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `8f928de40787` | 161 | Token Refresh | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `5eeb97eb12ba` | 183 | Environment Variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `0634fb3cc099` | 195 | Device Code Flow | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `233e6f0f6f69` | 209 | Automatic Credential Refresh | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `4a8086eae0c8` | 220 | Refresh 5 minutes before expiry (default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `19fbbcc17dc8` | 223 | Only refresh on 401 (set to 0) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `b73258bc87ce` | 229 | Hot Reload | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `510dfdb548a3` | 235 | Auth Precedence | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `c0eb8e5e54ad` | 248 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `d76fad3e7087` | 250 | Debug logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `5754640419d4` | 259 | Common log messages | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/02-authentication.md` | `6263d9156bbe` | 269 | Common fixes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `8c6ac6b8ffca` | 1 | Keyboard Shortcuts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `20f305570a4d` | 7 | Input Modes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `e4d43fe7c503` | 20 | Navigation (Scrollback Focused) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `5ba4e26c1d7b` | 41 | View (Scrollback Focused) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `090945db369d` | 54 | Block Content | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `a09c6e4f168a` | 65 | Focus | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `2940d89efa81` | 77 | Agent-Level | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `cc7df7b49dc6` | 96 | Global | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `9ca99ebac87c` | 109 | Destructive Action Confirmation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `9c8e28e2f750` | 115 | Welcome Screen | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `42005620bfff` | 130 | Command Palette | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `ce878e76afc2` | 142 | Shortcuts Bar | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `e595d1dae4bd` | 152 | Mouse Support | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `fc25b887595f` | 163 | Quick Reference Card | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `da5f8bbc49ca` | 165 | When scrollback is focused (Simple mode — default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `c19c71193dca` | 173 | When scrollback is focused (Vim mode) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `bc8d529cd05c` | 184 | When prompt is focused | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/03-keyboard-shortcuts.md` | `dffc405f093c` | 193 | Always available | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `9c53b304f8a4` | 1 | Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `2c5d9ad302c1` | 14 | Session Management | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `01dbad4305fc` | 16 | `/new` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `f15637e69f91` | 26 | `/load [session-id]` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `d6c3a7cb3729` | 37 | `/compact [context]` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `b9f3b80382b6` | 48 | `/context` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `f34566bad1aa` | 56 | `/session-info` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `e480621a34e6` | 66 | `/exit` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `53ed71abb465` | 76 | `/home` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `c2f439a08f7b` | 86 | `/share` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `563ea948e32d` | 94 | `/rename` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `4ae4da9b493a` | 104 | Model and Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `561970fe4b0d` | 106 | `/model <name>` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `0fa442670bbb` | 117 | `/always-approve [on\|off]` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `170f8c45e2fe` | 133 | `/multiline` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `91db33283a1d` | 143 | `/compact-mode` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `c7befd40fae3` | 151 | `/plan` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `d7a84db383be` | 161 | Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `cc8ddf874b0e` | 165 | `/flush` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `55a04f34b12a` | 175 | `/dream` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `ff4392be5022` | 185 | Hooks and Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `654a087c0348` | 187 | `/hooks` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `e41c15bff040` | 200 | `/plugins` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `472b2aa7a7bf` | 216 | Media Generation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `37b07961e845` | 218 | `/imagine <description>` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `6abfe6e93e8d` | 226 | `/imagine-video <description>` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `ddfd2dc78df8` | 236 | Scheduling | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `9a64cd644299` | 238 | `/loop [interval] <prompt>` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `ee4fe8b8acd5` | 253 | Other | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `a106c1c44b9d` | 255 | `/theme` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `681565dbc906` | 263 | `/feedback [message]` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `784713d8d267` | 271 | `/btw` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `129df5f8eb34` | 279 | `/mcps` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `228fccf9d541` | 287 | `/terminal-setup` | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `de3764cf9c30` | 297 | Skills as Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/04-slash-commands.md` | `2039e729129d` | 316 | Autocomplete | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `1c0f59b18075` | 1 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `4316deae0081` | 7 | Precedence | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `cf4120110092` | 19 | config.toml (Main Configuration) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `032110a1e7f4` | 25 | General Settings | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `ab86287173ac` | 54 | Input Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `ba85d8a083f1` | 74 | Tool Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `292d9494b2d0` | 86 | Authentication | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `84b2eb91dd79` | 99 | scopes = ["openid", "profile", "email", "offline_access"] | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `924282d2aefd` | 100 | audience = "https://api.acme.com" | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `7d47fb9654bc` | 103 | Custom Models | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `5fb88c6f8ad4` | 131 | MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `311d0f04d537` | 158 | Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `9b1ce14cfa9e` | 185 | Subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `1fd8a45e3efd` | 200 | Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `2af3035830a6` | 208 | Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `16e7eeb9827f` | 216 | Notifications | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `eb194b651d6c` | 248 | Terminal Support Matrix | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `23ffcb54f69e` | 267 | Notification Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `ed7657fa5f05` | 273 | macOS native notification | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `7e8e39e163bb` | 280 | Push to ntfy server | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `4d5ef27fbf99` | 287 | Play a sound | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `0e40938ba7db` | 302 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `ba8eab036861` | 308 | In ~/.tmux.conf | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `9a0292cabdf1` | 326 | Keyboard Shortcuts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `0e9d20687d73` | 331 | Telemetry | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `8a9893d1b2bf` | 342 | Enterprise Deployment | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `7af75e230bf5` | 371 | pager.toml (Appearance Configuration) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `2b5aea33f8d8` | 377 | Terminal | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `a7678e66cef6` | 388 | Animation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `087727b194db` | 397 | Prompt | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `f651fb73c895` | 407 | Scrollback | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `c665f829ef0c` | 443 | Block Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `32bf7f048499` | 465 | Todo | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `fc8115e5a863` | 477 | Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `69cf8a41f511` | 485 | Environment Variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `69fec5f51bc4` | 489 | Authentication | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `4b3ffd88a12a` | 501 | Endpoints | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `c5091531a4e7` | 507 | Features | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `b046d6054d4f` | 517 | Logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `9cdee9d970a0` | 525 | Paths | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `20e568a6efdd` | 532 | Telemetry | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `949690406203` | 540 | Display | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `3c0a9ec49e36` | 548 | File Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/05-configuration.md` | `5d6b105f5e79` | 570 | Project-Scoped Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `488a7d43623e` | 1 | Theming and Appearance Customization | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `05d0a1d39f55` | 7 | Available Themes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `9e291eab2652` | 22 | Switching Themes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `24a20b49d49a` | 24 | In the TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `d09e72be1b9d` | 28 | Via Config File | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `17c6bf1669a5` | 37 | Via CLI Flag | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `e81bc74422c7` | 47 | Color Support Detection | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `9cf09dda5c5b` | 57 | Automatic Quantization | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `fd2ccbf322da` | 67 | Runtime-Generated Colors | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `7ba2c16063d0` | 73 | Cursor Color | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `ade381aad8c5` | 84 | Compact Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `a05c44aa7f27` | 98 | Syntax Highlighting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `b44f5568a1e5` | 110 | Deep Customization with pager.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `bb262d79f808` | 114 | Layout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `827513fb0f38` | 127 | Scrollbar | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `927664f632f9` | 134 | scrollbar_bg = "none" # Override background color (or "none" for theme default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `fe71c4d648b2` | 135 | scrollbar_fg = "none" # Override thumb color (or "none" for theme default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `56d904f91afd` | 138 | Scroll Behavior | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `742105fdd51a` | 150 | Display Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `a06b1ff5841f` | 164 | Animation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `2ae28bb31438` | 170 | show_fps = false # FPS counter overlay (dev feature) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `53e67a3febb7` | 173 | Block Styling: Edit Diffs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `6e733adb288d` | 183 | bg = "none"                   # Block background ("none", "light", "dark") | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `069c93227fdb` | 186 | Block Styling: Thinking/Reasoning | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `02667c6ef912` | 198 | Block Styling: Tool Calls | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `e45f41d482ac` | 219 | Block Styling: Execute (Shell Commands) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `1636b71b3541` | 230 | Block Styling: User Prompts (Scrollback) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `522b4c29633d` | 241 | Prompt Input Widget | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `6874aa3c7a72` | 250 | Todo Badges | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `f6887ce3cce4` | 257 | Terminal Behavior | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `b17f8c2bbced` | 269 | Plugins UI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/06-theming.md` | `6b11ce5d0c97` | 277 | Theme Color Slots | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `ff1b2c380b17` | 1 | MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `b3db140275f0` | 7 | What Are MCP Servers? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `91a3ef197bed` | 17 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `1ddc2db1d780` | 21 | stdio Transport (Local Process) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `cab686f9324e` | 36 | HTTP/SSE Transport (Remote Server) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `e97ca846646d` | 46 | Streamable HTTP with Session ID | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `c1127ac95060` | 56 | CLI Management | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `116649fe8708` | 61 | List configured MCP servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `bb1a57269142` | 65 | Add a stdio server | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `34cee465a8ba` | 68 | Add an HTTP server | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `249eff7a2c7f` | 71 | Add with environment variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `b2e5f0a9deeb` | 75 | Remove a server | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `7254f841be18` | 81 | Project-Scoped MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `d3d598a0071d` | 94 | .grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `7ddad3180ac4` | 116 | Tool Naming | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `fd9368c7af01` | 125 | Live Toggle at Runtime | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `79c8d8e2b257` | 129 | The /mcps Modal | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `b43a2752026f` | 142 | Tool Discovery | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `fe6dd7fd2780` | 151 | Compatibility | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `d481bc19224b` | 165 | MCP OAuth | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `147c17ed758b` | 171 | Example Configurations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `38017181ba24` | 175 | Native HTTP (hosted services) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `9efea285334d` | 213 | Local stdio | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `14e7c1f67210` | 218 | Filesystem access scoped to a directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `7a24eddc28f8` | 223 | Local Postgres | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `176996d65b69` | 228 | Custom server with longer timeouts for slow operations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `9c52a66c5111` | 239 | Available MCP Servers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `ffc0a323eb6f` | 260 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `1f48d200a8be` | 262 | Server Not Starting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `fb23fa548374` | 265 | Test the server command manually | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `2dfa8db90d6a` | 268 | Increase startup timeout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `b2384b0a8c3e` | 269 | In config.toml: | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `4cc677240dbf` | 274 | Viewing Server Status | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/07-mcp-servers.md` | `2883f22d0313` | 283 | Debug Logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `d43348498f61` | 1 | Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `6c5074de31a7` | 7 | What Are Skills? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `c230b34a3cdd` | 15 | Skill Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `ddbef34af0ef` | 30 | Additional Skill Directories | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `57502992f746` | 42 | Creating a Skill | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `d67da339243d` | 44 | Directory Structure | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `3d9a1a4b50ab` | 58 | SKILL.md Format | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `984c93e9b79b` | 68 | Git Commit Skill | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `7693ea534ad4` | 72 | Steps | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `b0b24a85431d` | 80 | Required Frontmatter Fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `fd2337ad3676` | 91 | Creating Skills with /skillify | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `206da867e8d7` | 95 | Two Modes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `de09ddc2be98` | 107 | The /create-skill Alias | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `bfa18f9b7c98` | 111 | What Gets Generated | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `1f17e900718a` | 121 | Best Practices for /skillify | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `95d5860f8b81` | 129 | Compaction Limitation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `380feb20f9b2` | 139 | Using Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `f7f6c4f946d1` | 141 | Slash Command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `f03aabc3ca1d` | 150 | Slash Command Shorthand | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `079804e068a9` | 159 | Automatic Discovery | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `cd56c47d4297` | 167 | Viewing Skill Details | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `37e666ac924a` | 184 | Bundled and Plugin Skills | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/08-skills.md` | `e4cbd584f92d` | 192 | Best Practices | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `ff2c8e36798d` | 1 | Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `44930f25b871` | 7 | What Are Plugins? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `4cfb35a12c44` | 21 | Plugin Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `1127d5d46583` | 33 | Managing Plugins in the TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `c26f0ed2bb5c` | 35 | Opening the Plugins Modal | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `a77a3c53f8c7` | 44 | Plugins Tab | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `64756b8975ba` | 67 | Marketplace Tab | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `6958bb82dd7b` | 84 | Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `75c169f77687` | 96 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `39bc35eb6074` | 106 | Disabling Plugins UI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `42f62ab9fbbf` | 116 | Marketplace Sources | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `ca10642b2c9d` | 120 | In config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `c620b7c3931e` | 132 | In settings.json | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `c89b069d5445` | 149 | Trust Model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `e6a25f99b700` | 163 | Inspecting Plugins | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/09-plugins.md` | `43292bc6529a` | 176 | General Keyboard Shortcuts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `2118d417c130` | 1 | Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `97dc2e5e8181` | 7 | What Are Hooks? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `735a19fbf57d` | 17 | Common Use Cases | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `f855043c8352` | 28 | Quick Start | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `4adee0025768` | 58 | Hook Locations | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `7a247112545e` | 74 | Hook Events | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `4572491767a2` | 90 | The Hook JSON Format | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `92b889ffd822` | 116 | Key Fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `9424a77a2317` | 124 | Tool Name Aliases | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `b0172829a3e8` | 134 | Writing Hook Scripts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `84e8271c48b3` | 136 | Input | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `964d102a1e2c` | 152 | Output (Blocking Hooks) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `f8354a607ecb` | 159 | Exit Codes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `c31d5b00729e` | 167 | Passive Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `9fe503039e37` | 171 | Environment Variables | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `08bd949c84bb` | 181 | HTTP Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `d338bf7d37b4` | 193 | Managing Hooks in the TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `f894932af808` | 195 | The Hooks Modal | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `b8c06c3144b0` | 215 | Slash Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `b1c0131bf871` | 225 | Per-Hook Enable/Disable | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `2128b8833f02` | 229 | Mid-Session Reload | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `91b11201c5b5` | 235 | Hook Annotations in Scrollback | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `7e7591c1527f` | 241 | Example: Safe Shell Guard | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `b7258951ddbf` | 267 | Block destructive patterns | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `5cb1f5ea280f` | 278 | Security Notes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `71e2467b61d8` | 286 | Best Practices | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/10-hooks.md` | `fc440b409be9` | 296 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `58984d625d31` | 1 | Project Rules (AGENTS.md) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `fbb56b7e32c6` | 7 | What Are Project Rules? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `9762ed6c5cb4` | 15 | Supported File Names | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `c699e9a68397` | 28 | How Discovery Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `ebca96c09d92` | 36 | Example | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `7a919c82fce6` | 51 | Deeper Files Take Precedence | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `7edbf059f855` | 55 | Auto-Loading Behavior | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `08f1dc1ab3f1` | 62 | What to Put in Project Rules | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `c1f5765a1677` | 64 | Coding Conventions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `e714446411b4` | 67 | Coding Standards | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `4c0e35be1cd1` | 75 | Build and Test Instructions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `e345196ab008` | 78 | Build & Test | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `e613de499b26` | 86 | Style Guides | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `19e309e7f777` | 89 | Style Guide | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `66f1ffe231a9` | 97 | PR and Commit Requirements | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `22b6705b097c` | 100 | Version Control | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `b871c8e8f367` | 108 | Architecture Notes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `cbba7917a1a8` | 111 | Architecture | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `a54e8fb152c8` | 121 | Scoping Rules to Subdirectories | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `6145e447d895` | 139 | The --rules Flag | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `21c547ba21a2` | 151 | Size Limits | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `ea839e3d4e38` | 157 | Gitignore Filtering | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `0678efe27825` | 162 | .gitignore | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `02368c7e9e7a` | 170 | The .grok/ Project Directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `d756f170e1c6` | 187 | Inspecting Loaded Rules | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/11-project-rules.md` | `bf73f044463f` | 199 | Best Practices | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `c499bf9646a5` | 1 | Cross-Session Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `1f02a77f13df` | 7 | What Is Memory? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `f9ae6d5ef0ef` | 20 | Enabling Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `a495d84fd1af` | 22 | Per-Session Flag | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `3aef46d3eaab` | 28 | Environment Variable | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `e9c9428cc80f` | 35 | Config File (Persistent) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `1e443dbac207` | 38 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `28cdf40d3b40` | 43 | Force-Disable | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `e1dc2ee7dbe3` | 59 | Mid-Session Toggle | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `efd9ef504aa0` | 72 | Priority Order | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `60f60a6a4f81` | 83 | How Memory Is Stored | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `b27bd51997e6` | 101 | Automatic Saves | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `9b76f13ccb75` | 115 | Saving Rich Knowledge with /flush | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `edfa83512e89` | 132 | Working with Memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `e74d3c246761` | 134 | Remember | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `6b4c7bdb3696` | 147 | Forget | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `74e6e73aed39` | 158 | Recall | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `1148a68acb05` | 168 | Direct Editing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `7cc1f86ffc2a` | 174 | Browsing Memory with /memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `c2925f2a2ab8` | 189 | Keyboard Shortcuts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `d8af366eb1ea` | 208 | Memory Notifications | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `12cd3b956172` | 222 | Dream Consolidation with /dream | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `80c752f64634` | 232 | Auto-Dream | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `f8fde3b6ba6b` | 246 | How Memory Affects Prompts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `22bc6548e0b1` | 248 | First-Turn Injection | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `0a0a6a9ecb69` | 260 | After Compaction | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `10da30b8b7df` | 266 | Memory Search | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `b89a9e3931ef` | 279 | Hybrid Scoring | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `3a10d4f84dc5` | 287 | Source Weights | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `77504ba2119d` | 297 | Temporal Decay | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `bed031a68602` | 309 | MMR (Maximal Marginal Relevance) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `8d2c0c06df58` | 321 | CLI Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `aca060c7862b` | 324 | Open workspace MEMORY.md in $EDITOR / $VISUAL | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `b1aeb3cfa0a1` | 327 | Open global MEMORY.md | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `8c4baccb4623` | 330 | Show memory statistics: file count, chunk count, and index size | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `1afaf1378c6a` | 333 | Clear workspace memory (MEMORY.md, sessions, index) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `cc7fbb460ded` | 336 | Clear global memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `0a484f2e918b` | 339 | Clear both workspace and global memory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `6c3cc2b94d80` | 342 | Skip confirmation prompt | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `bd12b75337ac` | 348 | Configuration Reference | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `21601e021fd5` | 350 | Core Settings (`[memory]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `2f88d6277eb6` | 358 | Index Settings (`[memory.index]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `161dd7926ffe` | 365 | Embedding Settings (`[memory.embedding]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `a05833aae392` | 373 | Search Settings (`[memory.search]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `be905254fbf8` | 382 | Initial Injection Settings (`[memory.initial_injection]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `e97be7517991` | 389 | Dream Settings (`[memory.dream]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `3642c79f975d` | 399 | Flush Settings (`[compaction.memory_flush]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `a19c7c8c7eb1` | 409 | Pruning Settings (`[compaction.pruning]`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `4980c5e50599` | 421 | Memory Staleness | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `35cedaaa0e84` | 427 | File Watcher | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `c1f2e031b46c` | 441 | Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `90f75f190981` | 443 | Memory Not Working | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `1ce97bd56c48` | 449 | Memory Not Appearing in Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `003461add44d` | 453 | Viewing Memory Files | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/12-memory.md` | `9c97a932290d` | 463 | Debug Logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `8557505ad477` | 1 | Headless Mode and Scripting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `8204fa21331e` | 12 | Basic Usage | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `f6f5d526e351` | 24 | Command-Line Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `68c16ec9a54b` | 47 | Tool Filtering | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `7206f7482446` | 54 | Only allow read-only tools | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `c42774648967` | 57 | Remove web access and file editing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `4892eca0592c` | 60 | Remove shell access | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `205dbc508fd2` | 73 | Prevent the agent from spawning any subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `3e830b3fd573` | 76 | Block only the explore subagent | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `b18bc116760d` | 82 | Permission Rules (`--allow` / `--deny`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `636dabd173c6` | 101 | Deny shell commands matching "rm*" | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `017cf9732d95` | 104 | Allow npm commands, deny sudo | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `842bcdd5a914` | 107 | Allow all bash commands (auto-approve without prompting) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `a132ac6226fa` | 115 | Output Formats | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `b7d79d830061` | 119 | plain (default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `96f3bb9d846b` | 127 | json | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `1c6e778040fe` | 142 | streaming-json | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `1c790875190f` | 163 | Session Management in Headless Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `2eaaea05fe8e` | 167 | Named Sessions (`-s`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `017a18d4812d` | 172 | Start a session namespaced to a PR | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `d0a3177aaf78` | 175 | Continue in the same session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `9783581d8bc1` | 184 | Resume (`-r`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `09e310b0d885` | 189 | Get the session ID from a previous JSON response | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `cd04637f24b4` | 191 | Output includes "sessionId": "abc123" | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `3911dcbde2de` | 193 | Resume that exact session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `d7ed6e4736a6` | 197 | Continue (`-c`) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `bdcb56db2d4d` | 205 | Extracting Session IDs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `c2e0b16cac24` | 215 | Piping Input and Output | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `927a6ba59b37` | 219 | Standard Output | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `38fe3b8194d5` | 222 | Pipe output to a file | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `434529c429ed` | 225 | Parse JSON output with jq | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `0329358ec907` | 229 | Standard Input | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `e46679b81386` | 234 | Pipe git diff as context | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `322c814b3c21` | 240 | CI/CD Integration Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `f59b42e5b4ef` | 242 | Automated Code Review | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `211e8f10cee6` | 249 | Pre-Commit Hook | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `b0a3f282a1dc` | 256 | Batch Processing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `f16a65e5f93f` | 266 | Scripting Patterns | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `81613e6fe8bd` | 268 | Python Wrapper | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `4a108b1924bb` | 334 | Shell Script | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `3fedc79f5713` | 338 | Run a code review and exit with failure if issues are found | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `939ce17e22ff` | 356 | Fully Automated Runs with --yolo | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `2c770ccdcd5e` | 361 | Format all files without asking | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `fe107124d2fc` | 364 | Run tests and fix failures | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `e42f535d9b9e` | 372 | Environment Variables for Headless | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `655789ccc41b` | 393 | Exit Codes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/13-headless-mode.md` | `527211ebb314` | 402 | Tips | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `e003c3898bd2` | 1 | Agent Mode (ACP) and IDE Integration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `359d5a7458bc` | 7 | What is ACP? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `b1a94ef98712` | 19 | stdio Transport | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `3cfce0a2b8d2` | 33 | Options | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `50cb0d6c3bc0` | 43 | Server Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `6f6258a2ddfb` | 55 | WebSocket Relay | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `48ad37b95a3b` | 67 | ACP Protocol Basics | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `4641d0086939` | 77 | Architecture | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `ec89754a3c7e` | 97 | Rich Streaming | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `820d8bebc751` | 112 | Extension Methods | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `dc05518d04e5` | 131 | Notifications (Agent to Client) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `099e67870595` | 147 | Multi-Client Routing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `95f464e6c21c` | 153 | ACP SDKs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `30b929f859a7` | 167 | Compatible Clients | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `aa6bca944a68` | 179 | Integration Example: TypeScript ACP Client | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/14-agent-mode.md` | `6a46bbe740cd` | 270 | Resources | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `6f05030203ae` | 1 | Subagents and Personas | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `c2fd8809247c` | 9 | Disabling Subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `95c909e13f52` | 18 | ~/.grok/config.toml | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `72710a76b95d` | 25 | How Subagents Work | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `83e1e286cbe9` | 38 | Built-in Agent Types | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `1bf9f9200d4c` | 50 | Built-in Personas | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `4d8361d3690d` | 64 | Persona IO Contracts | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `0484d57031f9` | 76 | Spawning Subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `20d92165bb84` | 89 | Capability Modes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `2d98a09b5846` | 104 | Context Inheritance | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `96a985a007a8` | 106 | fork_context | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `d0d4e2b5c4aa` | 112 | resume_from | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `3d51ef8cf9d0` | 121 | Isolation: Worktree Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `e7832a14515f` | 131 | Configuration | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `f2c8b94b2fe1` | 133 | Global Default Model | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `e8996aab3c69` | 145 | Per-Type Toggle and Model Overrides | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `0b518e6b3657` | 160 | Custom Roles and Personas | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `c698c618a7dc` | 177 | instructions_file = ".grok/personas/concise.md"  # or load from file | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `cb13084ddcb0` | 184 | The Tasks Pane (TUI) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `d7b9d94a2c0e` | 196 | Depth Limits | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/15-subagents.md` | `3bea5bb60551` | 202 | When to Use Subagents | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `10b97ba18128` | 1 | Session Management | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `9fef3eb5d07e` | 7 | What Sessions Are | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `454974773765` | 22 | Storage Layout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `abe9a9acbdb7` | 43 | Starting and Ending Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `3a7441f3b5ec` | 45 | New Session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `b9344fe378bf` | 55 | Exit | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `5170f9d7382d` | 67 | Resuming Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `4fa745229073` | 69 | From the TUI | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `444eea6d3a53` | 83 | From the Command Line | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `686defea7633` | 91 | From the Welcome Screen | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `9b9efa405789` | 97 | The /rewind Command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `41ba5b2850fe` | 118 | The /compact Command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `a89b91cfdced` | 129 | Auto-Compact | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `4855c54136d6` | 135 | The /session-info Command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `ece1cb1ab100` | 156 | Headless Session Management | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `f8d54eba1f5a` | 161 | New session each time (default) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `61aaf48191e6` | 164 | Create or resume a named session | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `2c204f6aa61c` | 168 | Resume existing session (errors if not found) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `3967986d37cc` | 171 | Continue most recent session in current directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `5fb36f11a98f` | 183 | Agent stdio Session Management | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `a46bfd2f2059` | 206 | The grok sessions Subcommand | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `fad51bb26c7c` | 218 | Sharing Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `6ab2c7c40516` | 232 | Worktree Sessions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `a18caa186606` | 246 | Session Storage Details | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `46d9ee13bccc` | 248 | Persistence Format | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `502c67a90f69` | 256 | Session Metadata | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `a5e7a320aa3f` | 271 | Disk Usage | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/16-sessions.md` | `fdd9256ac555` | 277 | Tips | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `79751fd9b0a5` | 1 | Sandbox Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `22c15165bbd4` | 9 | Quick Start | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `b648d2692103` | 12 | Run with workspace sandbox (read everywhere, write only to CWD + /tmp) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `63c3a053f021` | 15 | Read-only mode (agent can read but not write anything) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `a7bfee2b8164` | 18 | Maximum isolation (read/write CWD only, no child network) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `3dd92d0bbbcc` | 24 | Built-in Profiles | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `eb8644bc3a89` | 33 | Profile Details | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `6af99b0e2dc7` | 41 | Sensitive Path Protection | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `a1346e5e8c3c` | 52 | Custom Profiles | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `44da66f133d3` | 58 | Start from a built-in profile, then add overrides | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `f5c33cc97dfb` | 62 | Paths the agent can read but NOT write/delete | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `9ab96db878a2` | 65 | Additional writable paths | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `4475c054d010` | 68 | Paths denied entirely | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `cd77d612a587` | 78 | Custom Profile Fields | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `25f2ccc850d8` | 90 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `a8de47de0f2f` | 102 | Platform Support | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `43411cf09148` | 113 | Network Restrictions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `07f9758ac384` | 124 | Event Logging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `c4ee3ccee1f3` | 133 | When to Use Sandbox Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/17-sandbox.md` | `e5572bc739ea` | 160 | Trade-offs | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `06e3e4efa53f` | 1 | Plan Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `2ddacab959ab` | 7 | What Plan Mode Does | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `9628969a2e3a` | 21 | How to Enter Plan Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `f7d613f30895` | 23 | Automatic Entry | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `860bde73fb40` | 41 | Manual Entry | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `5baf69e15d74` | 47 | The Plan File | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `d66b20c9cc69` | 61 | Plan Approval | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `6f17b9c24d70` | 65 | The Approval Dialog | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `8836a062d489` | 85 | Plan Review Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `923cbae4da5e` | 95 | Dismissing | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `f5b576b2d836` | 101 | Plan Mode Lifecycle | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `19661fbd3d51` | 126 | What Happens During Plan Mode | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `ae0a083854f6` | 141 | Auto-Approval of Plan File Edits | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `69e09237b342` | 147 | Plan Mode and Compaction | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/18-plan-mode.md` | `2af8fd367b19` | 153 | When Plan Mode is Appropriate | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `655af10a8226` | 1 | Background Tasks and Monitoring | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `0950a7f59a84` | 7 | Background Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `11822302b6b8` | 11 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `d06f2caeb751` | 19 | Getting Output | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `28a081cb5b7b` | 27 | Killing Background Tasks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `f6d1cf5b21a9` | 31 | Common Use Cases | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `5ea95a9c7a22` | 40 | Ctrl+G: Demote to Background | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `2887286c1f57` | 52 | The /loop Command | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `2a59efa2bb48` | 56 | Syntax | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `c50837b7ac9e` | 71 | Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `32d4794f60de` | 79 | Behavior | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `26f2e6f6a275` | 88 | The monitor Tool | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `ed4fb26cb884` | 92 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `4ccfa986f5ed` | 99 | Script Guidelines | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `2ccaa3986159` | 107 | Examples | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `e088104cb09e` | 110 | Watch for errors in a log file | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `38702f52bf7e` | 113 | Monitor file changes in a directory | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `ed1b7ca3296f` | 116 | Poll GitHub for new PR comments | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `30b4b5308267` | 126 | Persistent Monitors | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `771a33b8b84e` | 136 | Volume Control | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `4e92c0baf86d` | 142 | The Scheduler | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `ce93055a49ee` | 146 | scheduler_create | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `a79e20f372f7` | 158 | scheduler_list | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `e6f0df35d370` | 162 | scheduler_delete | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `73ee0793ede0` | 168 | The Queue Pane | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `180851b07b92` | 179 | Use Cases and Patterns | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `be97727b4dab` | 181 | Dev Server + Coding | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `c103bb554d3a` | 191 | Continuous Test Monitoring | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `5e5c96eb2ef7` | 199 | Log Monitoring | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `30e5163fae2f` | 210 | CI Pipeline Watching | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/19-background-tasks.md` | `07f624dc2903` | 218 | Best Practices | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `09bf3f121321` | 1 | Terminal Support and Troubleshooting | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `60c22cf0adec` | 5 | Quick Fixes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `23ad68dc95ee` | 7 | Truecolor / Washed-out or wrong colors | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `35259781927f` | 10 | Add to ~/.zshrc or ~/.bashrc | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `dcf393768cff` | 17 | ~/.tmux.conf or ~/.byobu/.tmux.conf | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `b44e6e3ca933` | 22 | Recommended tmux settings (clipboard + passthrough) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `2685d2ba53bb` | 33 | or detach and reattach | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `5c58bc09731f` | 36 | Live diagnostics inside Grok | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `e0bc24f59866` | 48 | Detected Terminals | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `1d1a3bc36b85` | 68 | Common Problems and Fixes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `a2e958566ebc` | 70 | Problem: Colors look wrong or lack truecolor | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `f13a29a84f5b` | 76 | Problem: Clipboard problems | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `5028c440b7b9` | 103 | Problem: Fullscreen / alternate screen not activating (inline mode) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `1e65e69d6d54` | 112 | Problem: Zellij keybindings interfere with Grok (Ctrl+g, Ctrl+o, etc.) | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `248c838a4818` | 127 | Problem: Byobu + GNU screen | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/docs/user-guide/20-terminal-support.md` | `432323288081` | 133 | Still Stuck? | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `a24070532f06` | 1 | Grok Build Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `bae0e25805b7` | 5 | Installed Hooks | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `622941bd2c9c` | 7 | PreCompact | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `5bf8a8d08cb2` | 19 | How to Reload | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `0e355293a134` | 26 | Extending | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `c20475820295` | 32 | Logs & Markers | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/hooks/README.md` | `fb5faf755bf0` | 40 | Philosophy | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/bundled/agents/general-purpose.md` | `ac6009f0828e` | 1 | document root | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/bundled/agents/explore.md` | `f6b6cdc35133` | 1 | document root | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/bundled/agents/plan.md` | `6d9462986bc1` | 25 | Required Output | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/bundled/agents/plan.md` | `58f1e46d841f` | 27 | Critical Files for Implementation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `ed6e61bfae77` | 1 | DAD | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `9b5c42499e55` | 33 | Quick Start | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `2f96b9ca0366` | 89 | Why DAD | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `6c12a75205d5` | 107 | See It | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `b7899d356525` | 113 | What It Does | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `735032a9fa6d` | 135 | How It Works | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `24a43902db51` | 162 | Commands | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `6770c450a280` | 183 | Modes | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `584ac92685b8` | 191 | Requirements | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `b0de332fdd7d` | 208 | Plugin Layout | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `b6cea5215abb` | 221 | Runtime Data | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `bf56ea46b4a1` | 239 | Safety Boundaries | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `5865f8ca67f3` | 254 | Packaging | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `c4ffcc7bdfa5` | 265 | Validation | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `1ade1427fd5a` | 280 | Research Posture | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `3d831608847e` | 293 | Help And Contributions | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `1eacfee7ba1f` | 307 | Status | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
| `~/.grok/installed-plugins/dad-c158600c/README.md` | `6afea13504da` | 311 | License | required | `tests/foundation.test.ts` | `docs/grok-doc-coverage.md` |
