# AgenCope.nvim

Neovim client for the AgenCope local ACP runtime.

AgenCope owns `grok agent stdio`, ACP sessions, streaming events, tool calls,
plans, permission requests, errors, replay, and safety. This plugin makes
Neovim a native client of that runtime instead of embedding Grok through a
terminal buffer.

## Install

From this repository:

```lua
{
  dir = "/path/to/agencope/nvim/agencope.nvim",
  config = function()
    require("agencope").setup({
      agencope_root = "/path/to/agencope",
    })
  end,
}
```

For development without a plugin manager:

```vim
set runtimepath+=/path/to/agencope/nvim/agencope.nvim
lua require("agencope").setup({ agencope_root = "/path/to/agencope" })
```

## Requirements

- Neovim with `jobstart`.
- Node 20+.
- AgenCope dependencies installed with `npm install`.
- Grok Build installed and authenticated locally.

The plugin starts the AgenCope server with `npm run dev:server` by default and
connects to `ws://127.0.0.1:5179/ws` through the bundled Node sidecar.

## Commands

- `:AgenCopeOpen` opens the AgenCope panel and starts/connects by default.
- `:AgenCopeToggle` toggles the panel.
- `:AgenCopeStart` starts the local AgenCope server.
- `:AgenCopeConnect` connects to an already-running AgenCope server.
- `:AgenCopePrompt {text}` sends a prompt.
- Visual select lines, then run `:'<,'>AgenCopePrompt` to send the selection.
- `:AgenCopeReviewFile` asks Grok Build to review the current file.
- `:AgenCopeReviewDiff` asks Grok Build to review the current git diff.
- `:AgenCopeCancel` cancels the running prompt.
- `:AgenCopeNewSession` starts a fresh ACP session.
- `:AgenCopeLoadSession {id}` loads an existing ACP session.
- `:AgenCopeApprove` approves the newest pending permission request.
- `:AgenCopeDeny` denies the newest pending permission request.

The older `:AgenCope...` command names are kept as aliases for now.

Inside the panel:

- `p` prompt
- `a` approve pending permission
- `d` deny pending permission
- `c` cancel prompt
- `q` close panel

## First Demo

```vim
:AgenCopeOpen
:AgenCopeReviewFile
```

Or select a function and run:

```vim
:'<,'>AgenCopePrompt
```

The panel streams AgenCope events as Neovim-native text: assistant chunks,
thoughts, tool calls, plan updates, permission requests, prompt results, and
errors.

## Configuration

```lua
require("agencope").setup({
  agencope_root = "/path/to/agencope",
  workspace = vim.loop.cwd(),
  host = "127.0.0.1",
  port = 5179,
  width = 58,
  split = "right",
  auto_start = true,
  auto_connect = true,
  include_current_file = true,
  show_thoughts = false,
  server_cmd = { "npm", "run", "dev:server" },
})
```
