import { AlertTriangle, Clipboard, PlayCircle, Terminal } from "lucide-react";
import { useMemo, useState } from "react";
import {
  buildHeadlessCommand,
  defaultHeadlessOptions,
  summarizeHeadlessExit,
  type HeadlessCommandOptions,
  type HeadlessCommandPreview,
  type HeadlessEffort,
  type HeadlessExecutionMode,
  type HeadlessRunApiResponse,
  type HeadlessOutputFormat,
  type HeadlessSessionMode
} from "../lib/headlessLab";

export type HeadlessLabUnsupportedAction = "run-command";

interface HeadlessLabProps {
  initialOptions?: HeadlessCommandOptions;
  onCopyCommand?: (command: string) => void;
  onRunCommand?: (options: HeadlessCommandOptions) => void;
  onUnsupportedAction?: (action: HeadlessLabUnsupportedAction, preview: HeadlessCommandPreview) => void;
  runLoading?: boolean;
  runResult?: HeadlessRunApiResponse | null;
  runError?: string;
}

export function HeadlessLab({
  initialOptions = defaultHeadlessOptions(),
  onCopyCommand,
  onRunCommand,
  onUnsupportedAction,
  runLoading = false,
  runResult = null,
  runError = ""
}: HeadlessLabProps) {
  const [options, setOptions] = useState(initialOptions);
  const [dryRunMessage, setDryRunMessage] = useState("");
  const preview = useMemo(() => buildHeadlessCommand(options), [options]);
  const outputSummary = useMemo(
    () => summarizeHeadlessExit(0, preview.outputExample, "", options.outputFormat),
    [options.outputFormat, preview.outputExample]
  );

  const update = <Key extends keyof HeadlessCommandOptions>(
    key: Key,
    value: HeadlessCommandOptions[Key]
  ) => {
    setOptions((current) => ({ ...current, [key]: value }));
  };

  return (
    <section className="panel">
      <div className="panel-title">
        <Terminal size={16} aria-hidden="true" data-icon-role="terminal" />
        <h2>Headless Lab</h2>
        <span className={`badge ${preview.riskLevel === "read" ? "good" : "warn"}`}>
          {preview.riskLevel}
        </span>
        <span className="badge">{options.executionMode}</span>
      </div>
      <p className="muted">Build documented `grok -p` commands without arbitrary shell execution.</p>
      <label className="field-label" htmlFor="headless-prompt">Prompt</label>
      <textarea
        id="headless-prompt"
        value={options.prompt}
        onChange={(event) => update("prompt", event.target.value)}
      />
      <div className="form-grid">
        <label>
          Model
          <input value={options.model} onChange={(event) => update("model", event.target.value)} />
        </label>
        <label>
          Workspace
          <input value={options.workspace} onChange={(event) => update("workspace", event.target.value)} />
        </label>
        <label>
          Output
          <select
            value={options.outputFormat}
            onChange={(event) => update("outputFormat", event.target.value as HeadlessOutputFormat)}
          >
            <option value="plain">plain</option>
            <option value="json">json</option>
            <option value="streaming-json">streaming-json</option>
          </select>
        </label>
        <label>
          Session
          <select
            value={options.sessionMode}
            onChange={(event) => update("sessionMode", event.target.value as HeadlessSessionMode)}
          >
            <option value="new">new</option>
            <option value="session-id">session-id</option>
            <option value="resume">resume</option>
            <option value="continue">continue</option>
          </select>
        </label>
        <label>
          Session ID
          <input value={options.sessionId} onChange={(event) => update("sessionId", event.target.value)} />
        </label>
        <label>
          Max turns
          <input
            type="number"
            min={0}
            value={options.maxTurns}
            onChange={(event) => update("maxTurns", Number(event.target.value))}
          />
        </label>
        <label>
          Effort
          <select
            value={options.effort}
            onChange={(event) => update("effort", event.target.value as HeadlessEffort)}
          >
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
        </label>
        <label>
          Permission mode
          <input value={options.permissionMode} onChange={(event) => update("permissionMode", event.target.value)} />
        </label>
        <label>
          Run mode
          <select
            value={options.executionMode}
            onChange={(event) => update("executionMode", event.target.value as HeadlessExecutionMode)}
          >
            <option value="copy-only">copy-only</option>
            <option value="dry-run">dry-run</option>
            <option value="run-safe">run-safe</option>
          </select>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={options.yolo}
            onChange={(event) => update("yolo", event.target.checked)}
          />
          yolo
        </label>
      </div>
      <div className="form-grid">
        <label>
          Tool allowlist
          <textarea value={options.tools} onChange={(event) => update("tools", event.target.value)} />
        </label>
        <label>
          Tool denylist
          <textarea value={options.disallowedTools} onChange={(event) => update("disallowedTools", event.target.value)} />
        </label>
        <label>
          Allow rules
          <textarea value={options.allowRules} onChange={(event) => update("allowRules", event.target.value)} />
        </label>
        <label>
          Deny rules
          <textarea value={options.denyRules} onChange={(event) => update("denyRules", event.target.value)} />
        </label>
      </div>
      <div className="code-block" role="region" aria-label="Headless command preview">
        {preview.shellCommand}
      </div>
      <div className="button-row">
        <button type="button" onClick={() => onCopyCommand?.(preview.shellCommand)}>
          <Clipboard size={15} />
          Copy command
        </button>
        <button type="button" onClick={() => setDryRunMessage(`Dry run: ${preview.args.length} structured args`)}>
          <Terminal size={15} />
          Dry run
        </button>
        <button
          type="button"
          disabled={runLoading}
          onClick={() => {
            if (options.executionMode === "run-safe" && preview.riskLevel === "read" && !preview.confirmationRequired) {
              onRunCommand?.(options);
            } else {
              onUnsupportedAction?.("run-command", preview);
            }
          }}
        >
          <PlayCircle size={15} />
          {runLoading ? "Running..." : "Run command"}
        </button>
      </div>
      {dryRunMessage && <p className="muted">{dryRunMessage}</p>}
      {runError && <p className="inline-error">{runError}</p>}
      {runResult && (
        <div className="transcript-export" aria-label="Headless run result">
          <p className={runResult.summary.ok ? "muted" : "inline-error"}>
            {runResult.summary.message} exit {runResult.exitCode}
            {runResult.timedOut ? " / timed out" : ""}
          </p>
          <pre>{formatRunOutput(runResult.summary.output)}</pre>
        </div>
      )}
      <ul className="compact-list" aria-label="Headless warnings">
        {preview.warnings.map((warning) => (
          <li key={warning}>
            <AlertTriangle size={14} />
            {warning}
          </li>
        ))}
      </ul>
      <dl className="meta-list">
        <dt>Session ID extraction</dt>
        <dd>{preview.sessionExample}</dd>
        <dt>CI/pre-commit example</dt>
        <dd>{preview.ciExample}</dd>
        <dt>Confirmation</dt>
        <dd>{preview.confirmationRequired ? "required" : "not required for read-risk mode"}</dd>
      </dl>
      <div className="code-block" role="region" aria-label="Headless output preview">
        {preview.outputExample}
      </div>
      <p className="muted">{formatOutputSummary(outputSummary.output)}</p>
    </section>
  );
}

function formatRunOutput(output: ReturnType<typeof summarizeHeadlessExit>["output"]): string {
  if ("events" in output) {
    return output.text || output.events.map((event) => `${event.type}: ${event.data}`).join("\n");
  }
  return output.text;
}

function formatOutputSummary(output: ReturnType<typeof summarizeHeadlessExit>["output"]): string {
  if ("events" in output) {
    return `stream ${output.events.length} events / text ${output.text.length} chars / session ${output.sessionId}`;
  }
  if ("sessionId" in output) {
    return `json session ${output.sessionId} / stop ${output.stopReason}`;
  }
  return `plain ${output.text.length} chars`;
}
