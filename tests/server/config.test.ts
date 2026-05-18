import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DISPLAY_VALUE_MAX_BYTES,
  discoverProjectMcpServers,
  isAllowedOrigin,
  loadConfig,
  parseArgs,
  parseBoolean,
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
          env: { API_KEY: "sk-test" },
          headers: { Authorization: "Bearer token" },
          enabled: true,
          status: "connected",
          tools: [{ name: "read_repo", description: "Read repository", risk: "read" }]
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
      env: { API_KEY: "[redacted]" },
      headers: { Authorization: "[redacted]" },
      enabled: true,
      status: "connected",
      tools: [{ name: "read_repo", description: "Read repository", risk: "read" }]
    });
    expect(servers[1]).toMatchObject({
      name: "remote",
      source: "env",
      transport: "sse",
      url: "https://redacted:redacted@example.com/mcp",
      enabled: false,
      status: "disabled",
      headers: { cookie: "[redacted]" }
    });
    expect(servers[2]).toMatchObject({
      name: "http-type",
      transport: "http",
      url: "[redacted]",
      enabled: true,
      status: "unknown",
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
  });

  it("ignores invalid MCP JSON and non-array MCP config", () => {
    expect(parseMcpServers("{")).toEqual([]);
    expect(parseMcpServers("null")).toEqual([]);
    expect(parseMcpServers(JSON.stringify({ name: "not-array" }))).toEqual([]);
  });

  it("discovers project MCP config files with source metadata", () => {
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-mcp-"));
    try {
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

      expect(discoverProjectMcpServers(workspace)).toMatchObject([
        {
          name: "project",
          source: "project-mcp",
          sourcePath: join(workspace, ".mcp.json"),
          transport: "stdio",
          command: "node",
          args: ["project.js"],
          env: { TOKEN: "[redacted]" },
          status: "unknown"
        },
        {
          name: "claude-http",
          source: "claude-json",
          sourcePath: join(workspace, ".claude.json"),
          transport: "streamable_http",
          url: "http://127.0.0.1:3000/mcp",
          status: "disconnected",
          tools: [{ name: "list_sessions" }]
        }
      ]);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("ignores missing or malformed project MCP files", () => {
    const workspace = mkdtempSync(join(tmpdir(), "agentscope-mcp-bad-"));
    try {
      writeFileSync(join(workspace, ".mcp.json"), "{");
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
