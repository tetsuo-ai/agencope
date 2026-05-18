import http from "node:http";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import { runDoctor } from "../../server/setupDoctor";

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("setup doctor", () => {
  it("reports safe defaults and optional warnings without reading auth contents", async () => {
    const root = scaffoldProject();
    const home = mkdirTemp("agentscope-doctor-home-");
    const binDir = mkdirTemp("agentscope-doctor-bin-");
    const grok = join(binDir, "grok");
    writeFileSync(grok, "#!/bin/sh\nexit 0\n");
    chmodSync(grok, 0o755);
    mkdirSync(join(home, ".grok"), { recursive: true });
    writeFileSync(join(home, ".grok", "auth.json"), "secret-token");

    const report = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10 node/v20"
      },
      {
        cwd: root,
        generatedAt: "2026-05-18T00:00:00.000Z",
        homeDir: home,
        nodeVersion: "20.11.1",
        platform: "linux"
      }
    );

    expect(report).toMatchObject({
      schemaVersion: 1,
      ok: true,
      generatedAt: "2026-05-18T00:00:00.000Z"
    });
    expect(check(report, "grok-binary")).toMatchObject({
      ok: true,
      message: expect.stringContaining(grok)
    });
    expect(check(report, "grok-auth-presence")).toMatchObject({
      ok: true,
      message: "Grok auth file is present; token contents were not read."
    });
    expect(JSON.stringify(report)).not.toContain("secret-token");
  });

  it("surfaces unsafe config, missing prerequisites, and remediation commands", async () => {
    const root = scaffoldProject({ lockfile: false, todo: false, playwright: false, scripts: false });

    const report = await runDoctor(
      {
        AGENTSCOPE_DEBUG_RAW: "1",
        AGENTSCOPE_GROK_ARGS: "agent stdio --yolo",
        AGENTSCOPE_MCP_SERVERS_JSON: "{",
        AGENTSCOPE_WORKSPACE: root,
        PATH: "",
        npm_config_user_agent: "pnpm/9"
      },
      {
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-no-auth-"),
        nodeVersion: "18.19.0",
        platform: "sunos"
      }
    );

    expect(report.ok).toBe(false);
    expect(check(report, "node-version")).toMatchObject({
      ok: false,
      severity: "error"
    });
    expect(check(report, "npm-runtime")).toMatchObject({
      ok: false,
      severity: "warning"
    });
    expect(check(report, "package-manager")).toMatchObject({ ok: false });
    expect(check(report, "grok-binary")).toMatchObject({
      ok: false,
      remediation: { command: "curl -fsSL https://x.ai/cli/install.sh | bash" }
    });
    expect(check(report, "grok-auth-presence")).toMatchObject({
      ok: false,
      remediation: { command: "grok login" }
    });
    expect(check(report, "raw-debug")).toMatchObject({ ok: false });
    expect(check(report, "yolo")).toMatchObject({ ok: false });
    expect(check(report, "mcp-json")).toMatchObject({
      ok: false,
      message: "AGENTSCOPE_MCP_SERVERS_JSON is not valid JSON."
    });
    expect(check(report, "platform")).toMatchObject({ ok: false, severity: "warning" });
    expect(check(report, "playwright-install")).toMatchObject({ ok: false });
    expect(check(report, "todo-source")).toMatchObject({ ok: false });
    expect(check(report, "ci-runtime-parity")).toMatchObject({ ok: false });
  });

  it("checks workspace, local state, custom commands, mcp arrays, envrc, and host overrides", async () => {
    const root = scaffoldProject();
    const missingWorkspace = join(root, "missing");
    writeFileSync(join(root, ".envrc"), "export SECRET=1\n");

    const publicConfig = loadConfig(
      {
        AGENTSCOPE_WORKSPACE: missingWorkspace,
        AGENTSCOPE_GROK_BIN: process.execPath,
        AGENTSCOPE_GROK_ARGS: "agent stdio",
        AGENTSCOPE_MCP_SERVERS_JSON: JSON.stringify({ name: "not-array" })
      },
      root
    );

    const report = await runDoctor(
      { AGENTSCOPE_MCP_SERVERS_JSON: JSON.stringify({ name: "not-array" }) },
      {
        config: { ...publicConfig, host: "0.0.0.0" },
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-home-missing-"),
        pathEnv: ""
      }
    );

    expect(check(report, "workspace")).toMatchObject({ ok: false });
    expect(check(report, "workspace-readable")).toMatchObject({ ok: false });
    expect(check(report, "local-state-writable")).toMatchObject({
      ok: true,
      message: "Local state is disabled; .agentscope writability is not required."
    });
    expect(check(report, "local-bind")).toMatchObject({ ok: false });
    expect(check(report, "grok-command")).toMatchObject({ ok: true });
    expect(check(report, "grok-binary")).toMatchObject({
      ok: true,
      message: expect.stringContaining(process.execPath)
    });
    expect(check(report, "mcp-json")).toMatchObject({
      ok: false,
      message: "AGENTSCOPE_MCP_SERVERS_JSON must be a JSON array."
    });
    expect(check(report, "envrc")).toMatchObject({ ok: false });
  });

  it("checks enabled local state writability and valid MCP arrays", async () => {
    const root = scaffoldProject();
    const okReport = await runDoctor(
      {
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        AGENTSCOPE_MCP_SERVERS_JSON: "[]",
        AGENTSCOPE_GROK_BIN: process.execPath
      },
      {
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-local-state-home-"),
        pathEnv: ""
      }
    );

    expect(check(okReport, "local-state-writable")).toMatchObject({ ok: true });
    expect(check(okReport, "mcp-json")).toMatchObject({
      ok: true,
      message: "AGENTSCOPE_MCP_SERVERS_JSON contains a JSON array."
    });

    const fileWorkspace = join(root, "workspace-file");
    writeFileSync(fileWorkspace, "not a directory");
    const failedReport = await runDoctor(
      {
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        AGENTSCOPE_WORKSPACE: fileWorkspace,
        AGENTSCOPE_GROK_BIN: process.execPath
      },
      {
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-local-state-fail-home-"),
        pathEnv: ""
      }
    );

    expect(check(failedReport, "workspace")).toMatchObject({ ok: true });
    expect(check(failedReport, "workspace-readable")).toMatchObject({ ok: true });
    expect(check(failedReport, "local-state-writable")).toMatchObject({ ok: false });
  });

  it("checks configured server port availability and conflicts", async () => {
    const root = scaffoldProject();
    const freePort = await reserveFreePort();
    const freeReport = await runDoctor(
      {
        AGENTSCOPE_PORT: String(freePort),
        AGENTSCOPE_GROK_BIN: process.execPath
      },
      {
        cwd: root,
        checkServerPort: true,
        homeDir: mkdirTemp("agentscope-doctor-port-home-"),
        pathEnv: ""
      }
    );

    expect(check(freeReport, "server-port")).toMatchObject({ ok: true });

    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", resolve));
    const port = (blocker.address() as AddressInfo).port;
    try {
      const blockedReport = await runDoctor(
        {
          AGENTSCOPE_PORT: String(port),
          AGENTSCOPE_GROK_BIN: process.execPath
        },
        {
          cwd: root,
          checkServerPort: true,
          homeDir: mkdirTemp("agentscope-doctor-blocked-port-home-"),
          pathEnv: ""
        }
      );

      expect(check(blockedReport, "server-port")).toMatchObject({ ok: false });
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
    }
  });

  it("falls back cleanly when package metadata is absent", async () => {
    const root = mkdirTemp("agentscope-doctor-empty-");

    const report = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: root,
        AGENTSCOPE_GROK_BIN: join(root, "missing-grok")
      },
      {
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-empty-home-")
      }
    );

    expect(check(report, "node-engine")).toMatchObject({
      ok: false,
      message: "package.json Node engine is unset."
    });
    expect(check(report, "todo-source")).toMatchObject({
      ok: false,
      message: "TODO.md source-of-truth header is missing."
    });
    expect(check(report, "ci-runtime-parity")).toMatchObject({ ok: false });
  });
});

function check(report: Awaited<ReturnType<typeof runDoctor>>, id: string) {
  const found = report.checks.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(`Missing doctor check: ${id}`);
  }
  return found;
}

async function reserveFreePort(): Promise<number> {
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

function mkdirTemp(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  tempRoots.push(root);
  return root;
}

function scaffoldProject(options: {
  lockfile?: boolean;
  todo?: boolean;
  playwright?: boolean;
  scripts?: boolean;
} = {}): string {
  const root = mkdirTemp("agentscope-doctor-project-");
  const scripts = options.scripts === false ? {} : { doctor: "tsx scripts/doctor.ts", "test:all": "npm test" };
  const devDependencies = options.playwright === false ? {} : { "@playwright/test": "1.0.0" };
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      name: "agentscope-fixture",
      engines: { node: ">=20" },
      scripts,
      devDependencies
    })
  );
  if (options.lockfile !== false) {
    writeFileSync(join(root, "package-lock.json"), "{}");
  }
  if (options.todo !== false) {
    writeFileSync(join(root, "TODO.md"), "# AgentScope TODO: Complete Product Build\n");
  }
  return root;
}
