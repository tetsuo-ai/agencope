import { spawn } from "node:child_process";
import { resolve } from "node:path";
import {
  AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION,
  buildHeadlessCommand,
  summarizeHeadlessExit,
  type HeadlessCommandOptions,
  type HeadlessRunApiResponse
} from "../src/lib/headlessLab";
import type { AgentScopeConfig } from "./config";

export interface HeadlessProcessRunOptions {
  cwd: string;
  timeoutMs: number;
  env: NodeJS.ProcessEnv;
}

export interface HeadlessProcessRunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export type HeadlessProcessRunner = (
  command: string,
  args: string[],
  options: HeadlessProcessRunOptions
) => Promise<HeadlessProcessRunResult>;

type HeadlessRunValidation =
  | { ok: true; options: HeadlessCommandOptions }
  | { ok: false; error: string };

type HeadlessRunResult =
  | { ok: true; response: HeadlessRunApiResponse }
  | { ok: false; status: number; error: string };

const HEADLESS_OUTPUT_MAX_BYTES = 128 * 1024;

export function validateHeadlessRunRequest(value: unknown): HeadlessRunValidation {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "prompt",
    "model",
    "workspace",
    "outputFormat",
    "sessionMode",
    "sessionId",
    "tools",
    "disallowedTools",
    "maxTurns",
    "effort",
    "permissionMode",
    "allowRules",
    "denyRules",
    "yolo",
    "executionMode"
  ])) {
    return { ok: false, error: "Headless run requires structured command options." };
  }
  if (
    typeof value.prompt !== "string" ||
    typeof value.model !== "string" ||
    typeof value.workspace !== "string" ||
    !["plain", "json", "streaming-json"].includes(String(value.outputFormat)) ||
    !["new", "session-id", "resume", "continue"].includes(String(value.sessionMode)) ||
    typeof value.sessionId !== "string" ||
    typeof value.tools !== "string" ||
    typeof value.disallowedTools !== "string" ||
    typeof value.maxTurns !== "number" ||
    !Number.isFinite(value.maxTurns) ||
    value.maxTurns < 0 ||
    !["low", "medium", "high"].includes(String(value.effort)) ||
    typeof value.permissionMode !== "string" ||
    typeof value.allowRules !== "string" ||
    typeof value.denyRules !== "string" ||
    typeof value.yolo !== "boolean" ||
    !["copy-only", "dry-run", "run-safe"].includes(String(value.executionMode))
  ) {
    return { ok: false, error: "Headless command options are malformed." };
  }
  return { ok: true, options: value as unknown as HeadlessCommandOptions };
}

export async function runHeadlessCommand(
  config: AgentScopeConfig,
  options: HeadlessCommandOptions,
  runner: HeadlessProcessRunner = runHeadlessProcess
): Promise<HeadlessRunResult> {
  const preview = buildHeadlessCommand(options);
  if (options.executionMode !== "run-safe") {
    return { ok: false, status: 400, error: "Headless run-safe mode is required." };
  }
  if (preview.riskLevel !== "read" || preview.confirmationRequired || options.yolo) {
    return { ok: false, status: 403, error: "Only read-risk headless commands can run from the browser." };
  }
  if (!workspaceAllowed(config.workspace, options.workspace)) {
    return { ok: false, status: 403, error: "Headless runs are limited to the configured workspace." };
  }

  const result = await runner(config.grokBin, preview.args.slice(1), {
    cwd: config.workspace,
    timeoutMs: config.promptTimeoutMs,
    env: process.env
  });
  return {
    ok: true,
    response: {
      schemaVersion: AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION,
      ok: true,
      preview,
      exitCode: result.exitCode,
      stdoutBytes: Buffer.byteLength(result.stdout, "utf8"),
      stderrBytes: Buffer.byteLength(result.stderr, "utf8"),
      timedOut: result.timedOut,
      summary: summarizeHeadlessExit(result.exitCode, result.stdout, result.stderr, options.outputFormat)
    }
  };
}

export function runHeadlessProcess(
  command: string,
  args: string[],
  options: HeadlessProcessRunOptions
): Promise<HeadlessProcessRunResult> {
  return new Promise((resolveResult) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, options.timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes <= HEADLESS_OUTPUT_MAX_BYTES) {
        stdout.push(chunk);
      }
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes <= HEADLESS_OUTPUT_MAX_BYTES) {
        stderr.push(chunk);
      }
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolveResult({
        exitCode: 127,
        stdout: "",
        stderr: error.message,
        timedOut
      });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolveResult({
        exitCode: timedOut ? 124 : code ?? 1,
        stdout: Buffer.concat(stdout).toString("utf8"),
        stderr: Buffer.concat(stderr).toString("utf8"),
        timedOut
      });
    });
  });
}

function workspaceAllowed(configWorkspace: string, requestedWorkspace: string): boolean {
  const configured = resolve(configWorkspace);
  const requested = requestedWorkspace.trim() === "." ? configured : resolve(requestedWorkspace);
  return requested === configured;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key)) &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}
