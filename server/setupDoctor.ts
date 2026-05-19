import http from "node:http";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync
} from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { homedir } from "node:os";
import { loadConfig, type AgentScopeConfig } from "./config";
import {
  AGENTSCOPE_DOCTOR_SCHEMA_VERSION,
  type DoctorCheck,
  type DoctorReport
} from "../src/lib/setupDoctor";
import type { AcpConnectionMetadata } from "../src/lib/events";
import { discoverGrokExtensionCapabilities } from "./acp/ExtensionRouter";

interface PackageJson {
  name?: string;
  version?: string;
  engines?: Record<string, string>;
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
}

interface PackageLockJson {
  name?: string;
  version?: string;
  lockfileVersion?: number;
  packages?: Record<string, { name?: string; version?: string }>;
}

export interface DoctorOptions {
  cwd?: string;
  config?: AgentScopeConfig;
  generatedAt?: string;
  nodeVersion?: string;
  npmVersion?: string;
  platform?: NodeJS.Platform | string;
  homeDir?: string;
  pathEnv?: string;
  checkServerPort?: boolean;
  checkProcess?: boolean;
  processTimeoutMs?: number;
  acpMetadata?: AcpConnectionMetadata | null;
  vitePort?: number;
  playwrightCacheDir?: string;
  nowMs?: number;
}

const GROK_INSTALL_COMMAND = "curl -fsSL https://x.ai/cli/install.sh | bash";
const SAFE_PLATFORMS = new Set(["linux", "darwin", "win32"]);
const SANDBOX_PLATFORMS = new Set(["linux", "darwin"]);
const MIN_GROK_VERSION = "0.1.0";
const MIN_NPM_VERSION = 10;
const MIN_DISK_BYTES = 256 * 1024 * 1024;
const AUTH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export async function runDoctor(
  env: NodeJS.ProcessEnv = process.env,
  options: DoctorOptions = {}
): Promise<DoctorReport> {
  const cwd = options.cwd ?? process.cwd();
  const config = options.config ?? loadConfig(env, cwd);
  const pkg = readPackageJson(cwd);
  const packageLock = readPackageLock(cwd);
  const packageLockPath = join(cwd, "package-lock.json");
  const todoPath = join(cwd, "TODO.md");
  const home = options.homeDir ?? homedir();
  const processTimeoutMs = options.processTimeoutMs ?? 2_000;
  const pathEnv = options.pathEnv ?? env.PATH ?? "";
  const grokBinary = findExecutable(config.grokBin, pathEnv, delimiter);
  const processProbe = options.checkProcess
    ? await probeGrokProcess(config, processTimeoutMs, grokBinary)
    : null;
  const acpMetadata = options.acpMetadata ?? processProbe?.acpMetadata ?? null;
  const checks = [
    checkNodeVersion(options.nodeVersion ?? process.versions.node),
    checkNpmVersion(options.npmVersion ?? npmVersionFromUserAgent(env.npm_config_user_agent)),
    checkNpmRuntime(env.npm_config_user_agent),
    checkPackageInstall(cwd),
    checkPackageManager(packageLockPath),
    checkPackageIntegrity(pkg, packageLock),
    checkNodeEngine(pkg),
    checkFilesystemPermissions(cwd),
    checkWorkspace(config),
    checkWorkspaceReadable(config),
    checkLocalStateWritable(config),
    checkDiskSpace(cwd),
    checkLocalBind(config),
    checkPublicHostnames(env),
    checkEnvVars(env),
    checkSecretConfigValues(env),
    checkGrokCommand(config),
    checkGrokBinary(config, grokBinary),
    checkGrokVersion(processProbe),
    checkGrokStdioStartup(processProbe, acpMetadata),
    checkAcpCompatibility(acpMetadata, processProbe),
    checkGrokExtensionMethods(acpMetadata, processProbe),
    checkGrokAuth(home),
    checkGrokAuthFreshness(home, options.nowMs ?? Date.now()),
    checkRawDebug(config),
    checkYolo(config),
    checkMcpJson(env.AGENTSCOPE_MCP_SERVERS_JSON),
    checkEnvrc(cwd),
    checkPlatform(options.platform ?? process.platform),
    checkSandboxAvailability(options.platform ?? process.platform, home),
    checkBrowserSupport(cwd),
    checkPlaywrightInstall(pkg, options.playwrightCacheDir ?? join(home, ".cache", "ms-playwright")),
    checkTodoSource(todoPath),
    checkCiRuntimeParity(pkg)
  ];

  if (options.checkServerPort === true) {
    checks.push(await checkServerPort(config));
    checks.push(await checkVitePort(options.vitePort ?? Number(env.AGENTSCOPE_VITE_PORT ?? 5173)));
  }

  return {
    schemaVersion: AGENTSCOPE_DOCTOR_SCHEMA_VERSION,
    ok: checks.every((check) => check.ok || check.severity !== "error"),
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    checks
  };
}

function checkNodeVersion(version: string): DoctorCheck {
  const major = Number(version.split(".")[0]);
  return doctorCheck({
    id: "node-version",
    ok: major >= 20,
    severity: "error",
    message: `Node ${version}; AgentScope requires Node 20 LTS or newer.`,
    remediation: {
      label: "Install Node 20 LTS or newer.",
      docs: "README.md#prerequisites"
    }
  });
}

function checkNpmRuntime(userAgent: string | undefined): DoctorCheck {
  const ok = userAgent === undefined || userAgent.startsWith("npm/");
  return doctorCheck({
    id: "npm-runtime",
    ok,
    severity: "warning",
    message: ok
      ? "npm is the expected package manager for this repository."
      : `Package manager user agent is ${userAgent}.`,
    remediation: {
      label: "Run AgentScope commands through npm.",
      command: "npm run test:all",
      docs: "README.md#validation"
    }
  });
}

function checkNpmVersion(version: string | null): DoctorCheck {
  const major = version ? Number(version.split(".")[0]) : 0;
  const ok = major >= MIN_NPM_VERSION;
  return doctorCheck({
    id: "npm-version",
    ok,
    severity: "warning",
    message: version
      ? `npm ${version}; AgentScope expects npm ${MIN_NPM_VERSION} or newer.`
      : "npm version could not be detected from the npm user agent.",
    remediation: {
      label: "Run AgentScope through npm 10 or newer.",
      command: "npm --version",
      docs: "README.md#prerequisites"
    }
  });
}

function checkPackageInstall(cwd: string): DoctorCheck {
  const ok = existsSync(join(cwd, "node_modules"));
  return doctorCheck({
    id: "package-install",
    ok,
    severity: "error",
    message: ok ? "node_modules is present." : "node_modules is missing.",
    remediation: {
      label: "Install dependencies before running AgentScope.",
      command: "npm install",
      docs: "README.md#quick-start"
    }
  });
}

function checkPackageManager(packageLockPath: string): DoctorCheck {
  const ok = existsSync(packageLockPath);
  return doctorCheck({
    id: "package-manager",
    ok,
    severity: "error",
    message: ok ? "npm lockfile present." : "package-lock.json is missing.",
    remediation: {
      label: "Install dependencies with npm to restore package-lock.json.",
      command: "npm install",
      docs: "README.md#quick-start"
    }
  });
}

function checkPackageIntegrity(pkg: PackageJson, lock: PackageLockJson | null): DoctorCheck {
  const rootLock = lock?.packages?.[""];
  const ok = Boolean(
    lock &&
    lock.lockfileVersion === 3 &&
    pkg.name &&
    rootLock?.name === pkg.name &&
    rootLock.version === pkg.version
  );
  return doctorCheck({
    id: "package-integrity",
    ok,
    severity: "error",
    message: ok
      ? "package-lock.json matches the root package metadata."
      : "package-lock.json is missing, malformed, or does not match package.json.",
    remediation: {
      label: "Regenerate package-lock.json with npm.",
      command: "npm install",
      docs: "package-lock.json"
    }
  });
}

function checkNodeEngine(pkg: PackageJson): DoctorCheck {
  const ok = pkg.engines?.node === ">=20";
  return doctorCheck({
    id: "node-engine",
    ok,
    severity: "error",
    message: `package.json Node engine is ${pkg.engines?.node ?? "unset"}.`,
    remediation: {
      label: "Keep package.json engines.node pinned to >=20.",
      docs: "package.json"
    }
  });
}

function checkWorkspace(config: AgentScopeConfig): DoctorCheck {
  return doctorCheck({
    id: "workspace",
    ok: config.workspaceExists,
    severity: "error",
    message: config.workspaceExists
      ? `Workspace exists: ${config.workspace}`
      : `Workspace does not exist: ${config.workspace}`,
    remediation: {
      label: "Set AGENTSCOPE_WORKSPACE to an existing local directory.",
      docs: ".env.example"
    }
  });
}

function checkFilesystemPermissions(cwd: string): DoctorCheck {
  const ok = canAccess(cwd, constants.R_OK | constants.W_OK);
  return doctorCheck({
    id: "filesystem-permissions",
    ok,
    severity: "error",
    message: ok
      ? `Project directory is readable and writable: ${cwd}`
      : `Project directory is not readable and writable: ${cwd}`,
    remediation: {
      label: "Run AgentScope from a readable and writable local checkout.",
      docs: "README.md#quick-start"
    }
  });
}

function checkDiskSpace(cwd: string): DoctorCheck {
  const available = availableBytes(cwd);
  const ok = available >= MIN_DISK_BYTES;
  return doctorCheck({
    id: "disk-space",
    ok,
    severity: "warning",
    message: ok
      ? `Workspace filesystem has ${formatBytes(available)} available.`
      : `Workspace filesystem has only ${formatBytes(available)} available.`,
    remediation: {
      label: "Free disk space before recording local state, traces, or builds.",
      docs: "docs/safety.md"
    }
  });
}

function checkWorkspaceReadable(config: AgentScopeConfig): DoctorCheck {
  const ok = canAccess(config.workspace, constants.R_OK);
  return doctorCheck({
    id: "workspace-readable",
    ok,
    severity: "error",
    message: ok
      ? `Workspace is readable: ${config.workspace}`
      : `Workspace is not readable: ${config.workspace}`,
    remediation: {
      label: "Choose a readable workspace path.",
      docs: "docs/safety.md"
    }
  });
}

function checkLocalStateWritable(config: AgentScopeConfig): DoctorCheck {
  if (!config.enableLocalState) {
    return doctorCheck({
      id: "local-state-writable",
      ok: true,
      severity: "info",
      message: "Local state is disabled; .agentscope writability is not required."
    });
  }

  const stateDir = join(config.workspace, ".agentscope");
  const probePath = join(stateDir, ".doctor-write-test");
  const ok = canWriteProbe(stateDir, probePath);
  return doctorCheck({
    id: "local-state-writable",
    ok,
    severity: "error",
    message: ok
      ? `.agentscope is writable for local state: ${stateDir}`
      : `.agentscope is not writable for local state: ${stateDir}`,
    remediation: {
      label: "Fix workspace permissions or disable AGENTSCOPE_ENABLE_LOCAL_STATE.",
      docs: "docs/safety.md#local-state-and-privacy"
    }
  });
}

function checkLocalBind(config: AgentScopeConfig): DoctorCheck {
  return doctorCheck({
    id: "local-bind",
    ok: config.host === "127.0.0.1",
    severity: "error",
    message: `Bridge bind host is ${config.host}.`,
    remediation: {
      label: "Use the default local-only bind.",
      docs: "docs/safety.md#network-boundary"
    }
  });
}

function checkGrokCommand(config: AgentScopeConfig): DoctorCheck {
  const command = `${config.grokBin} ${config.grokArgs.join(" ")}`.trim();
  const ok = config.grokBin.length > 0 && config.grokArgs.join(" ") === "agent stdio";
  return doctorCheck({
    id: "grok-command",
    ok,
    severity: "error",
    message: `Grok command: ${command}`,
    remediation: {
      label: "Use grok agent stdio for the ACP bridge.",
      command: "AGENTSCOPE_GROK_ARGS=\"agent stdio\" npm run dev",
      docs: "README.md#configuration"
    }
  });
}

function checkGrokBinary(
  config: AgentScopeConfig,
  foundPath: string | null
): DoctorCheck {
  return doctorCheck({
    id: "grok-binary",
    ok: foundPath !== null,
    severity: "warning",
    message: foundPath
      ? `Grok binary is available at ${foundPath}.`
      : `Grok binary was not found: ${config.grokBin}`,
    remediation: {
      label: "Install Grok Build or set AGENTSCOPE_GROK_BIN.",
      command: GROK_INSTALL_COMMAND,
      docs: "~/.grok/README.md#installation"
    }
  });
}

function checkGrokVersion(probe: ProcessProbeResult | null): DoctorCheck {
  const version = probe?.version;
  const ok = Boolean(version && compareVersions(version, MIN_GROK_VERSION) >= 0);
  return doctorCheck({
    id: "grok-version",
    ok,
    severity: "warning",
    message: version
      ? `Grok version ${version}; AgentScope expects ${MIN_GROK_VERSION} or newer.`
      : `Grok version could not be detected${probe?.versionError ? `: ${probe.versionError}` : "."}`,
    remediation: {
      label: "Install or update Grok Build.",
      command: version ? "grok update" : GROK_INSTALL_COMMAND,
      docs: "~/.grok/README.md#installation"
    }
  });
}

function checkGrokStdioStartup(
  probe: ProcessProbeResult | null,
  metadata: AcpConnectionMetadata | null
): DoctorCheck {
  const ok = Boolean(metadata);
  return doctorCheck({
    id: "grok-stdio-startup",
    ok,
    severity: "warning",
    message: ok
      ? "grok agent stdio initialized successfully."
      : `grok agent stdio did not initialize${probe?.acpError ? `: ${probe.acpError}` : "."}`,
    remediation: {
      label: "Authenticate Grok and verify the ACP stdio command.",
      command: "grok agent stdio",
      docs: "~/.grok/README.md#agent-mode-acp"
    }
  });
}

function checkAcpCompatibility(
  metadata: AcpConnectionMetadata | null,
  probe: ProcessProbeResult | null
): DoctorCheck {
  const missing = missingAcpCapabilities(metadata);
  const ok = Boolean(metadata && metadata.protocolVersion === "1" && missing.length === 0);
  return doctorCheck({
    id: "acp-compatibility",
    ok,
    severity: "warning",
    message: metadata
      ? `ACP protocol ${metadata.protocolVersion ?? "unknown"}; missing capabilities: ${missing.join(", ") || "none"}.`
      : `ACP compatibility could not be verified${probe?.acpError ? `: ${probe.acpError}` : "."}`,
    remediation: {
      label: "Update Grok Build or keep unsupported extension methods fail-closed.",
      command: "grok update",
      docs: "docs/architecture.md#acp-lifecycle"
    }
  });
}

function checkGrokExtensionMethods(
  metadata: AcpConnectionMetadata | null,
  probe: ProcessProbeResult | null
): DoctorCheck {
  const mismatches = extensionMethodMismatches(metadata);
  const ok = Boolean(metadata) && mismatches.length === 0;
  return doctorCheck({
    id: "grok-extension-methods",
    ok,
    severity: "warning",
    message: metadata
      ? mismatches.length > 0
        ? `Grok extension method mismatches: ${mismatches.join("; ")}.`
        : "Grok extension method inventory matches AgentScope's fail-closed router allowlists or was not reported."
      : `Grok extension methods could not be verified${probe?.acpError ? `: ${probe.acpError}` : "."}`,
    remediation: {
      label: "Update Grok Build or keep mismatched extension methods fail-closed.",
      command: "grok update",
      docs: "docs/acp-event-map.md#xai-extension-router"
    }
  });
}

function checkGrokAuth(homeDir: string): DoctorCheck {
  const authPath = join(homeDir, ".grok", "auth.json");
  const ok = existsSync(authPath);
  return doctorCheck({
    id: "grok-auth-presence",
    ok,
    severity: "warning",
    message: ok
      ? "Grok auth file is present; token contents were not read."
      : "Grok auth file is missing; token contents were not read.",
    remediation: {
      label: "Authenticate Grok Build locally.",
      command: "grok login",
      docs: "~/.grok/README.md#authentication"
    }
  });
}

function checkGrokAuthFreshness(homeDir: string, nowMs: number): DoctorCheck {
  const authPath = join(homeDir, ".grok", "auth.json");
  const modifiedAt = modifiedTime(authPath);
  const ok = modifiedAt !== null && nowMs - modifiedAt.getTime() <= AUTH_MAX_AGE_MS;
  return doctorCheck({
    id: "grok-auth-freshness",
    ok,
    severity: "warning",
    message: modifiedAt
      ? `Grok auth file timestamp is ${modifiedAt.toISOString()}; token contents were not read.`
      : "Grok auth freshness could not be checked because the auth file is missing.",
    remediation: {
      label: "Refresh Grok authentication locally.",
      command: "grok login",
      docs: "~/.grok/README.md#authentication"
    }
  });
}

function checkRawDebug(config: AgentScopeConfig): DoctorCheck {
  return doctorCheck({
    id: "raw-debug",
    ok: !config.debugRaw,
    severity: "error",
    message: config.debugRaw
      ? "Raw ACP payload debug mode is enabled."
      : "Raw ACP payload debug mode is disabled.",
    remediation: {
      label: "Unset AGENTSCOPE_DEBUG_RAW unless actively debugging.",
      docs: "docs/safety.md#raw-payloads"
    }
  });
}

function checkYolo(config: AgentScopeConfig): DoctorCheck {
  return doctorCheck({
    id: "yolo",
    ok: !config.yoloWarning,
    severity: "error",
    message: config.yoloWarning ? "`--yolo` is configured." : "`--yolo` is not configured.",
    remediation: {
      label: "Remove --yolo from AGENTSCOPE_GROK_ARGS.",
      docs: "docs/safety.md#permission-and-sandboxing"
    }
  });
}

function checkMcpJson(value: string | undefined): DoctorCheck {
  if (value === undefined || value.trim() === "") {
    return doctorCheck({
      id: "mcp-json",
      ok: true,
      severity: "info",
      message: "No AGENTSCOPE_MCP_SERVERS_JSON value configured."
    });
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    const ok = Array.isArray(parsed);
    return doctorCheck({
      id: "mcp-json",
      ok,
      severity: "error",
      message: ok
        ? "AGENTSCOPE_MCP_SERVERS_JSON contains a JSON array."
        : "AGENTSCOPE_MCP_SERVERS_JSON must be a JSON array.",
      remediation: {
        label: "Use a JSON array of MCP server descriptors.",
        docs: ".env.example"
      }
    });
  } catch {
    return doctorCheck({
      id: "mcp-json",
      ok: false,
      severity: "error",
      message: "AGENTSCOPE_MCP_SERVERS_JSON is not valid JSON.",
      remediation: {
        label: "Fix or unset AGENTSCOPE_MCP_SERVERS_JSON.",
        docs: ".env.example"
      }
    });
  }
}

function checkEnvVars(env: NodeJS.ProcessEnv): DoctorCheck {
  const invalid = [
    invalidPositivePort("AGENTSCOPE_PORT", env.AGENTSCOPE_PORT),
    invalidPositivePort("AGENTSCOPE_VITE_PORT", env.AGENTSCOPE_VITE_PORT),
    invalidBoolean("AGENTSCOPE_DEBUG_RAW", env.AGENTSCOPE_DEBUG_RAW),
    invalidBoolean("AGENTSCOPE_READ_ONLY_PROMPT", env.AGENTSCOPE_READ_ONLY_PROMPT),
    invalidBoolean("AGENTSCOPE_ENABLE_LOCAL_STATE", env.AGENTSCOPE_ENABLE_LOCAL_STATE),
    invalidBoolean("AGENTSCOPE_ENABLE_DAD_PANEL", env.AGENTSCOPE_ENABLE_DAD_PANEL)
  ].filter((entry): entry is string => Boolean(entry));
  const ok = invalid.length === 0;
  return doctorCheck({
    id: "env-vars",
    ok,
    severity: "error",
    message: ok
      ? "AgentScope environment variables are parseable."
      : `Invalid AgentScope environment variables: ${invalid.join(", ")}.`,
    remediation: {
      label: "Fix or unset invalid AgentScope environment values.",
      docs: ".env.example"
    }
  });
}

function checkSecretConfigValues(env: NodeJS.ProcessEnv): DoctorCheck {
  const unsafeKeys = Object.entries(env)
    .filter(([key, value]) => key.startsWith("AGENTSCOPE_") && secretLike(value ?? ""))
    .map(([key]) => key);
  const ok = unsafeKeys.length === 0;
  return doctorCheck({
    id: "secret-config-values",
    ok,
    severity: "error",
    message: ok
      ? "Displayable AgentScope config does not contain obvious secret-looking values."
      : `Secret-looking values detected in displayable config keys: ${unsafeKeys.join(", ")}.`,
    remediation: {
      label: "Remove secrets from AgentScope displayable environment variables.",
      docs: "docs/safety.md#secrets"
    }
  });
}

function checkPublicHostnames(env: NodeJS.ProcessEnv): DoctorCheck {
  const host = env.AGENTSCOPE_HOST;
  const wsUrl = env.VITE_AGENTSCOPE_WS_URL;
  const unsafe = [
    host && !isLocalHostname(host) ? "AGENTSCOPE_HOST" : "",
    wsUrl && !isLocalUrl(wsUrl) ? "VITE_AGENTSCOPE_WS_URL" : ""
  ].filter(Boolean);
  const ok = unsafe.length === 0;
  return doctorCheck({
    id: "public-hostnames",
    ok,
    severity: "error",
    message: ok
      ? "Configured browser/server hostnames are local-only."
      : `Public hostnames are not allowed for AgentScope: ${unsafe.join(", ")}.`,
    remediation: {
      label: "Use localhost or 127.0.0.1 for AgentScope browser and bridge URLs.",
      docs: "docs/safety.md#defaults"
    }
  });
}

function checkEnvrc(cwd: string): DoctorCheck {
  const envrcPath = join(cwd, ".envrc");
  const ok = !existsSync(envrcPath);
  return doctorCheck({
    id: "envrc",
    ok,
    severity: "warning",
    message: ok ? ".envrc is not present." : ".envrc is present and should be reviewed.",
    remediation: {
      label: "Review .envrc before trusting shell-loaded environment values.",
      docs: "docs/safety.md"
    }
  });
}

function checkPlatform(platform: string): DoctorCheck {
  const ok = SAFE_PLATFORMS.has(platform);
  return doctorCheck({
    id: "platform",
    ok,
    severity: "warning",
    message: ok
      ? `Platform ${platform} is supported for local development.`
      : `Platform ${platform} has not been validated for AgentScope.`,
    remediation: {
      label: "Use Linux, macOS, or Windows for the supported local workflow.",
      docs: "README.md#prerequisites"
    }
  });
}

function checkSandboxAvailability(platform: string, homeDir: string): DoctorCheck {
  const sandboxEvents = join(homeDir, ".grok", "sandbox-events.jsonl");
  const ok = SANDBOX_PLATFORMS.has(platform);
  return doctorCheck({
    id: "sandbox-availability",
    ok,
    severity: "warning",
    message: ok
      ? `Sandbox diagnostics are supported on ${platform}; events file ${existsSync(sandboxEvents) ? "is present" : "is not present"}.`
      : `Sandbox diagnostics have not been validated on ${platform}.`,
    remediation: {
      label: "Use a supported local platform or treat sandbox status as unavailable.",
      docs: "docs/safety.md#permissions"
    }
  });
}

function checkBrowserSupport(cwd: string): DoctorCheck {
  const config = readText(join(cwd, "playwright.config.ts"));
  const ok = config.includes("chromium") && config.includes("mobile-chromium");
  return doctorCheck({
    id: "browser-support",
    ok,
    severity: "warning",
    message: ok
      ? "Desktop Chromium and Mobile Chrome smoke projects are configured."
      : "Expected desktop and mobile browser smoke projects are missing.",
    remediation: {
      label: "Restore Playwright desktop and mobile smoke projects.",
      docs: "playwright.config.ts"
    }
  });
}

function checkPlaywrightInstall(pkg: PackageJson, cacheDir: string): DoctorCheck {
  const dependencyDeclared = Boolean(pkg.devDependencies?.["@playwright/test"]);
  const browsersInstalled = directoryHasEntries(cacheDir);
  const ok = dependencyDeclared && browsersInstalled;
  return doctorCheck({
    id: "playwright-install",
    ok,
    severity: "warning",
    message: ok
      ? "Playwright dependency and browser cache are present."
      : "Playwright dependency or browser cache is missing.",
    remediation: {
      label: "Install dependencies and browser fixtures before smoke tests.",
      command: "npm install && npx playwright install",
      docs: "README.md#validation"
    }
  });
}

function checkTodoSource(todoPath: string): DoctorCheck {
  const ok = readText(todoPath).includes("AgentScope TODO: Complete Product Build");
  return doctorCheck({
    id: "todo-source",
    ok,
    severity: "error",
    message: ok
      ? "TODO.md source-of-truth header is present."
      : "TODO.md source-of-truth header is missing.",
    remediation: {
      label: "Restore TODO.md as the AgentScope source of truth.",
      docs: "TODO.md"
    }
  });
}

function checkCiRuntimeParity(pkg: PackageJson): DoctorCheck {
  const scripts = readPackageScripts(pkg);
  const ok = scripts.includes("test:all") && scripts.includes("doctor");
  return doctorCheck({
    id: "ci-runtime-parity",
    ok,
    severity: "error",
    message: ok
      ? "package.json exposes doctor and test:all validation scripts."
      : "package.json is missing doctor or test:all validation scripts.",
    remediation: {
      label: "Keep doctor wired into the documented validation workflow.",
      docs: "package.json"
    }
  });
}

async function checkServerPort(config: AgentScopeConfig): Promise<DoctorCheck> {
  const ok = await canBindPort(config.host, config.port);
  return doctorCheck({
    id: "server-port",
    ok,
    severity: "error",
    message: ok
      ? `Bridge port ${config.port} is available on ${config.host}.`
      : `Bridge port ${config.port} is already in use on ${config.host}.`,
    remediation: {
      label: "Stop the conflicting process or set AGENTSCOPE_PORT.",
      command: `AGENTSCOPE_PORT=${config.port + 1} npm run dev`,
      docs: ".env.example"
    }
  });
}

async function checkVitePort(port: number): Promise<DoctorCheck> {
  const ok = await canBindPort("127.0.0.1", port);
  return doctorCheck({
    id: "vite-port",
    ok,
    severity: "error",
    message: ok
      ? `Vite port ${port} is available on 127.0.0.1.`
      : `Vite port ${port} is already in use on 127.0.0.1.`,
    remediation: {
      label: "Stop the conflicting process or choose another Vite port.",
      command: `npm run dev:web -- --port ${port + 1}`,
      docs: "README.md#quick-start"
    }
  });
}

function doctorCheck(input: DoctorCheck): DoctorCheck {
  if (input.ok) {
    const { id, ok, severity, message } = input;
    return { id, ok, severity, message };
  }
  return input;
}

function readPackageJson(cwd: string): PackageJson {
  try {
    return JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as PackageJson;
  } catch {
    return {};
  }
}

function readPackageLock(cwd: string): PackageLockJson | null {
  try {
    return JSON.parse(readFileSync(join(cwd, "package-lock.json"), "utf8")) as PackageLockJson;
  } catch {
    return null;
  }
}

function readPackageScripts(pkg: PackageJson): string[] {
  const value = pkg.scripts;
  return value && typeof value === "object" ? Object.keys(value) : [];
}

function readText(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function canAccess(path: string, mode: number): boolean {
  try {
    accessSync(path, mode);
    return true;
  } catch {
    return false;
  }
}

function canWriteProbe(stateDir: string, probePath: string): boolean {
  try {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(probePath, "ok", { flag: "w" });
    rmSync(probePath, { force: true });
    return true;
  } catch {
    return false;
  }
}

function findExecutable(command: string, pathEnv: string, pathDelimiter: string): string | null {
  if (command.includes("/") || command.includes("\\")) {
    return canAccess(command, constants.X_OK) ? command : null;
  }

  for (const directory of pathEnv.split(pathDelimiter).filter(Boolean)) {
    const candidate = resolve(directory, command);
    if (canAccess(candidate, constants.X_OK)) {
      return candidate;
    }
  }
  return null;
}

function canBindPort(host: string, port: number): Promise<boolean> {
  return new Promise((resolveBind) => {
    const server = http.createServer();
    server.once("error", () => resolveBind(false));
    server.listen(port, host, () => {
      server.close(() => resolveBind(true));
    });
  });
}

interface ProcessProbeResult {
  version: string | null;
  versionError: string | null;
  acpMetadata: AcpConnectionMetadata | null;
  acpError: string | null;
}

async function probeGrokProcess(
  config: AgentScopeConfig,
  timeoutMs: number,
  grokBinary: string | null
): Promise<ProcessProbeResult> {
  if (!grokBinary) {
    return {
      version: null,
      versionError: "Grok binary is unavailable.",
      acpMetadata: null,
      acpError: "Grok binary is unavailable."
    };
  }

  if (!isDirectory(config.workspace)) {
    return {
      version: null,
      versionError: `Workspace is not a directory: ${config.workspace}`,
      acpMetadata: null,
      acpError: `Workspace is not a directory: ${config.workspace}`
    };
  }

  const version = await runProcess(grokBinary, ["--version"], config.workspace, timeoutMs);
  const acp = await runAcpInitializeProbe(grokBinary, config.grokArgs, config.workspace, timeoutMs);

  return {
    version: parseGrokVersion(`${version.stdout}\n${version.stderr}`),
    versionError: version.ok ? null : version.error,
    acpMetadata: acp.metadata,
    acpError: acp.error
  };
}

interface ProcessResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string;
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs: number
): Promise<ProcessResult> {
  return new Promise((resolveProcess) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "pipe"] }) as ChildProcessWithoutNullStreams;
    const finish = (result: ProcessResult) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      resolveProcess(result);
    };
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      finish({
        ok: false,
        stdout,
        stderr,
        error: `Process timed out after ${timeoutMs}ms.`
      });
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      finish({ ok: false, stdout, stderr, error: error.message });
    });
    child.on("exit", (code, signal) => {
      finish({
        ok: code === 0,
        stdout,
        stderr,
        error: code === 0 ? "" : `Process exited with code ${code ?? "null"} and signal ${signal ?? "null"}.`
      });
    });
  });
}

interface AcpProbeResult {
  metadata: AcpConnectionMetadata | null;
  error: string | null;
}

function runAcpInitializeProbe(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs: number
): Promise<AcpProbeResult> {
  return new Promise((resolveProbe) => {
    let pending = "";
    let settled = false;
    const child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "pipe"] }) as ChildProcessWithoutNullStreams;

    const finish = (result: AcpProbeResult) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      child.kill("SIGTERM");
      resolveProbe(result);
    };

    const timeout = setTimeout(() => {
      finish({
        metadata: null,
        error: `ACP initialize timed out after ${timeoutMs}ms.`
      });
    }, timeoutMs);
    const finishError = (error: Error) => {
      finish({ metadata: null, error: error.message });
    };

    child.stdin.on("error", finishError);
    child.stdout.on("data", (chunk: Buffer) => {
      pending += chunk.toString("utf8");
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() as string;
      for (const line of lines) {
        const parsed = parseJsonLine(line);
        if (!parsed || parsed.id !== "agentscope-doctor-initialize") {
          continue;
        }
        if (parsed.error) {
          finish({
            metadata: null,
            error: formatJsonRpcError(parsed.error)
          });
          return;
        }
        finish({ metadata: parseAcpMetadata(parsed.result), error: null });
        return;
      }
    });
    child.stderr.resume();
    child.on("error", finishError);
    child.on("exit", (code, signal) => {
      finish({
        metadata: null,
        error: `ACP process exited before initialize response with code ${code ?? "null"} and signal ${signal ?? "null"}.`
      });
    });

    const request = {
      jsonrpc: "2.0",
      id: "agentscope-doctor-initialize",
      method: "initialize",
      params: {
        protocolVersion: "1",
        clientInfo: {
          name: "AgentScope Doctor",
          version: "0.0.0"
        },
        capabilities: {
          session: true,
          streaming: true,
          permissions: true
        }
      }
    };

    child.stdin.write(`${JSON.stringify(request)}\n`);
  });
}

function parseGrokVersion(output: string): string | null {
  return /grok\s+(\d+\.\d+\.\d+)/i.exec(output)?.[1] ?? null;
}

function parseJsonLine(line: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(line) as unknown;
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function parseAcpMetadata(result: unknown): AcpConnectionMetadata {
  const record = result && typeof result === "object" ? result as Record<string, unknown> : {};
  const serverInfo =
    record.serverInfo && typeof record.serverInfo === "object"
      ? record.serverInfo as Record<string, unknown>
      : {};
  const meta =
    record._meta && typeof record._meta === "object"
      ? record._meta as Record<string, unknown>
      : {};
  const agentCapabilities =
    record.agentCapabilities && typeof record.agentCapabilities === "object"
      ? record.agentCapabilities as Record<string, unknown>
      : {};
  const capabilities = buildAcpCapabilities(record, agentCapabilities);
  const protocolVersion =
    typeof record.protocolVersion === "string" || typeof record.protocolVersion === "number"
      ? String(record.protocolVersion)
      : null;
  const warnings = [
    protocolVersion === "1" ? "" : "Unsupported ACP protocol version.",
    ...missingAcpCapabilities({
      protocolVersion,
      serverInfo: {},
      capabilities,
      warnings: []
    }).map((capability) => `Missing ACP capability: ${capability}.`)
  ].filter(Boolean);

  return {
    protocolVersion,
    serverInfo: {
      name: typeof serverInfo.name === "string" ? serverInfo.name : "grok",
      version: typeof serverInfo.version === "string"
        ? serverInfo.version
        : typeof meta.agentVersion === "string"
          ? meta.agentVersion
          : undefined
    },
    capabilities,
    extensions: discoverGrokExtensionCapabilities(capabilities),
    warnings
  };
}

function buildAcpCapabilities(
  record: Record<string, unknown>,
  agentCapabilities: Record<string, unknown>
): Record<string, unknown> {
  const rootExtensions = asObjectRecord(record.extensions);
  const capabilities =
    record.capabilities && typeof record.capabilities === "object"
      ? record.capabilities as Record<string, unknown>
      : {};
  const capabilityExtensions = asObjectRecord(capabilities.extensions);
  const mergedCapabilities = Object.keys(rootExtensions).length > 0
    ? {
        ...capabilities,
        extensions: {
          ...capabilityExtensions,
          ...rootExtensions
        }
      }
    : capabilities;
  if (Object.keys(agentCapabilities).length === 0) {
    return mergedCapabilities;
  }
  return {
    ...mergedCapabilities,
    agentCapabilities,
    loadSession: agentCapabilities.loadSession,
    promptCapabilities: agentCapabilities.promptCapabilities,
    mcpCapabilities: agentCapabilities.mcpCapabilities
  };
}

function extensionMethodMismatches(metadata: AcpConnectionMetadata | null): string[] {
  if (!metadata) {
    return ["extension metadata unavailable"];
  }

  const extensions = metadata.extensions ?? discoverGrokExtensionCapabilities(metadata.capabilities);
  return extensions.flatMap((extension) => {
    const reported = reportedExtensionMethods(metadata.capabilities, extension.capabilityKey, extension.category);
    if (!reported) {
      return [];
    }
    const allowed = new Set(extension.methods);
    const unknown = reported.filter((method) => !allowed.has(method));
    return unknown.length > 0
      ? [`${extension.capabilityKey} reported unsupported methods ${unknown.join(", ")}`]
      : [];
  });
}

function reportedExtensionMethods(
  capabilities: Record<string, unknown>,
  capabilityKey: string,
  category: string
): string[] | null {
  const extensions = asObjectRecord(capabilities.extensions);
  const xai = asObjectRecord(capabilities.xai ?? capabilities["x.ai"]);
  const candidates = [
    capabilities[capabilityKey],
    capabilities[category],
    extensions[capabilityKey],
    extensions[category],
    xai[capabilityKey],
    xai[category]
  ];

  for (const candidate of candidates) {
    const methods = methodList(candidate);
    if (methods) {
      return methods;
    }
  }
  return null;
}

function methodList(value: unknown): string[] | null {
  if (Array.isArray(value) && value.every((entry) => typeof entry === "string")) {
    return normalizeMethods(value);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["methods", "allowedMethods", "supportedMethods"]) {
    const methods = record[key];
    if (Array.isArray(methods) && methods.every((entry) => typeof entry === "string")) {
      return normalizeMethods(methods);
    }
  }
  return null;
}

function normalizeMethods(methods: string[]): string[] {
  return [...new Set(methods.map((method) => method.toLowerCase()))];
}

function asObjectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function formatJsonRpcError(error: unknown): string {
  if (!error || typeof error !== "object") {
    return "ACP initialize returned an unknown error.";
  }
  const record = error as Record<string, unknown>;
  const code = typeof record.code === "number" || typeof record.code === "string"
    ? ` ${record.code}`
    : "";
  const message = typeof record.message === "string" ? record.message : "unknown JSON-RPC error";
  return `ACP initialize failed${code}: ${message}`;
}

function compareVersions(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    const difference = a[index] - b[index];
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

function missingAcpCapabilities(metadata: AcpConnectionMetadata | null): string[] {
  if (!metadata) {
    return ["session", "streaming", "permissions"];
  }
  return ["session", "streaming", "permissions"].filter(
    (capability) => !hasRequiredAcpCapability(metadata, capability)
  );
}

function hasRequiredAcpCapability(
  metadata: AcpConnectionMetadata,
  capability: string
): boolean {
  if (metadata.capabilities[capability] === true) {
    return true;
  }
  if (capability === "session" && metadata.capabilities.loadSession === true) {
    return true;
  }
  if (
    capability === "streaming" &&
    metadata.capabilities.promptCapabilities &&
    typeof metadata.capabilities.promptCapabilities === "object"
  ) {
    return true;
  }
  return false;
}

function npmVersionFromUserAgent(userAgent: string | undefined): string | null {
  return /npm\/(\d+\.\d+\.\d+)/.exec(userAgent ?? "")?.[1] ?? null;
}

function invalidPositivePort(name: string, value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65_535 ? null : name;
}

function invalidBoolean(name: string, value: string | undefined): string | null {
  if (value === undefined || value === "") {
    return null;
  }
  return /^(1|0|true|false|yes|no|on|off)$/i.test(value) ? null : name;
}

function secretLike(value: string): boolean {
  return /(?:sk-|xai-|Bearer\s+|api[_-]?key=|token=|password=)/i.test(value);
}

function isLocalUrl(value: string): boolean {
  try {
    return isLocalHostname(new URL(value).hostname);
  } catch {
    return false;
  }
}

function isLocalHostname(value: string): boolean {
  return value === "127.0.0.1" || value === "localhost" || value === "::1";
}

function modifiedTime(path: string): Date | null {
  try {
    return statSync(path).mtime;
  } catch {
    return null;
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function availableBytes(path: string): number {
  try {
    const stats = statfsSync(path);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return 0;
  }
}

function formatBytes(bytes: number): string {
  return `${Math.floor(bytes / (1024 * 1024))} MiB`;
}

function directoryHasEntries(path: string): boolean {
  try {
    return readdirSync(path).length > 0;
  } catch {
    return false;
  }
}
