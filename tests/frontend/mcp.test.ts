import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_MCP_API_SCHEMA_VERSION,
  fetchMcpSnapshot,
  validateMcpApiResponse
} from "../../src/lib/mcp";

describe("MCP browser API", () => {
  it("validates MCP snapshots and fetches from the bridge", async () => {
    const snapshot = {
      schemaVersion: AGENTSCOPE_MCP_API_SCHEMA_VERSION,
      servers: [
        {
          name: "local",
          source: "env",
          sourcePath: "AGENTSCOPE_MCP_SERVERS_JSON",
          transport: "stdio",
          command: "node",
          args: ["server.js"],
          enabled: true,
          env: { API_KEY: "[redacted]" },
          envExpansion: "references",
          headers: { Authorization: "[redacted]" },
          tools: [
            {
              name: "read_repo",
              description: "Read",
              risk: "read",
              inputSchema: { type: "object", required: ["path"], properties: ["path"] },
              outputSchema: { type: "object", properties: ["contents"] }
            }
          ],
          resources: [{ uri: "file:///repo", name: "Repo", mimeType: "text/plain" }],
          prompts: [{ name: "review", description: "Review", arguments: ["path"] }],
          capabilities: { tools: true, resources: true, prompts: false, sampling: false },
          startupTimeoutSec: 10,
          toolTimeoutSec: 60,
          toolTimeouts: { slow: 120 },
          oauthStatus: "required",
          status: "running"
        }
      ]
    };
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(snapshot));

    await expect(fetchMcpSnapshot(fetchImpl, "ws://127.0.0.1:5179/ws")).resolves.toEqual(snapshot);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/mcp", {
      headers: { accept: "application/json" }
    });
    expect(validateMcpApiResponse(snapshot)).toEqual({ ok: true, snapshot });
  });

  it("rejects malformed MCP bridge responses", () => {
    const validServer = {
      name: "local",
      enabled: true
    };
    const cases = [
      null,
      { schemaVersion: 1, servers: [], extra: true },
      { schemaVersion: 2, servers: [] },
      { schemaVersion: 1, servers: "none" },
      { schemaVersion: 1, servers: [{ ...validServer, extra: true }] },
      { schemaVersion: 1, servers: [{ ...validServer, name: 1 }] },
      { schemaVersion: 1, servers: [{ ...validServer, source: 1 }] },
      { schemaVersion: 1, servers: [{ ...validServer, sourcePath: 1 }] },
      { schemaVersion: 1, servers: [{ ...validServer, transport: "pipe" }] },
      { schemaVersion: 1, servers: [{ ...validServer, command: 1 }] },
      { schemaVersion: 1, servers: [{ ...validServer, args: [1] }] },
      { schemaVersion: 1, servers: [{ ...validServer, url: 1 }] },
      { schemaVersion: 1, servers: [{ ...validServer, enabled: "yes" }] },
      { schemaVersion: 1, servers: [{ ...validServer, env: { A: 1 } }] },
      { schemaVersion: 1, servers: [{ ...validServer, envExpansion: "shell" }] },
      { schemaVersion: 1, servers: [{ ...validServer, headers: { A: 1 } }] },
      { schemaVersion: 1, servers: [{ ...validServer, tools: "none" }] },
      { schemaVersion: 1, servers: [{ ...validServer, tools: [{ name: 1 }] }] },
      { schemaVersion: 1, servers: [{ ...validServer, tools: [{ name: "x", extra: true }] }] },
      { schemaVersion: 1, servers: [{ ...validServer, tools: [{ name: "x", inputSchema: { type: 1 } }] }] },
      { schemaVersion: 1, servers: [{ ...validServer, resources: [{ uri: 1 }] }] },
      { schemaVersion: 1, servers: [{ ...validServer, prompts: [{ name: 1 }] }] },
      { schemaVersion: 1, servers: [{ ...validServer, capabilities: { tools: "yes" } }] },
      { schemaVersion: 1, servers: [{ ...validServer, startupTimeoutSec: 0 }] },
      { schemaVersion: 1, servers: [{ ...validServer, toolTimeoutSec: "60" }] },
      { schemaVersion: 1, servers: [{ ...validServer, toolTimeouts: { slow: -1 } }] },
      { schemaVersion: 1, servers: [{ ...validServer, oauthStatus: "expired" }] },
      { schemaVersion: 1, servers: [{ ...validServer, status: "starting" }] },
      { schemaVersion: 1, servers: [{ ...validServer, status: "connected" }] }
    ];

    for (const value of cases) {
      expect(validateMcpApiResponse(value).ok).toBe(false);
    }
  });

  it("surfaces HTTP and validation failures while fetching MCP config", async () => {
    await expect(
      fetchMcpSnapshot(vi.fn().mockResolvedValue(new Response("nope", { status: 500 })))
    ).rejects.toThrow("MCP request failed with HTTP 500.");

    await expect(
      fetchMcpSnapshot(vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, servers: "bad" })))
    ).rejects.toThrow("MCP server list is malformed.");
  });
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
