import { redactSecretText } from "./redaction";

export const AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION = 1;

export type HeadlessOutputFormat = "plain" | "json" | "streaming-json";
export type HeadlessEffort = "low" | "medium" | "high";
export type HeadlessSessionMode = "new" | "session-id" | "resume" | "continue";
export type HeadlessExecutionMode = "copy-only" | "dry-run";

export interface HeadlessCommandOptions {
  prompt: string;
  model: string;
  workspace: string;
  outputFormat: HeadlessOutputFormat;
  sessionMode: HeadlessSessionMode;
  sessionId: string;
  tools: string;
  disallowedTools: string;
  maxTurns: number;
  effort: HeadlessEffort;
  permissionMode: string;
  allowRules: string;
  denyRules: string;
  yolo: boolean;
  executionMode: HeadlessExecutionMode;
}

export interface HeadlessCommandPreview {
  schemaVersion: typeof AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION;
  args: string[];
  shellCommand: string;
  confirmationRequired: boolean;
  executionMode: HeadlessExecutionMode;
  riskLevel: "read" | "write" | "execute" | "yolo";
  warnings: string[];
  sessionExample: string;
  ciExample: string;
  outputExample: string;
}

export interface ParsedHeadlessJsonOutput {
  ok: boolean;
  text: string;
  sessionId: string | null;
  requestId: string | null;
  stopReason: string | null;
  error: string | null;
}

export interface ParsedStreamingHeadlessOutput {
  ok: boolean;
  events: Array<{ type: string; data: string; sessionId: string | null }>;
  text: string;
  thoughts: string[];
  sessionId: string | null;
  malformedLines: string[];
}

export interface HeadlessExitSummary {
  ok: boolean;
  message: string;
  output: ParsedHeadlessJsonOutput | ParsedStreamingHeadlessOutput | { text: string };
}

const WRITE_OR_EXECUTE_RULE = /^(bash|edit|write|mcptool)\b/i;

export function defaultHeadlessOptions(): HeadlessCommandOptions {
  return {
    prompt: "Explore this repository and summarize the architecture. Do not edit files.",
    model: "grok-build",
    workspace: ".",
    outputFormat: "json",
    sessionMode: "new",
    sessionId: "agentscope-demo",
    tools: "read_file,grep,list_dir",
    disallowedTools: "run_terminal_cmd,search_replace,write_file,Agent",
    maxTurns: 4,
    effort: "medium",
    permissionMode: "default",
    allowRules: "Read(**)",
    denyRules: "Bash,Edit,Write",
    yolo: false,
    executionMode: "copy-only"
  };
}

export function buildHeadlessCommand(options: HeadlessCommandOptions): HeadlessCommandPreview {
  const args = ["grok", "-p", options.prompt.trim() || defaultHeadlessOptions().prompt];
  pushPair(args, "--model", options.model);
  pushPair(args, "--cwd", options.workspace);
  pushPair(args, "--output-format", options.outputFormat);
  if (options.sessionMode === "session-id") {
    pushPair(args, "--session-id", options.sessionId);
  } else if (options.sessionMode === "resume") {
    pushPair(args, "--resume", options.sessionId);
  } else if (options.sessionMode === "continue") {
    args.push("--continue");
  }
  pushPair(args, "--tools", normalizeCsv(options.tools).join(","));
  pushPair(args, "--disallowed-tools", normalizeCsv(options.disallowedTools).join(","));
  if (Number.isFinite(options.maxTurns) && options.maxTurns > 0) {
    pushPair(args, "--max-turns", String(Math.floor(options.maxTurns)));
  }
  pushPair(args, "--effort", options.effort);
  if (options.permissionMode.trim() && options.permissionMode !== "default") {
    pushPair(args, "--permission-mode", options.permissionMode);
  }
  for (const rule of normalizeLines(options.allowRules)) {
    pushPair(args, "--allow", rule);
  }
  for (const rule of normalizeLines(options.denyRules)) {
    pushPair(args, "--deny", rule);
  }
  if (options.yolo) {
    args.push("--yolo");
  }

  const confirmationRequired = requiresConfirmation(options);
  const riskLevel = options.yolo
    ? "yolo"
    : normalizeLines(options.allowRules).some((rule) => WRITE_OR_EXECUTE_RULE.test(rule))
      ? "execute"
      : normalizeCsv(options.disallowedTools).some((tool) => tool.includes("write") || tool.includes("search_replace"))
        ? "read"
        : "write";
  const shellCommand = args.map(shellQuote).join(" ");
  return {
    schemaVersion: AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION,
    args,
    shellCommand,
    confirmationRequired,
    executionMode: options.executionMode,
    riskLevel,
    warnings: headlessWarnings(options, confirmationRequired),
    sessionExample: `${shellCommand} | jq -r '.sessionId'`,
    ciExample: `${shellCommand} | jq -r '.text'`,
    outputExample: outputExample(options.outputFormat)
  };
}

export function parseHeadlessJsonOutput(value: string): ParsedHeadlessJsonOutput {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return {
      ok: typeof parsed.text === "string",
      text: typeof parsed.text === "string" ? redactSecretText(parsed.text) : "",
      sessionId: typeof parsed.sessionId === "string" ? redactSecretText(parsed.sessionId) : null,
      requestId: typeof parsed.requestId === "string" ? redactSecretText(parsed.requestId) : null,
      stopReason: typeof parsed.stopReason === "string" ? redactSecretText(parsed.stopReason) : null,
      error: typeof parsed.text === "string" ? null : "Headless JSON output is missing text."
    };
  } catch {
    return {
      ok: false,
      text: "",
      sessionId: null,
      requestId: null,
      stopReason: null,
      error: "Headless JSON output is malformed."
    };
  }
}

export function parseStreamingHeadlessOutput(value: string): ParsedStreamingHeadlessOutput {
  const events: ParsedStreamingHeadlessOutput["events"] = [];
  const thoughts: string[] = [];
  const malformedLines: string[] = [];
  let text = "";
  let sessionId: string | null = null;

  for (const line of value.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean)) {
    try {
      const event = JSON.parse(line) as Record<string, unknown>;
      const type = typeof event.type === "string" ? event.type : "unknown";
      const data = typeof event.data === "string" ? redactSecretText(event.data) : "";
      const eventSessionId = typeof event.sessionId === "string" ? redactSecretText(event.sessionId) : null;
      if (type === "text") {
        text += data;
      } else if (type === "thought") {
        thoughts.push(data);
      } else if (type === "end" && eventSessionId) {
        sessionId = eventSessionId;
      }
      events.push({ type, data, sessionId: eventSessionId });
    } catch {
      malformedLines.push(redactSecretText(line));
    }
  }

  return {
    ok: malformedLines.length === 0,
    events,
    text,
    thoughts,
    sessionId,
    malformedLines
  };
}

export function summarizeHeadlessExit(
  exitCode: number,
  stdout: string,
  stderr: string,
  outputFormat: HeadlessOutputFormat
): HeadlessExitSummary {
  const output = outputFormat === "json"
    ? parseHeadlessJsonOutput(stdout)
    : outputFormat === "streaming-json"
      ? parseStreamingHeadlessOutput(stdout)
      : { text: redactSecretText(stdout) };
  if (exitCode !== 0) {
    return {
      ok: false,
      message: `Headless command exited with code ${exitCode}: ${redactSecretText(stderr.trim()) || "no stderr"}`,
      output
    };
  }
  if (outputFormat === "plain") {
    return {
      ok: true,
      message: "Headless output parsed.",
      output
    };
  }
  const parsed = hasParsedStatus(output) && output.ok;
  return {
    ok: parsed,
    message: parsed ? "Headless output parsed." : "Headless output could not be parsed.",
    output
  };
}

function hasParsedStatus(
  output: HeadlessExitSummary["output"]
): output is ParsedHeadlessJsonOutput | ParsedStreamingHeadlessOutput {
  return "ok" in output;
}

function pushPair(args: string[], flag: string, value: string): void {
  const trimmed = value.trim();
  if (trimmed) {
    args.push(flag, trimmed);
  }
}

function normalizeCsv(value: string): string[] {
  return value.split(",").map((entry) => entry.trim()).filter(Boolean);
}

function normalizeLines(value: string): string[] {
  return value.split(/\r?\n|,/).map((entry) => entry.trim()).filter(Boolean);
}

function requiresConfirmation(options: HeadlessCommandOptions): boolean {
  return options.yolo ||
    normalizeLines(options.allowRules).some((rule) => WRITE_OR_EXECUTE_RULE.test(rule)) ||
    !normalizeCsv(options.disallowedTools).includes("run_terminal_cmd");
}

function headlessWarnings(options: HeadlessCommandOptions, confirmationRequired: boolean): string[] {
  return [
    "AgentScope does not execute headless commands from the browser; copy or dry-run only.",
    ...(options.yolo ? ["--yolo auto-approves file writes and command execution. Use disposable workspaces only."] : []),
    ...(confirmationRequired ? ["This command requires explicit confirmation before any future run workflow can execute it."] : [])
  ];
}

function outputExample(format: HeadlessOutputFormat): string {
  if (format === "plain") {
    return "Repository summary...";
  }
  if (format === "json") {
    return JSON.stringify({
      text: "Repository summary...",
      stopReason: "EndTurn",
      sessionId: "abc123",
      requestId: "xyz789"
    }, null, 2);
  }
  return [
    JSON.stringify({ type: "text", data: "Repository" }),
    JSON.stringify({ type: "text", data: " summary..." }),
    JSON.stringify({ type: "thought", data: "Inspecting files" }),
    JSON.stringify({ type: "end", stopReason: "EndTurn", sessionId: "abc123", requestId: "xyz789" })
  ].join("\n");
}

function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_./:=,@%+-]+$/.test(value)) {
    return value;
  }
  return `'${value.replaceAll("'", "'\\''")}'`;
}
