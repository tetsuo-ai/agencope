import { Clipboard, Wrench } from "lucide-react";
import type { ToolCallEvent } from "../lib/events";
import { RiskLabel } from "./RiskLabel";

export function ToolCallTimeline({
  tools,
  debugRaw,
  onCopyToolValue
}: {
  tools: ToolCallEvent[];
  debugRaw: boolean;
  onCopyToolValue?: (label: string, value: string) => void;
}) {
  return (
    <section className="panel">
      <div className="panel-title">
        <Wrench size={16} aria-hidden="true" data-icon-role="tools" />
        <h2>Tools</h2>
        <span className="badge">{tools.length}</span>
      </div>
      {tools.length === 0 ? (
        <p className="empty-state">Tool calls appear here as Grok Build works.</p>
      ) : (
        <ol className="timeline">
          {tools.map((tool) => (
            <li key={tool.id}>
              <div className="timeline-head">
                <strong>{tool.name}</strong>
                <RiskLabel risk={tool.risk} />
              </div>
              <div className="timeline-tags">
                <span>{tool.category}</span>
                <span>{tool.status}</span>
                {tool.taskId && <span>task {tool.taskId}</span>}
              </div>
              {tool.arguments !== undefined && (
                <>
                  <code>{formatToolValue(tool.arguments)}</code>
                  <button
                    type="button"
                    onClick={() => onCopyToolValue?.("tool arguments", formatCopyValue(tool.arguments))}
                  >
                    <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
                    Copy tool args
                  </button>
                </>
              )}
              {tool.output !== undefined && (
                <>
                  <pre className="tool-output">{formatToolValue(tool.output)}</pre>
                  <button
                    type="button"
                    onClick={() => onCopyToolValue?.("tool result", formatCopyValue(tool.output))}
                  >
                    <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
                    Copy tool result
                  </button>
                </>
              )}
              {debugRaw && tool.raw !== undefined && (
                <details>
                  <summary>Raw</summary>
                  <pre>{JSON.stringify(tool.raw, null, 2)}</pre>
                  <button
                    type="button"
                    onClick={() => onCopyToolValue?.("redacted raw payload", formatCopyValue(tool.raw))}
                  >
                    <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
                    Copy redacted raw payload
                  </button>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function formatToolValue(value: unknown): string {
  if (isTruncatedDisplayValue(value)) {
    return value.preview;
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value, null, 2) ?? "";
}

function formatCopyValue(value: unknown): string {
  return formatToolValue(redactCopyValue(value, "tool"));
}

function redactCopyValue(value: unknown, key: string): unknown {
  if (secretKey(key)) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return secretText(value) ? "[redacted]" : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactCopyValue(entry, key));
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        redactCopyValue(entryValue, entryKey)
      ])
    );
  }
  return value;
}

function isTruncatedDisplayValue(value: unknown): value is { truncated: true; preview: string } {
  return Boolean(value) &&
    typeof value === "object" &&
    (value as { truncated?: unknown }).truncated === true &&
    typeof (value as { preview?: unknown }).preview === "string";
}

function secretKey(key: string): boolean {
  return /api[_-]?key|authorization|credential|password|secret|token/i.test(key);
}

function secretText(value: string): boolean {
  return /Bearer\s+\S+|sk-[A-Za-z0-9_-]+|xai-[A-Za-z0-9_-]+|xox[baprs]-[A-Za-z0-9_-]+/i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
