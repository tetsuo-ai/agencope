import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DISPLAY_VALUE_MAX_BYTES,
  discoverMcpServers,
  discoverProjectMcpServers,
  inferGrokModel,
  isAllowedOrigin,
  loadConfig,
  parseArgs,
  parseBoolean,
  parseGrokMcpConfigToml,
  parseMcpServers,
  redactSecrets,
  sanitizeForDisplay
} from "../../server/config";

describe("config", () => {
  it("uses local-only safe defaults", () => {
    const config = loadConfig({}, process.cwd());

    expect(config.host).toBe("127.0.0.1");
    expect(config.grokBin).toBe("grok");
    expect(config.grokArgs).toEqual(["agent", "stdio"]);
    expect(config.model).toBe("grok-build");
    expect(config.debugRaw).toBe(false);
    expect(config.requestTimeoutMs).toBe(30_000);
    expect(config.promptTimeoutMs).toBe(600_000);
    expect(config.yoloWarning).toBe(false);
    expect(config.mcpServers).toEqual([]);
  });

  it("parses request and prompt timeouts", () => {
    const config = loadConfig(
      {
        AGENTSCOPE_REQUEST_TIMEOUT_MS: "25",
        AGENTSCOPE_PROMPT_TIMEOUT_MS: "50",
        AGENTSCOPE_PORT: "6000",
        AGENTSCOPE_WORKSPACE: ".",
        AGENTSCOPE_GROK_BIN: "custom-grok",
        AGENTSCOPE_SESSION_ID: "  existing-session  ",
        AGENTSCOPE_DEBUG_RAW: "yes",
        AGENTSCOPE_READ_ONLY_PROMPT: "0",
        AGENTSCOPE_ENABLE_LOCAL_STATE: "on",
        AGENTSCOPE_ENABLE_DAD_PANEL: "true",
        AGENTSCOPE_DEFAULT_PROMPT_MODE: "normal"
      },
      process.cwd()
    );

    expect(config.port).toBe(6000);
    expect(config.workspace).toBe(process.cwd());
    expect(config.grokBin).toBe("custom-grok");
    expect(config.sessionId).toBe("existing-session");
    expect(config.debugRaw).toBe(true);
    expect(config.readOnlyPrompt).toBe(false);
    expect(config.enableLocalState).toBe(true);
    expect(config.enableDadPanel).toBe(true);
    expect(config.defaultPromptMode).toBe("normal");
    expect(config.requestTimeoutMs).toBe(25);
    expect(config.promptTimeoutMs).toBe(50);
  });

  it("falls back for invalid numeric config and blank booleans", () => {
    const config = loadConfig(
      {
        AGENTSCOPE_PORT: "70000",
        AGENTSCOPE_REQUEST_TIMEOUT_MS: "-1",
        AGENTSCOPE_PROMPT_TIMEOUT_MS: "not-a-number",
        AGENTSCOPE_DEBUG_RAW: "",
        AGENTSCOPE_SESSION_ID: "   "
      },
      process.cwd()
    );

    expect(config.port).toBe(5179);
    expect(config.requestTimeoutMs).toBe(30_000);
    expect(config.promptTimeoutMs).toBe(600_000);
    expect(config.debugRaw).toBe(false);
    expect(config.sessionId).toBeNull();
    expect(parseBoolean(undefined, true)).toBe(true);
    expect(parseBoolean("off", true)).toBe(false);
  });

  it("detects yolo args", () => {
    const config = loadConfig(
      { AGENTSCOPE_GROK_ARGS: "agent stdio --yolo" },
      process.cwd()
    );

    expect(config.yoloWarning).toBe(true);
  });

  it("parses quoted Grok args", () => {
    expect(parseArgs('agent stdio --model "grok-build"')).toEqual([
      "agent",
      "stdio",
      "--model",
      "grok-build"
    ]);
    expect(parseArgs("")).toEqual([]);
  });

  it("infers active Grok model metadata from CLI, env, user config, and defaults", () => {
    const home = mkdtempSync(join(tmpdir(), "agentscope-model-home-"));
    mkdirSync(join(home, ".grok"), { recursive: true });
    writeFileSync(join(home, ".grok/config.toml"), `
[models]
default = "configured-model"
`);

    expect(inferGrokModel(["agent", "stdio", "--model", "cli-model"], home, {})).toBe("cli-model");
    expect(inferGrokModel(["agent", "stdio", "-m", "short-model"], home, {})).toBe("short-model");
    expect(inferGrokModel(["agent", "stdio", "--model=inline-model"], home, {})).toBe("inline-model");
    expect(inferGrokModel(["agent", "stdio", "--model", "--debug"], "", {})).toBe("grok-build");
    expect(inferGrokModel(["agent", "stdio", "--model="], "", {})).toBe("grok-build");
    expect(inferGrokModel(["agent", "stdio"], home, { GROK_MODEL: " env-model " })).toBe("env-model");
    expect(inferGrokModel(["agent", "stdio"], home, {})).toBe("configured-model");
    writeFileSync(join(home, ".grok/config.toml"), `
[models]
default = 123
`);
    expect(inferGrokModel(["agent", "stdio"], home, {})).toBe("grok-build");
    expect(inferGrokModel(["agent", "stdio"], "", {})).toBe("grok-build");

    rmSync(home, { recursive: true, force: true });
  });

  it("refuses non-local origins", () => {
    const config = loadConfig({}, process.cwd());

    expect(isAllowedOrigin(undefined, config.allowedOrigins)).toBe(true);
    expect(isAllowedOrigin("http://127.0.0.1:5173", config.allowedOrigins)).toBe(true);
    expect(isAllowedOrigin("http://localhost:5173", config.allowedOrigins)).toBe(true);
    expect(isAllowedOrigin("not a url", config.allowedOrigins)).toBe(false);
    expect(isAllowedOrigin("https://example.com", config.allowedOrigins)).toBe(false);
  });

  it("redacts obvious secrets", () => {
    expect(
      redactSecrets({
        Authorization: "Bearer secret",
        nested: { api_key: "sk-test", safe: "value" }
      })
    ).toEqual({
      Authorization: "[redacted]",
      nested: { api_key: "[redacted]", safe: "value" }
    });
  });

  it("parses MCP server metadata with redaction", () => {
    const servers = parseMcpServers(
      JSON.stringify([
        {
          name: "local",
          command: "node",
          args: ["server.js"],
          env: { API_KEY: "sk-test", PATH: "${HOME}/bin" },
          headers: { Authorization: "Bearer token" },
          enabled: true,
          status: "running",
          tools: [
            {
              name: "read_repo",
              description: "Read repository",
              risk: "read",
              inputSchema: {
                type: "object",
                required: ["path"],
                properties: { path: { type: "string" }, ignored: false }
              },
              output_schema: { type: "object", properties: { contents: { type: "string" } } }
            }
          ],
          resources: [
            { uri: "file:///repo", name: "Repo", mime_type: "text/plain" },
            { uri: "file:///cache", mimeType: "application/json" },
            { uri: "file:///plain" },
            {}
          ],
          prompts: [
            { name: "review", description: "Review", arguments: ["path", 1] },
            { name: "plain" },
            {}
          ],
          capabilities: { tools: true, resources: true, prompts: false, sampling: "no" }
        },
        {
          name: "remote",
          url: "https://user:secret@example.com/mcp",
          transport: "sse",
          enabled: false,
          env: ["not", "a", "record"],
          headers: { cookie: "session=secret" }
        },
        {
          name: "http-type",
          transport: "http",
          url: "Bearer secret",
          startup_timeout_sec: 30,
          tool_timeout_sec: 120,
          tool_timeouts: { slow_analysis: 300 },
          oauth_status: "required",
          tools: [{}]
        },
        null,
        [],
        {
          args: [1, "two"],
          command: 42
        }
      ])
    );

    expect(servers[0]).toMatchObject({
      name: "local",
      source: "env",
      sourcePath: "AGENTSCOPE_MCP_SERVERS_JSON",
      transport: "stdio",
      command: "node",
      args: ["server.js"],
      env: { API_KEY: "[redacted]", PATH: "${HOME}/bin" },
      envExpansion: "references",
      headers: { Authorization: "[redacted]" },
      enabled: true,
      status: "running",
      tools: [
        {
          name: "read_repo",
          description: "Read repository",
          risk: "read",
          inputSchema: { type: "object", required: ["path"], properties: ["path", "ignored"] },
          outputSchema: { type: "object", properties: ["contents"] }
        }
      ],
      resources: [
        { uri: "file:///repo", name: "Repo", mimeType: "text/plain" },
        { uri: "file:///cache", mimeType: "application/json" },
        { uri: "file:///plain", mimeType: undefined }
      ],
      prompts: [
        { name: "review", description: "Review", arguments: ["path"] },
        { name: "plain", arguments: undefined }
      ],
      capabilities: { tools: true, resources: true, prompts: false, sampling: undefined }
    });
    expect(servers[1]).toMatchObject({
      name: "remote",
      source: "env",
      transport: "sse",
      url: "https://redacted:redacted@example.com/mcp",
      enabled: false,
      status: "disabled",
      envExpansion: "none",
      headers: { cookie: "[redacted]" }
    });
    expect(servers[2]).toMatchObject({
      name: "http-type",
      transport: "http",
      url: "[redacted]",
      enabled: true,
      status: "unknown",
      envExpansion: "none",
      startupTimeoutSec: 30,
      toolTimeoutSec: 120,
      toolTimeouts: { slow_analysis: 300 },
      oauthStatus: "required",
      tools: [{ name: "unnamed" }]
    });
    expect(servers[3]).toMatchObject({
      name: "unnamed",
      command: undefined,
      args: ["1", "two"],
      enabled: true,
      transport: "unknown",
      status: "unknown"
    });
    expect(
      parseMcpServers(JSON.stringify([{ name: "empty-meta", tools: [{ name: "x", inputSchema: {} }], capabilities: { tools: "yes" } }]))
    ).toMatchObject([{ name: "empty-meta", tools: [{ name: "x", inputSchema: undefined }], capabilities: undefined }]);
  });

  it("normalizes MCP status aliases", () => {
    const servers = parseMcpServers(JSON.stringify([
      { name: "connected", command: "node", status: "connected" },
      { name: "disconnected", command: "node", status: "disconnected" },
      { name: "disabled-status", command: "node", status: "disabled" },
      { name: "auth-underscore", command: "node", status: "auth_error" },
      { name: "auth-dash", command: "node", status: "auth-error" },
      { name: "crashed", command: "node", status: "crashed" },
      { name: "crash", command: "node", status: "crash" },
      { name: "error", command: "node", status: "error" },
      { name: "unknown", command: "node", status: "unknown" }
    ]));

    expect(servers.map((server) => [server.name, server.status])).toEqual([
      ["connected", "running"],
      ["disconnected", "stopped"],
      ["disabled-status", "disabled"],
      ["auth-underscore", "auth_error"],
      ["auth-dash", "auth_error"],
      ["crashed", "crashed"],
      ["crash", "crashed"],
      ["error", "crashed"],
      ["unknown", "unknown"]
    ]);
  });

  it("ignores invalid MCP JSON and non-array MCP config", () => {
    expect(parseMcpServers("{")).toEqual([]);
    expect(parseMcpServers("null")).toEqual([]);
    expect(parseMcpServers(JSON.stringify({ name: "not-array" }))).toEqual([]);
  });

  it("discovers project MCP config files with source metadata", () => {
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-mcp-"));
    try {
      mkdirSync(join(workspace, ".git"));
      mkdirSync(join(workspace, ".grok"));
      writeFileSync(
        join(workspace, ".mcp.json"),
        JSON.stringify({
          mcpServers: {
            project: {
              command: "node",
              args: ["project.js"],
              env: { TOKEN: "xai-secret" }
            }
          }
        })
      );
      writeFileSync(
        join(workspace, ".claude.json"),
        JSON.stringify({
          mcpServers: [
            {
              name: "claude-http",
              url: "http://127.0.0.1:3000/mcp",
              type: "streamable_http",
              status: "disconnected",
              tools: [{ name: "list_sessions" }]
            }
          ]
        })
      );
      writeFileSync(
        join(workspace, ".grok/config.toml"),
        `
[mcp_servers.project]
url = "https://user:secret@example.com/mcp"
enabled = true
startup_timeout_sec = 30
tool_timeout_sec = 120
tool_timeouts = { slow_analysis = 300, quick_lookup = 10 }
oauth_status = "required"

[mcp_servers.project.headers]
Authorization = "Bearer local"
        `
      );

      expect(discoverProjectMcpServers(workspace)).toMatchObject([
        {
          name: "claude-http",
          source: "claude-json",
          sourcePath: join(workspace, ".claude.json"),
          transport: "streamable_http",
          url: "http://127.0.0.1:3000/mcp",
          status: "stopped",
          tools: [{ name: "list_sessions" }]
        },
        {
          name: "project",
          source: "grok-project-toml",
          sourcePath: join(workspace, ".grok/config.toml"),
          transport: "http",
          url: "https://redacted:redacted@example.com/mcp",
          headers: { Authorization: "[redacted]" },
          startupTimeoutSec: 30,
          toolTimeoutSec: 120,
          toolTimeouts: { slow_analysis: 300, quick_lookup: 10 },
          oauthStatus: "required",
          status: "unknown"
        }
      ]);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("discovers global and project Grok MCP config with source priority", () => {
    const home = mkdtempSync(join(tmpdir(), "agentscope-home-"));
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-native-mcp-"));
    const child = join(workspace, "packages/app");
    try {
      mkdirSync(join(home, ".grok"), { recursive: true });
      mkdirSync(join(workspace, ".git"));
      mkdirSync(join(workspace, ".grok"));
      mkdirSync(join(child, ".grok"), { recursive: true });
      writeFileSync(
        join(home, ".grok/config.toml"),
        `
[mcp_servers.shared]
command = "global"
args = ["--token", "sk-hidden"]

[mcp_servers.user-only]
url = "https://global.example.com/mcp"
        `
      );
      writeFileSync(
        join(workspace, ".grok/config.toml"),
        `
[mcp_servers.shared]
command = "repo"
startup_timeout_sec = 15
        `
      );
      writeFileSync(
        join(child, ".grok/config.toml"),
        `
[mcp_servers.shared]
command = "child"
tool_timeout_sec = 75
oauth_status = "authenticated"
        `
      );

      expect(discoverMcpServers(child, { HOME: home })).toMatchObject([
        {
          name: "user-only",
          source: "grok-user-toml",
          sourcePath: join(home, ".grok/config.toml"),
          transport: "http"
        },
        {
          name: "shared",
          source: "grok-project-toml",
          sourcePath: join(child, ".grok/config.toml"),
          command: "child",
          toolTimeoutSec: 75,
          oauthStatus: "authenticated"
        }
      ]);
    } finally {
      rmSync(home, { recursive: true, force: true });
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("parses documented Grok MCP TOML edge cases", () => {
    expect(
      parseGrokMcpConfigToml(`
[ignored]
value = "x"

[mcp_servers."quoted.name"]
command = 'node # not a comment'
args = ["server\\".js", ["nested"]]
env = { API_KEY = "sk-test" }
enabled = false # disabled for display
startup_timeout_sec = -1
tool_timeout_sec = "bad"
tool_timeouts = { slow = 0, good = 10 }
oauth = "failed"

[mcp_servers."quoted.name".headers]
Authorization = "Bearer token"
X-Test = "safe"

[mcp_servers.'single.name']
args = []
env = {}
      `)
    ).toMatchObject([
      {
        name: "quoted.name",
        command: "node # not a comment",
        args: ["server\".js", "nested"],
        env: { API_KEY: "[redacted]" },
        envExpansion: "literal",
        headers: { Authorization: "[redacted]", "X-Test": "safe" },
        enabled: false,
        status: "disabled",
        oauthStatus: "failed"
      },
      {
        name: "single.name",
        args: [],
        env: {},
        envExpansion: "none"
      }
    ]);
  });

  it("ignores missing or malformed project MCP files", () => {
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-mcp-bad-"));
    try {
      writeFileSync(join(workspace, ".mcp.json"), "{");
      mkdirSync(join(workspace, ".grok/config.toml"), { recursive: true });
      expect(discoverProjectMcpServers(workspace)).toEqual([]);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("redacts secret-looking strings and nested arrays", () => {
    expect(redactSecrets(["safe", "xai-secret-token"])).toEqual(["safe", "[redacted]"]);
  });

  it("sanitizes display values with redaction and leaves small values intact", () => {
    expect(
      sanitizeForDisplay({
        Authorization: "Bearer secret",
        nested: { value: "safe" }
      })
    ).toEqual({
      Authorization: "[redacted]",
      nested: { value: "safe" }
    });
    expect(DISPLAY_VALUE_MAX_BYTES).toBe(32 * 1024);
  });

  it("truncates large display values with UTF-8-safe metadata", () => {
    const result = sanitizeForDisplay(
      {
        message: "abcdef😀abcdef",
        api_key: "sk-secret"
      },
      20
    );

    expect(result).toMatchObject({
      truncated: true,
      maxBytes: 20,
      originalBytes: expect.any(Number),
      preview: expect.any(String)
    });
    expect(Buffer.byteLength((result as { preview: string }).preview, "utf8")).toBeLessThanOrEqual(20);
    expect((result as { preview: string }).preview).not.toContain("sk-secret");
  });

  it("sanitizes non-JSON display values without throwing", () => {
    expect(sanitizeForDisplay(undefined, 2)).toEqual({
      truncated: true,
      originalBytes: 9,
      maxBytes: 2,
      preview: "un"
    });
  });
});
