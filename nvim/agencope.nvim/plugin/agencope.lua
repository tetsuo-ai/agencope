if vim.g.loaded_agencope_nvim == 1 then
  return
end
vim.g.loaded_agencope_nvim = 1

local agencope = require("agencope")

local function command(name, callback, opts)
  vim.api.nvim_create_user_command("AgenCope" .. name, callback, opts or {})
  vim.api.nvim_create_user_command("AgenCope" .. name, callback, opts or {})
end

command("Setup", function(opts)
  agencope.setup(opts.args ~= "" and vim.fn.json_decode(opts.args) or {})
end, { nargs = "?" })

command("Start", function()
  agencope.start()
end)

command("Connect", function()
  agencope.connect()
end)

command("Open", function()
  agencope.open()
end)

command("Close", function()
  agencope.close()
end)

command("Toggle", function()
  agencope.toggle()
end)

command("Prompt", function(opts)
  agencope.prompt(opts)
end, { nargs = "*", range = true })

command("ReviewFile", function()
  agencope.review_file()
end)

command("ReviewDiff", function()
  agencope.review_diff()
end)

command("Cancel", function()
  agencope.cancel()
end)

command("NewSession", function()
  agencope.new_session()
end)

command("LoadSession", function(opts)
  agencope.load_session(opts.args)
end, { nargs = "?" })

command("Approve", function()
  agencope.permission("approved")
end)

command("Deny", function()
  agencope.permission("denied")
end)
