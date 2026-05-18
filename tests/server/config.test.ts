import { describe, expect, it } from "vitest";
import {
  isAllowedOrigin,
  loadConfig,
  parseArgs,
  parseMcpServers,
  redactSecrets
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
        AGENTSCOPE_PROMPT_TIMEOUT_MS: "50"
      },
      process.cwd()
    );

    expect(config.requestTimeoutMs).toBe(25);
    expect(config.promptTimeoutMs).toBe(50);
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
  });

  it("refuses non-local origins", () => {
    const config = loadConfig({}, process.cwd());

    expect(isAllowedOrigin("http://127.0.0.1:5173", config.allowedOrigins)).toBe(true);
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
          enabled: true
        }
      ])
    );

    expect(servers[0]).toMatchObject({
      name: "local",
      command: "node",
      args: ["server.js"],
      env: { API_KEY: "[redacted]" },
      enabled: true,
      status: "unknown"
    });
  });
});
