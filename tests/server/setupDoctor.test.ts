import http from "node:http";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import { runDoctor } from "../../server/setupDoctor";
import {
  DOCTOR_BASE_CHECK_IDS,
  DOCTOR_CHECK_IDS,
  DOCTOR_PORT_CHECK_IDS,
  type DoctorCheck,
  type DoctorCheckId
} from "../../src/lib/setupDoctor";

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
    const authPath = join(home, ".grok", "auth.json");
    writeFileSync(authPath, "secret-token");
    const authTime = new Date("2026-05-18T00:00:00.000Z");
    utimesSync(authPath, authTime, authTime);

    const report = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        cwd: root,
        generatedAt: "2026-05-18T00:00:00.000Z",
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        nowMs: Date.parse("2026-05-18T00:00:00.000Z"),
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
    expect(check(report, "grok-auth-freshness")).toMatchObject({ ok: true });
    expect(check(report, "package-install")).toMatchObject({ ok: true });
    expect(check(report, "package-integrity")).toMatchObject({ ok: true });
    expect(check(report, "browser-support")).toMatchObject({ ok: true });
    expect(JSON.stringify(report)).not.toContain("secret-token");
  });

  it("surfaces unsafe config, missing prerequisites, and remediation commands", async () => {
    const root = scaffoldProject({ lockfile: false, todo: false, playwright: false, scripts: false });

    const report = await runDoctor(
      {
        AGENTSCOPE_DEBUG_RAW: "1",
        AGENTSCOPE_ENABLE_DAD_PANEL: "maybe",
        AGENTSCOPE_GROK_ARGS: "agent stdio --yolo",
        AGENTSCOPE_HOST: "0.0.0.0",
        AGENTSCOPE_MCP_SERVERS_JSON: "{",
        AGENTSCOPE_OPTIONAL_VALUE: undefined,
        AGENTSCOPE_SESSION_ID: "token=secret",
        AGENTSCOPE_VITE_PORT: "not-a-port",
        AGENTSCOPE_WORKSPACE: root,
        VITE_AGENTSCOPE_WS_URL: "https://example.com/ws",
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
    expect(check(report, "env-vars")).toMatchObject({
      ok: false,
      message: expect.stringContaining("AGENTSCOPE_VITE_PORT")
    });
    expect(check(report, "secret-config-values")).toMatchObject({
      ok: false,
      message: expect.stringContaining("AGENTSCOPE_SESSION_ID")
    });
    expect(check(report, "public-hostnames")).toMatchObject({
      ok: false,
      message: expect.stringContaining("VITE_AGENTSCOPE_WS_URL")
    });
    expect(check(report, "package-install")).toMatchObject({ ok: true });
    expect(check(report, "package-manager")).toMatchObject({ ok: false });
    expect(check(report, "package-integrity")).toMatchObject({ ok: false });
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
    expect(check(report, "sandbox-availability")).toMatchObject({ ok: false });
    expect(check(report, "browser-support")).toMatchObject({ ok: false });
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

  it("checks Grok version, ACP startup, capabilities, and stale auth without token reads", async () => {
    const root = scaffoldProject();
    const home = mkdirTemp("agentscope-doctor-process-home-");
    const authDir = join(home, ".grok");
    mkdirSync(authDir, { recursive: true });
    const authPath = join(authDir, "auth.json");
    writeFileSync(authPath, "xai-secret-token");
    const fresh = new Date("2026-05-18T00:00:00.000Z");
    utimesSync(authPath, fresh, fresh);
    const binDir = mkdirTemp("agentscope-doctor-process-bin-");
    writeFakeGrok(join(binDir, "grok"), {
      version: "0.1.0",
      protocolVersion: 1,
      capabilities: { permissions: true },
      agentCapabilities: {
        loadSession: true,
        promptCapabilities: { embeddedContext: true }
      },
      serverInfo: false,
      meta: { agentVersion: "0.1.0" }
    });

    const report = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        nowMs: Date.parse("2026-05-18T00:00:00.000Z"),
        processTimeoutMs: 1_000
      }
    );

    expect(report.ok).toBe(true);
    expect(check(report, "grok-version")).toMatchObject({
      ok: true,
      message: expect.stringContaining("0.1.0")
    });
    expect(check(report, "grok-stdio-startup")).toMatchObject({ ok: true });
    expect(check(report, "acp-compatibility")).toMatchObject({
      ok: true,
      message: expect.stringContaining("missing capabilities: none")
    });
    expect(check(report, "grok-extension-methods")).toMatchObject({ ok: true });
    expect(JSON.stringify(report)).not.toContain("xai-secret-token");

    writeFakeGrok(join(binDir, "grok"), {
      version: "0.0.1",
      protocolVersion: "0",
      capabilities: {
        session: true,
        extensions: {
          filesystem: {
            supported: true,
            methods: ["x.ai/fs/read_file", "x.ai/fs/unknown_future"]
          }
        }
      }
    });
    const stale = new Date("2026-04-01T00:00:00.000Z");
    utimesSync(authPath, stale, stale);

    const staleReport = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        nowMs: Date.parse("2026-05-18T00:00:00.000Z"),
        processTimeoutMs: 1_000
      }
    );

    expect(staleReport.ok).toBe(true);
    expect(check(staleReport, "grok-version")).toMatchObject({ ok: false });
    expect(check(staleReport, "acp-compatibility")).toMatchObject({
      ok: false,
      message: expect.stringContaining("streaming")
    });
    expect(check(staleReport, "grok-extension-methods")).toMatchObject({
      ok: false,
      message: expect.stringContaining("x.ai/fs/unknown_future")
    });
    expect(check(staleReport, "grok-auth-freshness")).toMatchObject({ ok: false });
  });

  it("keeps process probing contained when workspace is not a directory", async () => {
    const root = scaffoldProject();
    const fileWorkspace = join(root, "workspace-file");
    writeFileSync(fileWorkspace, "not a directory");
    const binDir = mkdirTemp("agentscope-doctor-file-workspace-bin-");
    writeFakeGrok(join(binDir, "grok"), {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true }
    });

    const report = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: fileWorkspace,
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: mkdirTemp("agentscope-doctor-file-workspace-home-"),
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0"
      }
    );

    expect(check(report, "grok-version")).toMatchObject({
      ok: false,
      message: expect.stringContaining("Workspace is not a directory")
    });
    expect(check(report, "grok-stdio-startup")).toMatchObject({
      ok: false,
      message: expect.stringContaining("Workspace is not a directory")
    });
  });

  it("surfaces contained process probe failures and parser edge cases", async () => {
    const root = scaffoldProject();
    const home = mkdirTemp("agentscope-doctor-probe-fail-home-");
    const binDir = mkdirTemp("agentscope-doctor-probe-fail-bin-");
    const grok = join(binDir, "grok");

    const noBinaryReport = await runDoctor(
      { PATH: "", npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0"
      }
    );
    expect(check(noBinaryReport, "grok-stdio-startup")).toMatchObject({
      ok: false,
      message: expect.stringContaining("Grok binary is unavailable")
    });

    const missingWorkspace = join(root, "missing-workspace");
    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true }
    });
    const missingWorkspaceReport = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: missingWorkspace,
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0"
      }
    );
    expect(check(missingWorkspaceReport, "grok-version")).toMatchObject({
      ok: false,
      message: expect.stringContaining("Workspace is not a directory")
    });

    const directoryBinary = join(root, "directory-grok");
    mkdirSync(directoryBinary);
    const directoryBinaryReport = await runDoctor(
      {
        AGENTSCOPE_GROK_BIN: directoryBinary,
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(directoryBinaryReport, "grok-stdio-startup")).toMatchObject({ ok: false });

    writeFakeGrok(grok, {
      version: "0.0.1",
      versionExitCode: 2,
      versionStderr: "grok 0.0.1\nsecret token=hidden",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "error"
    });
    const errorReport = await runDoctor(
      {
        PATH: binDir,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(errorReport, "grok-version")).toMatchObject({ ok: false });
    expect(check(errorReport, "grok-stdio-startup")).toMatchObject({
      ok: false,
      message: expect.stringContaining("ACP initialize failed -32000: initialize failed")
    });
    expect(JSON.stringify(errorReport)).not.toContain("secret token=hidden");

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "string-error"
    });
    const stringErrorReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(stringErrorReport, "grok-stdio-startup")).toMatchObject({
      message: expect.stringContaining("unknown error")
    });

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "timeout"
    });
    const timeoutReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 20
      }
    );
    expect(check(timeoutReport, "grok-stdio-startup")).toMatchObject({
      message: expect.stringContaining("timed out")
    });
    await wait(50);

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "bare-error"
    });
    const bareErrorReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(bareErrorReport, "grok-stdio-startup")).toMatchObject({
      message: expect.stringContaining("unknown JSON-RPC error")
    });

    writeFakeGrok(grok, {
      version: "0.2.0",
      versionExitCode: 2,
      versionStderr: "not a version",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true }
    });
    const noVersionReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(noVersionReport, "grok-version")).toMatchObject({
      message: expect.stringContaining("Process exited with code 2")
    });

    writeFakeGrok(grok, {
      version: "0.2.0",
      versionMode: "timeout",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true }
    });
    const versionTimeoutReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 20
      }
    );
    expect(check(versionTimeoutReport, "grok-version")).toMatchObject({
      message: expect.stringContaining("timed out")
    });
    await wait(50);

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "exit"
    });
    const exitReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(exitReport, "grok-stdio-startup")).toMatchObject({
      message: expect.stringContaining("exited before initialize response")
    });

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "result-null"
    });
    const nullResultReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(nullResultReport, "grok-stdio-startup")).toMatchObject({ ok: true });
    expect(check(nullResultReport, "acp-compatibility")).toMatchObject({
      ok: false,
      message: expect.stringContaining("ACP protocol unknown")
    });

    writeFakeGrok(grok, {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true },
      acpMode: "split-result"
    });
    const splitResultReport = await runDoctor(
      { PATH: binDir, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: root,
        homeDir: home,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        processTimeoutMs: 200
      }
    );
    expect(check(splitResultReport, "grok-stdio-startup")).toMatchObject({ ok: true });
  });

  it("reports project filesystem and disk failures without crashing", async () => {
    const root = mkdirTemp("agentscope-doctor-missing-project-parent-");
    const missingProject = join(root, "missing-project");

    const report = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: missingProject,
        AGENTSCOPE_GROK_BIN: join(root, "missing-grok"),
        VITE_AGENTSCOPE_WS_URL: "not a url",
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        cwd: missingProject,
        homeDir: mkdirTemp("agentscope-doctor-missing-project-home-"),
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0"
      }
    );

    expect(check(report, "filesystem-permissions")).toMatchObject({ ok: false });
    expect(check(report, "disk-space")).toMatchObject({ ok: false });
    expect(check(report, "public-hostnames")).toMatchObject({
      ok: false,
      message: expect.stringContaining("VITE_AGENTSCOPE_WS_URL")
    });
  });

  it("checks configured server port availability and conflicts", async () => {
    const root = scaffoldProject();
    const freePort = await reserveFreePort();
    const freeVitePort = await reserveFreePort();
    const freeReport = await runDoctor(
      {
        AGENTSCOPE_PORT: String(freePort),
        AGENTSCOPE_VITE_PORT: String(freeVitePort),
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
    expect(check(freeReport, "vite-port")).toMatchObject({ ok: true });

    const defaultViteReport = await runDoctor(
      {
        AGENTSCOPE_PORT: String(await reserveFreePort()),
        AGENTSCOPE_GROK_BIN: process.execPath
      },
      {
        cwd: root,
        checkServerPort: true,
        homeDir: mkdirTemp("agentscope-doctor-default-vite-home-"),
        pathEnv: ""
      }
    );
    expect(check(defaultViteReport, "vite-port").message).toContain("Vite port 5173");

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
          pathEnv: "",
          vitePort: port
        }
      );

      expect(check(blockedReport, "server-port")).toMatchObject({ ok: false });
      expect(check(blockedReport, "vite-port")).toMatchObject({ ok: false });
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
    expect(check(report, "package-install")).toMatchObject({ ok: false });
    expect(check(report, "filesystem-permissions")).toMatchObject({ ok: true });
    expect(check(report, "todo-source")).toMatchObject({
      ok: false,
      message: "TODO.md source-of-truth header is missing."
    });
    expect(check(report, "ci-runtime-parity")).toMatchObject({ ok: false });
  });

  it("covers every doctor outcome with passing and failing unit scenarios", async () => {
    const goodRoot = scaffoldProject();
    const goodHome = mkdirTemp("agentscope-doctor-good-home-");
    const goodBin = mkdirTemp("agentscope-doctor-good-bin-");
    const browserCache = mkdirTemp("agentscope-doctor-browser-cache-");
    mkdirSync(join(browserCache, "chromium-001"), { recursive: true });
    mkdirSync(join(goodHome, ".grok"), { recursive: true });
    const authPath = join(goodHome, ".grok", "auth.json");
    writeFileSync(authPath, "safe-token-body");
    const authTime = new Date("2026-05-18T00:00:00.000Z");
    utimesSync(authPath, authTime, authTime);
    writeFakeGrok(join(goodBin, "grok"), {
      version: "0.2.0",
      protocolVersion: "1",
      capabilities: { session: true, streaming: true, permissions: true }
    });
    const goodReport = await runDoctor(
      {
        PATH: goodBin,
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        AGENTSCOPE_MCP_SERVERS_JSON: "[]",
        AGENTSCOPE_PORT: String(await reserveFreePort()),
        AGENTSCOPE_VITE_PORT: String(await reserveFreePort()),
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        checkProcess: true,
        checkServerPort: true,
        cwd: goodRoot,
        homeDir: goodHome,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        nowMs: Date.parse("2026-05-18T00:00:00.000Z"),
        playwrightCacheDir: browserCache,
        processTimeoutMs: 1_000
      }
    );

    expect(goodReport.checks.map((entry) => entry.id)).toEqual(DOCTOR_CHECK_IDS);
    expect(goodReport.checks.every((entry) => entry.ok)).toBe(true);

    const unsafeRoot = scaffoldProject({ lockfile: false, todo: false, playwright: false, scripts: false });
    writeFileSync(join(unsafeRoot, ".envrc"), "export UNSAFE=1\n");
    const unsafeReport = await runDoctor(
      {
        AGENTSCOPE_DEBUG_RAW: "1",
        AGENTSCOPE_ENABLE_DAD_PANEL: "maybe",
        AGENTSCOPE_GROK_ARGS: "agent stdio --yolo",
        AGENTSCOPE_HOST: "0.0.0.0",
        AGENTSCOPE_MCP_SERVERS_JSON: "{",
        AGENTSCOPE_SESSION_ID: "token=secret",
        AGENTSCOPE_VITE_PORT: "not-a-port",
        VITE_AGENTSCOPE_WS_URL: "https://example.com/ws",
        PATH: "",
        npm_config_user_agent: "pnpm/9"
      },
      {
        cwd: unsafeRoot,
        homeDir: mkdirTemp("agentscope-doctor-unsafe-home-"),
        nodeVersion: "18.19.0",
        platform: "sunos"
      }
    );

    const hostOverrideConfig = loadConfig(
      {
        AGENTSCOPE_WORKSPACE: unsafeRoot,
        AGENTSCOPE_GROK_BIN: process.execPath
      },
      unsafeRoot
    );
    const hostOverrideReport = await runDoctor(
      {},
      {
        config: { ...hostOverrideConfig, host: "0.0.0.0" },
        cwd: unsafeRoot,
        homeDir: mkdirTemp("agentscope-doctor-host-override-home-"),
        pathEnv: ""
      }
    );

    const missingRoot = mkdirTemp("agentscope-doctor-missing-parent-");
    const missingReport = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: join(missingRoot, "missing-workspace"),
        AGENTSCOPE_GROK_BIN: join(missingRoot, "missing-grok"),
        VITE_AGENTSCOPE_WS_URL: "not a url",
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        cwd: join(missingRoot, "missing-project"),
        homeDir: mkdirTemp("agentscope-doctor-missing-home-"),
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0"
      }
    );

    const fileWorkspace = join(goodRoot, "workspace-file-for-outcomes");
    writeFileSync(fileWorkspace, "not a directory");
    const localStateReport = await runDoctor(
      {
        AGENTSCOPE_ENABLE_LOCAL_STATE: "1",
        AGENTSCOPE_WORKSPACE: fileWorkspace,
        AGENTSCOPE_GROK_BIN: process.execPath,
        npm_config_user_agent: "npm/10.1.0 node/v20"
      },
      {
        cwd: goodRoot,
        homeDir: mkdirTemp("agentscope-doctor-local-state-outcome-home-"),
        pathEnv: ""
      }
    );

    const staleHome = mkdirTemp("agentscope-doctor-stale-home-");
    mkdirSync(join(staleHome, ".grok"), { recursive: true });
    const staleAuth = join(staleHome, ".grok", "auth.json");
    writeFileSync(staleAuth, "stale-secret-body");
    const staleTime = new Date("2026-04-01T00:00:00.000Z");
    utimesSync(staleAuth, staleTime, staleTime);
    writeFakeGrok(join(goodBin, "grok"), {
      version: "0.0.1",
      protocolVersion: "0",
      capabilities: {
        session: true,
        extensions: {
          filesystem: {
            supported: true,
            methods: ["x.ai/fs/read_file", "x.ai/fs/future"]
          }
        }
      }
    });
    const staleProcessReport = await runDoctor(
      { PATH: goodBin, npm_config_user_agent: "npm/10.1.0 node/v20" },
      {
        checkProcess: true,
        cwd: goodRoot,
        homeDir: staleHome,
        nodeVersion: "20.11.1",
        npmVersion: "10.1.0",
        nowMs: Date.parse("2026-05-18T00:00:00.000Z"),
        processTimeoutMs: 1_000
      }
    );

    const emptyRoot = mkdirTemp("agentscope-doctor-empty-outcomes-");
    const emptyReport = await runDoctor(
      {
        AGENTSCOPE_WORKSPACE: emptyRoot,
        AGENTSCOPE_GROK_BIN: join(emptyRoot, "missing-grok")
      },
      {
        cwd: emptyRoot,
        homeDir: mkdirTemp("agentscope-doctor-empty-outcomes-home-")
      }
    );

    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", resolve));
    const blockedPort = (blocker.address() as AddressInfo).port;
    let blockedPortReport: Awaited<ReturnType<typeof runDoctor>>;
    try {
      blockedPortReport = await runDoctor(
        {
          AGENTSCOPE_PORT: String(blockedPort),
          AGENTSCOPE_GROK_BIN: process.execPath
        },
        {
          checkServerPort: true,
          cwd: goodRoot,
          homeDir: mkdirTemp("agentscope-doctor-blocked-outcomes-home-"),
          pathEnv: "",
          vitePort: blockedPort
        }
      );
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
    }

    const outcomes = collectOutcomes([
      goodReport,
      unsafeReport,
      hostOverrideReport,
      missingReport,
      localStateReport,
      staleProcessReport,
      emptyReport,
      blockedPortReport
    ]);
    const missingCoverage = DOCTOR_CHECK_IDS.filter((id) => {
      const covered = outcomes.get(id) ?? new Set<string>();
      return !covered.has("ok") || ![...covered].some((status) => status !== "ok");
    });

    expect(missingCoverage).toEqual([]);
    expect(JSON.stringify([goodReport, unsafeReport, staleProcessReport])).not.toContain("secret-body");
  });
});

function check(report: Awaited<ReturnType<typeof runDoctor>>, id: string) {
  const found = report.checks.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(`Missing doctor check: ${id}`);
  }
  return found;
}

function collectOutcomes(reports: Array<Awaited<ReturnType<typeof runDoctor>>>): Map<DoctorCheckId, Set<string>> {
  const outcomes = new Map<DoctorCheckId, Set<string>>();
  for (const report of reports) {
    for (const entry of report.checks) {
      if (!isDoctorCheckId(entry.id)) {
        throw new Error(`Unknown doctor check id: ${entry.id}`);
      }
      const covered = outcomes.get(entry.id) ?? new Set<string>();
      covered.add(outcomeName(entry));
      outcomes.set(entry.id, covered);
    }
  }
  for (const id of [...DOCTOR_BASE_CHECK_IDS, ...DOCTOR_PORT_CHECK_IDS]) {
    if (!outcomes.has(id)) {
      outcomes.set(id, new Set());
    }
  }
  return outcomes;
}

function outcomeName(entry: DoctorCheck): string {
  return entry.ok ? "ok" : entry.severity;
}

function isDoctorCheckId(value: string): value is DoctorCheckId {
  return (DOCTOR_CHECK_IDS as readonly string[]).includes(value);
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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
  mkdirSync(join(root, "node_modules"), { recursive: true });
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      name: "agentscope-fixture",
      version: "0.0.0",
      engines: { node: ">=20" },
      scripts,
      devDependencies
    })
  );
  if (options.lockfile !== false) {
    writeFileSync(
      join(root, "package-lock.json"),
      JSON.stringify({
        name: "agentscope-fixture",
        version: "0.0.0",
        lockfileVersion: 3,
        packages: {
          "": {
            name: "agentscope-fixture",
            version: "0.0.0"
          }
        }
      })
    );
  }
  if (options.todo !== false) {
    writeFileSync(join(root, "TODO.md"), "# AgentScope TODO: Complete Product Build\n");
  }
  if (options.playwright !== false) {
    writeFileSync(
      join(root, "playwright.config.ts"),
      "export default { projects: [{ name: 'chromium' }, { name: 'mobile-chromium' }] };\n"
    );
  }
  return root;
}

function writeFakeGrok(path: string, options: {
  version: string;
  versionMode?: "normal" | "timeout";
  versionExitCode?: number;
  versionStderr?: string;
  protocolVersion: string | number;
  capabilities?: Record<string, unknown>;
  agentCapabilities?: Record<string, unknown>;
  serverInfo?: boolean;
  meta?: Record<string, unknown>;
  acpMode?: "normal" | "error" | "string-error" | "bare-error" | "timeout" | "exit" | "result-null" | "split-result";
}): void {
  const mode = options.acpMode ?? "normal";
  writeFileSync(
    path,
    `#!/usr/bin/env node
const readline = require("node:readline");

if (process.argv.includes("--version")) {
  if (${JSON.stringify(options.versionMode ?? "normal")} === "timeout") {
    setInterval(() => {}, 1000);
    return;
  }
  ${options.versionStderr ? `process.stderr.write(${JSON.stringify(options.versionStderr)} + "\\n");` : ""}
  ${options.versionExitCode ? "" : `console.log("grok ${options.version}");`}
  process.exit(${options.versionExitCode ?? 0});
}

if (${JSON.stringify(mode)} === "exit") {
  process.exit(3);
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (${JSON.stringify(mode)} === "timeout") {
    return;
  }
  const message = JSON.parse(line);
  if (message.method === "initialize") {
    if (${JSON.stringify(mode)} === "error") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: "ignored",
        result: { ok: true }
      }) + "\\n");
      process.stdout.write("null\\n");
      process.stdout.write("not json\\n");
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32000, message: "initialize failed" }
      }) + "\\n");
      return;
    }
    if (${JSON.stringify(mode)} === "string-error") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        error: "bad"
      }) + "\\n");
      return;
    }
    if (${JSON.stringify(mode)} === "bare-error") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        error: {}
      }) + "\\n");
      return;
    }
    if (${JSON.stringify(mode)} === "split-result") {
      const response = JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        result: {
          protocolVersion: ${JSON.stringify(options.protocolVersion)},
          ${options.serverInfo === false ? "" : `serverInfo: { name: "fake-grok", version: ${JSON.stringify(options.version)} },`}
          capabilities: ${JSON.stringify(options.capabilities)},
          agentCapabilities: ${JSON.stringify(options.agentCapabilities)},
          _meta: ${JSON.stringify(options.meta)}
        }
      });
      process.stdout.write(response.slice(0, 12));
      setTimeout(() => process.stdout.write(response.slice(12) + "\\n"), 1);
      return;
    }
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: message.id,
      result: ${mode === "result-null" ? "null" : `{
        protocolVersion: ${JSON.stringify(options.protocolVersion)},
        ${options.serverInfo === false ? "" : `serverInfo: { name: "fake-grok", version: ${JSON.stringify(options.version)} },`}
        capabilities: ${JSON.stringify(options.capabilities)},
        agentCapabilities: ${JSON.stringify(options.agentCapabilities)},
        _meta: ${JSON.stringify(options.meta)}
      }`}
    }) + "\\n");
  }
});
`
  );
  chmodSync(path, 0o755);
}
