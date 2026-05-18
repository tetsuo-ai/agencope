import { Wrench } from "lucide-react";
import type { ToolCallEvent } from "../lib/events";
import { RiskLabel } from "./RiskLabel";

export function ToolCallTimeline({
  tools,
  debugRaw
}: {
  tools: ToolCallEvent[];
  debugRaw: boolean;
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
                <code>{formatToolValue(tool.arguments)}</code>
              )}
              {tool.output !== undefined && (
                <pre className="tool-output">{formatToolValue(tool.output)}</pre>
              )}
              {debugRaw && tool.raw !== undefined && (
                <details>
                  <summary>Raw</summary>
                  <pre>{JSON.stringify(tool.raw, null, 2)}</pre>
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

function isTruncatedDisplayValue(value: unknown): value is { truncated: true; preview: string } {
  return Boolean(value) &&
    typeof value === "object" &&
    (value as { truncated?: unknown }).truncated === true &&
    typeof (value as { preview?: unknown }).preview === "string";
}
