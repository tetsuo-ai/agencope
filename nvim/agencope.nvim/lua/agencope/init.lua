local M = {}

local state = {
  config = nil,
  server_job = nil,
  bridge_job = nil,
  connected = false,
  connecting = false,
  start_pending = false,
  buffer = nil,
  window = nil,
  server = nil,
  bridge_partial = "",
  pending_messages = {},
  messages = {},
  tools = {},
  tool_keys = {},
  plan = {},
  permissions = {},
  status = "idle",
  prompt_status = "idle",
  session_id = nil,
}

local defaults = {
  host = "127.0.0.1",
  port = 5179,
  width = 58,
  auto_start = true,
  auto_connect = true,
  split = "right",
  server_cmd = { "npm", "run", "dev:server" },
  bridge_cmd = nil,
  workspace = nil,
  agencope_root = nil,
  include_current_file = true,
  show_thoughts = false,
}

function M.setup(opts)
  opts = opts or {}
  opts.agencope_root = opts.agencope_root or opts.agencope_root
  state.config = vim.tbl_deep_extend("force", defaults, opts or {})
  state.config.agencope_root = state.config.agencope_root or infer_agencope_root()
  state.config.bridge_cmd = state.config.bridge_cmd or {
    "node",
    joinpath(state.config.agencope_root, "nvim/agencope.nvim/bin/agencope-nvim-bridge.mjs"),
  }
end

function M.start()
  ensure_setup()
  if state.server_job then
    notify("AgenCope server already started by this Neovim instance.")
    return
  end

  local workspace = state.config.workspace or vim.loop.cwd()
  state.server_job = vim.fn.jobstart(state.config.server_cmd, {
    cwd = state.config.agencope_root,
    env = {
      AGENCOPE_WORKSPACE = workspace,
      AGENCOPE_PORT = tostring(state.config.port),
    },
    stdout_buffered = false,
    stderr_buffered = false,
    on_stdout = function(_, data)
      append_process_lines("server", data)
    end,
    on_stderr = function(_, data)
      append_process_lines("server", data)
    end,
    on_exit = function(_, code)
      state.server_job = nil
      state.connected = false
      add_message("system", "AgenCope server exited with code " .. tostring(code) .. ".")
      render()
    end,
  })

  if state.server_job <= 0 then
    state.server_job = nil
    notify("Failed to start AgenCope server.", vim.log.levels.ERROR)
    return
  end

  add_message("system", "Starting AgenCope bridge for " .. workspace .. ".")
  render()
  vim.defer_fn(function()
    if state.config.auto_connect then
      M.connect()
    end
  end, 900)
end

function M.connect()
  ensure_setup()
  if state.connected or state.connecting then
    return
  end
  start_bridge()
  state.connecting = true
  write_bridge({
    type = "connect",
    url = websocket_url(),
    clientId = client_id(),
  })
end

function M.open()
  ensure_setup()
  ensure_window()
  render()

  if state.config.auto_connect and not state.connected then
    M.connect()
  end

  if state.config.auto_start and not state.server_job and not state.connected and not state.start_pending then
    state.start_pending = true
    vim.defer_fn(function()
      state.start_pending = false
      if not state.connected and not state.server_job then
        M.start()
      end
    end, 900)
  end
end

function M.close()
  if is_valid_window(state.window) then
    vim.api.nvim_win_close(state.window, true)
  end
  state.window = nil
end

function M.toggle()
  if is_valid_window(state.window) then
    M.close()
  else
    M.open()
  end
end

function M.prompt(opts)
  ensure_setup()
  local context = capture_prompt_context(opts)
  M.open()

  local text = prompt_text(opts, context)
  if not text or text == "" then
    return
  end

  add_message("you", text)
  render()
  send_agent_message({
    type = "prompt",
    text = text,
    parts = {
      { type = "text", text = text },
    },
  })
end

function M.review_file()
  local path = current_relative_path()
  if not path then
    notify("Current buffer has no file path.", vim.log.levels.WARN)
    return
  end
  M.prompt({ args = "Review this file and call out bugs, risks, and missing tests: @" .. path })
end

function M.review_diff()
  local diff = table.concat(vim.fn.systemlist({ "git", "diff", "--", current_relative_path() or "." }), "\n")
  if vim.v.shell_error ~= 0 or diff == "" then
    notify("No git diff found for the current target.", vim.log.levels.WARN)
    return
  end
  M.prompt({
    args = "Review this diff. Prioritize correctness bugs and risky behavior.\n\n```diff\n" .. diff .. "\n```",
  })
end

function M.cancel()
  send_agent_message({ type = "cancelPrompt" })
end

function M.new_session()
  send_agent_message({ type = "resetSession" })
end

function M.load_session(session_id)
  local id = session_id
  if not id or id == "" then
    id = vim.fn.input("AgenCope session id: ")
  end
  if id and id ~= "" then
    send_agent_message({ type = "loadSession", sessionId = id })
  end
end

function M.permission(decision)
  local pending = latest_pending_permission()
  if not pending then
    notify("No pending AgenCope permission request.", vim.log.levels.WARN)
    return
  end
  send_agent_message({
    type = "permission",
    requestId = pending.requestId,
    decision = decision,
  })
  pending.status = decision
  add_message("system", "Permission " .. decision .. ": " .. permission_label(pending))
  render()
end

function M.stop()
  if state.bridge_job then
    write_bridge({ type = "exit" })
    vim.fn.jobstop(state.bridge_job)
    state.bridge_job = nil
  end
  if state.server_job then
    vim.fn.jobstop(state.server_job)
    state.server_job = nil
  end
end

local function handle_bridge_line(line)
  if not line or line == "" then
    return
  end

  local ok, payload = pcall(json_decode, line)
  if not ok or type(payload) ~= "table" then
    add_message("system", "Invalid sidecar output: " .. line)
    render()
    return
  end

  if payload.type == "open" then
    state.connected = true
    state.connecting = false
    state.status = "connected"
    add_message("system", "Connected to AgenCope.")
    flush_pending_messages()
  elseif payload.type == "close" then
    state.connected = false
    state.connecting = false
    state.status = "closed"
    add_message("system", "AgenCope connection closed.")
  elseif payload.type == "error" then
    state.connecting = false
    state.status = "error"
    add_message("error", payload.message or "AgenCope bridge error.")
  elseif payload.type == "message" then
    handle_server_message(payload.message)
  end

  render()
end

function handle_server_message(message)
  if type(message) ~= "table" then
    return
  end

  if message.type == "state" then
    local server = message.state or {}
    state.server = server
    state.prompt_status = server.promptStatus or state.prompt_status
    state.status = server.connection or state.status
    if server.session then
      state.session_id = server.session.sessionId
    end
    return
  end

  if message.type ~= "event" or type(message.event) ~= "table" then
    return
  end

  handle_event(message.event)
end

function handle_event(event)
  if event.type == "user_prompt" then
    return
  end

  if event.type == "agent_message_chunk" then
    append_message_chunk("grok", event.text or "")
  elseif event.type == "agent_thought_chunk" then
    if state.config.show_thoughts then
      append_message_chunk("thought", event.text or "")
    end
  elseif event.type == "tool_call" then
    upsert_tool(normalize_tool_event(event))
  elseif event.type == "plan_updated" then
    state.plan = event.entries or {}
  elseif event.type == "permission_requested" then
    table.insert(state.permissions, 1, event)
    trim(state.permissions, 5)
  elseif event.type == "permission_audit" then
    add_message("system", event.summary or "Permission updated.")
  elseif event.type == "prompt_result" then
    add_message("system", event.summary or ("Prompt " .. tostring(event.status)))
  elseif event.type == "error" then
    add_message("error", event.message or "AgenCope error.")
  elseif event.type == "session_ready" then
    if event.session then
      state.session_id = event.session.sessionId
    end
    add_message("system", "Session ready: " .. (state.session_id or "new session"))
  elseif event.type == "runtime_activity" then
    upsert_tool(normalize_runtime_activity(event))
  end
end

function render()
  if not is_valid_buffer(state.buffer) then
    return
  end

  local lines = {}
  local width = buffer_width()
  push(lines, " AgenCope.nvim  " .. status_text())
  push(lines, string.rep("─", width))
  push(lines, "")

  for _, message in ipairs(state.messages) do
    render_message(lines, message, width)
  end

  if #state.tools > 0 then
    push(lines, "")
    push(lines, " TOOL CALLS")
    for i = #state.tools, 1, -1 do
      local tool = state.tools[i]
      local suffix = tool.meta ~= "" and ("  " .. tool.meta) or ""
      push(lines, string.format("  %s %-11s %s%s", tool.icon, tool.action, tool.label, suffix))
    end
  end

  if #state.plan > 0 then
    push(lines, "")
    push(lines, " PLAN")
    for index, item in ipairs(state.plan) do
      push(lines, string.format("  %d. [%s] %s", index, item.status or "todo", item.text or ""))
    end
  end

  local permission = latest_pending_permission()
  if permission then
    push(lines, "")
    push(lines, " PERMISSION REQUIRED")
    push(lines, "  " .. permission_label(permission))
    push(lines, "  :AgenCopeApprove    :AgenCopeDeny")
    push(lines, "  buffer keys: a approve | d deny | q close")
  end

  push(lines, "")
  push(lines, string.rep("─", width))
  push(lines, " :AgenCopePrompt      send prompt")
  push(lines, " :AgenCopeReviewFile  review current file")
  push(lines, " :AgenCopeReviewDiff  review current diff")
  push(lines, " :AgenCopeCancel      cancel running prompt")

  lines = fit_lines(lines, width)

  vim.bo[state.buffer].modifiable = true
  vim.api.nvim_buf_set_lines(state.buffer, 0, -1, false, lines)
  vim.bo[state.buffer].modifiable = false
  apply_highlights(lines)
end

function render_message(lines, message, width)
  local label = string.upper(message.role)
  push(lines, " " .. label)
  if message.role == "grok" then
    render_markdown(lines, message.text, width - 3)
  else
    for _, line in ipairs(wrap_words(message.text, width - 3)) do
      push(lines, "  " .. line)
    end
  end
  push(lines, "")
end

function apply_highlights(lines)
  if not is_valid_buffer(state.buffer) then
    return
  end

  local ns = vim.api.nvim_create_namespace("agencope.nvim")
  vim.api.nvim_buf_clear_namespace(state.buffer, ns, 0, -1)

  for index, line in ipairs(lines) do
    local row = index - 1
    if line:match("^ AgenCope") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Title", row, 0, -1)
    elseif line:match("^ YOU") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Question", row, 0, -1)
    elseif line:match("^ GROK") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "String", row, 0, -1)
    elseif line:match("^ THOUGHT") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Comment", row, 0, -1)
    elseif line:match("^ ERROR") or line:match("^ PERMISSION") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "WarningMsg", row, 0, -1)
    elseif line:match("^ TOOL") or line:match("^ PLAN") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Identifier", row, 0, -1)
    elseif line:match("^  ✓") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "String", row, 0, -1)
    elseif line:match("^  ◐") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Identifier", row, 0, -1)
    elseif line:match("^  ✗") or line:match("^  !") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "WarningMsg", row, 0, -1)
    elseif line:match("^  ▸") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Title", row, 0, -1)
    elseif line:match("^  │") or line:match("^  ┌") or line:match("^  └") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Comment", row, 0, -1)
    elseif line:match("^  •") or line:match("^  %d+%.") then
      vim.api.nvim_buf_add_highlight(state.buffer, ns, "Special", row, 0, 5)
    end
  end
end

function ensure_window()
  if is_valid_window(state.window) then
    return
  end

  if not is_valid_buffer(state.buffer) then
    state.buffer = vim.api.nvim_create_buf(false, true)
    vim.bo[state.buffer].bufhidden = "hide"
    vim.bo[state.buffer].buftype = "nofile"
    vim.bo[state.buffer].filetype = "agencope"
    vim.bo[state.buffer].modifiable = false
    vim.api.nvim_buf_set_name(state.buffer, "AgenCope")
    map_buffer_keys(state.buffer)
  end

  if state.config.split == "left" then
    vim.cmd("topleft vertical " .. tostring(state.config.width) .. "new")
  else
    vim.cmd("botright vertical " .. tostring(state.config.width) .. "new")
  end
  state.window = vim.api.nvim_get_current_win()
  vim.api.nvim_win_set_buf(state.window, state.buffer)
  vim.wo[state.window].number = false
  vim.wo[state.window].relativenumber = false
  vim.wo[state.window].signcolumn = "no"
  vim.wo[state.window].wrap = false
  vim.wo[state.window].linebreak = false
end

function map_buffer_keys(buffer)
  local opts = { buffer = buffer, nowait = true, silent = true }
  vim.keymap.set("n", "q", M.close, opts)
  vim.keymap.set("n", "a", function() M.permission("approved") end, opts)
  vim.keymap.set("n", "d", function() M.permission("denied") end, opts)
  vim.keymap.set("n", "c", M.cancel, opts)
  vim.keymap.set("n", "p", function() M.prompt({ args = vim.fn.input("AgenCope prompt: ") }) end, opts)
end

function start_bridge()
  if state.bridge_job then
    return
  end

  state.bridge_job = vim.fn.jobstart(state.config.bridge_cmd, {
    cwd = state.config.agencope_root,
    stdout_buffered = false,
    stderr_buffered = false,
    on_stdout = function(_, data)
      handle_bridge_stdout(data)
    end,
    on_stderr = function(_, data)
      append_process_lines("sidecar", data)
    end,
    on_exit = function(_, code)
      state.bridge_job = nil
      state.connected = false
      if code ~= 0 then
        add_message("error", "AgenCope sidecar exited with code " .. tostring(code) .. ".")
      end
      render()
    end,
  })

  if state.bridge_job <= 0 then
    state.bridge_job = nil
    notify("Failed to start AgenCope sidecar.", vim.log.levels.ERROR)
  end
end

function write_bridge(payload)
  ensure_setup()
  start_bridge()
  if not state.bridge_job then
    return
  end
  vim.fn.chansend(state.bridge_job, json_encode(payload) .. "\n")
end

function send_agent_message(message)
  if state.connected then
    write_bridge({ type = "send", message = message })
    return
  end

  table.insert(state.pending_messages, message)
  if not state.connecting then
    M.connect()
  end
end

function flush_pending_messages()
  while state.connected and #state.pending_messages > 0 do
    local message = table.remove(state.pending_messages, 1)
    write_bridge({ type = "send", message = message })
  end
end

function prompt_text(opts, context)
  opts = opts or {}
  context = context or {}
  if opts.args and opts.args ~= "" then
    return with_current_file_context(opts.args, context)
  end

  if opts.range and opts.range > 0 then
    local path = context.path or "[buffer]"
    return "Use this selection from " .. path .. ":\n\n```\n" .. table.concat(context.selection or {}, "\n") .. "\n```"
  end

  return with_current_file_context(vim.fn.input("AgenCope prompt: "), context)
end

function capture_prompt_context(opts)
  opts = opts or {}
  local buffer = vim.api.nvim_get_current_buf()
  local path = current_relative_path_for_buffer(buffer)
  local selection = nil

  if opts.range and opts.range > 0 then
    selection = vim.api.nvim_buf_get_lines(buffer, opts.line1 - 1, opts.line2, false)
  end

  return {
    path = path,
    selection = selection,
  }
end

function with_current_file_context(text, context)
  if not text or text == "" then
    return text
  end
  if not state.config.include_current_file or not context.path then
    return text
  end
  if text:find("@", 1, true) then
    return text
  end
  return text .. "\n\nCurrent file: @" .. context.path
end

function status_text()
  local parts = {
    state.connected and "connected" or state.status,
    "prompt " .. tostring(state.prompt_status),
  }
  if state.session_id then
    table.insert(parts, "session " .. short_id(state.session_id))
  end
  return table.concat(parts, " | ")
end

function short_id(value)
  local text = tostring(value or "")
  if #text <= 18 then
    return text
  end
  return text:sub(1, 8) .. "…" .. text:sub(-6)
end

function websocket_url()
  return string.format("ws://%s:%s/ws", state.config.host, state.config.port)
end

function client_id()
  return "client-nvim-" .. tostring(vim.fn.getpid())
end

function infer_agencope_root()
  local source = debug.getinfo(1, "S").source
  local path = source:sub(1, 1) == "@" and source:sub(2) or source
  return vim.fn.fnamemodify(path, ":p:h:h:h:h:h")
end

function current_relative_path()
  return current_relative_path_for_buffer(0)
end

function current_relative_path_for_buffer(buffer)
  local path = vim.api.nvim_buf_get_name(buffer)
  if path == "" then
    return nil
  end
  return vim.fn.fnamemodify(path, ":.")
end

function latest_pending_permission()
  for _, permission in ipairs(state.permissions) do
    if permission.status == "pending" and permission.requestId ~= nil then
      return permission
    end
  end
  return nil
end

function permission_label(permission)
  return string.format(
    "%s | risk %s | %s",
    permission.method or "permission",
    permission.risk or "unknown",
    permission.summary or "approval requested"
  )
end

function append_process_lines(source, data)
  for _, line in ipairs(data or {}) do
    if line and line ~= "" then
      add_message("system", source .. ": " .. line)
    end
  end
  render()
end

function handle_bridge_stdout(data)
  for _, chunk in ipairs(data or {}) do
    if chunk and chunk ~= "" then
      state.bridge_partial = state.bridge_partial .. chunk .. "\n"
    end
  end

  while true do
    local newline = state.bridge_partial:find("\n", 1, true)
    if not newline then
      break
    end
    local line = state.bridge_partial:sub(1, newline - 1)
    state.bridge_partial = state.bridge_partial:sub(newline + 1)
    handle_bridge_line(line)
  end
end

function normalize_tool_event(event)
  local args = as_table(event.arguments)
  local details = as_table(event.details)
  local raw_name = meaningful_string(event.name)
  local target = first_meaningful(
    event.target,
    args.path,
    args.file,
    args.filePath,
    args.filename,
    args.cwd,
    args.command,
    args.cmd,
    args.query,
    args.pattern,
    details.target,
    details.path,
    details.command,
    details.query
  )
  local label = first_meaningful(
    target,
    raw_name,
    event.summary,
    event.label,
    event.method
  )

  if not label then
    return nil
  end

  local action = action_from_tool(raw_name or event.category or label)
  return {
    key = first_meaningful(event.taskId, action .. ":" .. label, event.id),
    icon = status_icon(event.status),
    action = action,
    label = compact_label(label),
    meta = tool_meta(event),
  }
end

function normalize_runtime_activity(event)
  local label = first_meaningful(
    event.target,
    event.label,
    event.summary,
    event.kind
  )

  if not label then
    return nil
  end

  return {
    key = first_meaningful(event.taskId, (event.kind or "activity") .. ":" .. label, event.id),
    icon = status_icon(event.status),
    action = action_from_tool(event.kind or event.label or label),
    label = compact_label(label),
    meta = tool_meta(event),
  }
end

function upsert_tool(tool)
  if not tool or not tool.label or tool.label == "" then
    return
  end

  local key = tool.key or (tool.action .. ":" .. tool.label)
  local existing = state.tool_keys[key]
  if existing and state.tools[existing] then
    state.tools[existing] = tool
    return
  end

  table.insert(state.tools, tool)
  rebuild_tool_keys()
  trim_tools(8)
end

function rebuild_tool_keys()
  state.tool_keys = {}
  for index, tool in ipairs(state.tools) do
    if tool.key then
      state.tool_keys[tool.key] = index
    end
  end
end

function trim_tools(max)
  while #state.tools > max do
    local removed = table.remove(state.tools, 1)
    if removed and removed.key then
      state.tool_keys[removed.key] = nil
    end
  end
  rebuild_tool_keys()
end

function action_from_tool(value)
  local text = tostring(value or ""):lower()
  text = text:gsub("^x%.ai/", "")

  if text:find("grep", 1, true) or text:find("search", 1, true) or text:find("rg", 1, true) then
    return "search"
  end
  if text:find("read", 1, true) or text:find("open", 1, true) or text:find("cat", 1, true) then
    return "read"
  end
  if text:find("write", 1, true) or text:find("edit", 1, true) or text:find("patch", 1, true) then
    return "write"
  end
  if text:find("terminal", 1, true) or text:find("shell", 1, true) or text:find("command", 1, true) or text:find("run", 1, true) then
    return "run"
  end
  if text:find("diff", 1, true) then
    return "diff"
  end
  if text:find("list", 1, true) or text:find("ls", 1, true) then
    return "list"
  end
  if text:find("mcp", 1, true) then
    return "mcp"
  end
  if text:find("task", 1, true) or text:find("agent", 1, true) then
    return "task"
  end
  return "tool"
end

function status_icon(status)
  local value = tostring(status or ""):lower()
  if value == "completed" or value == "complete" or value == "done" or value == "success" or value == "succeeded" then
    return "✓"
  end
  if value == "running" or value == "pending" or value == "started" or value == "in_progress" then
    return "◐"
  end
  if value == "failed" or value == "error" then
    return "✗"
  end
  if value == "blocked" or value == "denied" or value == "unsupported" then
    return "!"
  end
  return "•"
end

function tool_meta(event)
  local parts = {}
  local risk = meaningful_string(event.risk)
  local category = meaningful_string(event.category or event.kind)
  if category then
    table.insert(parts, category)
  end
  if risk and risk ~= category then
    table.insert(parts, risk)
  end
  return table.concat(parts, " / ")
end

function first_meaningful(...)
  for index = 1, select("#", ...) do
    local text = meaningful_string(select(index, ...))
    if text then
      return text
    end
  end
  return nil
end

function meaningful_string(value)
  if type(value) ~= "string" then
    return nil
  end
  local text = trim_string(value)
  if text == "" then
    return nil
  end
  local lower = text:lower()
  if lower == "unknown" or lower == "tool" or lower == "undefined" or lower == "null" then
    return nil
  end
  return text
end

function compact_label(value)
  local text = trim_string(tostring(value or ""))
  text = text:gsub("^x%.ai/", "")
  text = text:gsub("\n", " ")
  text = text:gsub("%s+", " ")
  if #text > 72 then
    return text:sub(1, 69) .. "..."
  end
  return text
end

function as_table(value)
  return type(value) == "table" and value or {}
end

function add_message(role, text)
  if not text or text == "" then
    return
  end
  table.insert(state.messages, { role = role, text = text })
  trim(state.messages, 12)
end

function append_message_chunk(role, text)
  if not text or text == "" then
    return
  end

  local latest = state.messages[#state.messages]
  if latest and latest.role == role then
    latest.text = latest.text .. text
  else
    table.insert(state.messages, { role = role, text = text })
    trim(state.messages, 12)
  end
end

function render_markdown(lines, text, width)
  local in_code = false
  local code_lang = ""
  local paragraph = {}

  local function flush_paragraph()
    if #paragraph == 0 then
      return
    end
    local joined = table.concat(paragraph, " ")
    joined = strip_inline_markdown(joined)
    for _, wrapped in ipairs(wrap_words(joined, width)) do
      push(lines, "  " .. wrapped)
    end
    paragraph = {}
  end

  for raw in tostring(text):gmatch("([^\n]*)\n?") do
    local line = raw:gsub("\r", "")
    local fence = line:match("^%s*```%s*([%w_-]*)")
    if fence then
      flush_paragraph()
      if in_code then
        push(lines, "  └" .. string.rep("─", math.max(width - 1, 8)))
        in_code = false
        code_lang = ""
      else
        code_lang = fence ~= "" and fence or "code"
        push(lines, "  ┌─ " .. code_lang)
        in_code = true
      end
    elseif in_code then
      push(lines, "  │ " .. line)
    elseif trim_string(line) == "" then
      flush_paragraph()
      if #lines > 0 and lines[#lines] ~= "" then
        push(lines, "")
      end
    else
      local heading = line:match("^%s*#+%s+(.+)$")
      local bullet = line:match("^%s*[-*+]%s+(.+)$")
      local number, numbered = line:match("^%s*(%d+)[%.)]%s+(.+)$")
      local quote = line:match("^%s*>%s?(.+)$")

      if heading then
        flush_paragraph()
        push(lines, "  ▸ " .. strip_inline_markdown(heading))
      elseif bullet then
        flush_paragraph()
        render_wrapped_prefix(lines, "  • ", "    ", strip_inline_markdown(bullet), width)
      elseif number and numbered then
        flush_paragraph()
        local prefix = "  " .. number .. ". "
        render_wrapped_prefix(lines, prefix, string.rep(" ", #prefix), strip_inline_markdown(numbered), width)
      elseif quote then
        flush_paragraph()
        render_wrapped_prefix(lines, "  │ ", "  │ ", strip_inline_markdown(quote), width)
      else
        table.insert(paragraph, trim_string(line))
      end
    end
  end

  flush_paragraph()
  if in_code then
    push(lines, "  └" .. string.rep("─", math.max(width - 1, 8)))
  end
end

function render_wrapped_prefix(lines, first_prefix, next_prefix, text, width)
  local available = math.max(width - #first_prefix, 18)
  local wrapped = wrap_words(text, available)
  for index, line in ipairs(wrapped) do
    if index == 1 then
      push(lines, first_prefix .. line)
    else
      push(lines, next_prefix .. line)
    end
  end
end

function trim(list, max)
  while #list > max do
    table.remove(list, 1)
  end
end

function wrap(text, width)
  width = math.max(width or 70, 24)
  local lines = {}
  for raw in tostring(text):gmatch("([^\n]*)\n?") do
    if raw == "" then
      table.insert(lines, "")
    else
      local line = raw
      while #line > width do
        table.insert(lines, line:sub(1, width))
        line = line:sub(width + 1)
      end
      table.insert(lines, line)
    end
  end
  if #lines == 0 then
    return { "" }
  end
  return lines
end

function wrap_words(text, width)
  width = math.max(width or 70, 24)
  local output = {}

  for raw in tostring(text):gmatch("([^\n]*)\n?") do
    local line = trim_string(raw)
    if line == "" then
      table.insert(output, "")
    else
      local current = ""
      for word in line:gmatch("%S+") do
        if current == "" then
          current = word
        elseif #current + #word + 1 <= width then
          current = current .. " " .. word
        else
          table.insert(output, current)
          current = word
        end
      end
      if current ~= "" then
        table.insert(output, current)
      end
    end
  end

  if #output == 0 then
    return { "" }
  end
  return output
end

function strip_inline_markdown(text)
  local value = tostring(text or "")
  value = value:gsub("%*%*(.-)%*%*", "%1")
  value = value:gsub("__(.-)__", "%1")
  value = value:gsub("`([^`]+)`", "%1")
  value = value:gsub("%[(.-)%]%((.-)%)", "%1")
  return trim_string(value)
end

function trim_string(value)
  local text = tostring(value or "")
  text = text:gsub("^%s+", "")
  text = text:gsub("%s+$", "")
  return text
end

function buffer_width()
  if is_valid_window(state.window) then
    return math.max(vim.api.nvim_win_get_width(state.window) - 1, 40)
  end
  return state.config.width
end

function push(lines, line)
  table.insert(lines, line)
end

function fit_lines(lines, width)
  local fitted = {}
  for _, line in ipairs(lines) do
    table.insert(fitted, fit_line(line, width))
  end
  return fitted
end

function fit_line(line, width)
  if vim.fn.strdisplaywidth(line) <= width then
    return line
  end
  if width <= 1 then
    return ""
  end

  local suffix = "…"
  local max_chars = vim.fn.strchars(line)
  local result = ""
  for index = 1, max_chars do
    local candidate = vim.fn.strcharpart(line, 0, index) .. suffix
    if vim.fn.strdisplaywidth(candidate) > width then
      break
    end
    result = candidate
  end
  return result ~= "" and result or suffix
end

function joinpath(...)
  return table.concat({ ... }, "/")
end

function json_encode(payload)
  if vim.json and vim.json.encode then
    return vim.json.encode(payload)
  end
  return vim.fn.json_encode(payload)
end

function json_decode(line)
  if vim.json and vim.json.decode then
    return vim.json.decode(line)
  end
  return vim.fn.json_decode(line)
end

function is_valid_buffer(buffer)
  return buffer and vim.api.nvim_buf_is_valid(buffer)
end

function is_valid_window(window)
  return window and vim.api.nvim_win_is_valid(window)
end

function notify(message, level)
  vim.notify(message, level or vim.log.levels.INFO, { title = "AgenCope" })
end

function ensure_setup()
  if not state.config then
    M.setup({})
  end
end

return M
