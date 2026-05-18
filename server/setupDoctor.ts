import http from "node:http";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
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

interface PackageJson {
  name?: string;
  engines?: Record<string, string>;
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export interface DoctorOptions {
  cwd?: string;
  config?: AgentScopeConfig;
  generatedAt?: string;
  nodeVersion?: string;
  platform?: NodeJS.Platform | string;
  homeDir?: string;
  pathEnv?: string;
  checkServerPort?: boolean;
}

const GROK_INSTALL_COMMAND = "curl -fsSL https://x.ai/cli/install.sh | bash";
const SAFE_PLATFORMS = new Set(["linux", "darwin", "win32"]);

export async function runDoctor(
  env: NodeJS.ProcessEnv = process.env,
  options: DoctorOptions = {}
): Promise<DoctorReport> {
  const cwd = options.cwd ?? process.cwd();
  const config = options.config ?? loadConfig(env, cwd);
  const pkg = readPackageJson(cwd);
  const packageLockPath = join(cwd, "package-lock.json");
  const todoPath = join(cwd, "TODO.md");
  const checks = [
    checkNodeVersion(options.nodeVersion ?? process.versions.node),
    checkNpmRuntime(env.npm_config_user_agent),
    checkPackageManager(packageLockPath),
    checkNodeEngine(pkg),
    checkWorkspace(config),
    checkWorkspaceReadable(config),
    checkLocalStateWritable(config),
    checkLocalBind(config),
    checkGrokCommand(config),
    checkGrokBinary(config, options.pathEnv ?? env.PATH ?? "", delimiter),
    checkGrokAuth(options.homeDir ?? homedir()),
    checkRawDebug(config),
    checkYolo(config),
    checkMcpJson(env.AGENTSCOPE_MCP_SERVERS_JSON),
    checkEnvrc(cwd),
    checkPlatform(options.platform ?? process.platform),
    checkPlaywrightInstall(pkg),
    checkTodoSource(todoPath),
    checkCiRuntimeParity(pkg)
  ];

  if (options.checkServerPort === true) {
    checks.push(await checkServerPort(config));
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
  pathEnv: string,
  pathDelimiter: string
): DoctorCheck {
  const foundPath = findExecutable(config.grokBin, pathEnv, pathDelimiter);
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

function checkPlaywrightInstall(pkg: PackageJson): DoctorCheck {
  const ok = Boolean(pkg.devDependencies?.["@playwright/test"]);
  return doctorCheck({
    id: "playwright-install",
    ok,
    severity: "warning",
    message: ok
      ? "Playwright test dependency is declared."
      : "Playwright test dependency is missing.",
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
