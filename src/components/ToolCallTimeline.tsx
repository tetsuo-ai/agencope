import { Clipboard, Wrench } from "lucide-react";
import { useState } from "react";
import type { ToolCallEvent } from "../lib/events";
import {
  extractToolFileChanges,
  formatToolDisplayValue,
  inspectToolOutput,
  toolDisplayMode,
  toolLifecycleTags,
  type ToolOutputInspection
} from "../lib/toolPresentation";
import { DiffViewer } from "./DiffViewer";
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
          {tools.map((tool) => {
            const mode = toolDisplayMode(tool);
            const fileChanges = extractToolFileChanges(tool);
            return (
              <li key={tool.id} className={`tool-card tool-card-${mode}`}>
                <div className="timeline-head">
                  <strong>{tool.name}</strong>
                  <RiskLabel risk={tool.risk} />
                </div>
                <div className="timeline-tags">
                  <span>{mode}</span>
                  <span>{tool.category}</span>
                  {toolLifecycleTags(tool).map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                {tool.arguments !== undefined && (
                  <>
                    <code>{formatToolValue(tool.arguments)}</code>
                    <CopyToolButton
                      label="Copy tool args"
                      onCopy={() => onCopyToolValue?.("tool arguments", formatCopyValue(tool.arguments))}
                    />
                  </>
                )}
                {fileChanges.length > 0 && <DiffViewer files={fileChanges} />}
                {tool.output !== undefined && (
                  <OutputInspector
                    toolName={tool.name}
                    output={tool.output}
                    onCopy={() => onCopyToolValue?.("tool result", formatCopyValue(tool.output))}
                  />
                )}
                {debugRaw && tool.raw !== undefined && (
                  <details>
                    <summary>Raw</summary>
                    <pre>{JSON.stringify(tool.raw, null, 2)}</pre>
                    <CopyToolButton
                      label="Copy redacted raw payload"
                      onCopy={() => onCopyToolValue?.("redacted raw payload", formatCopyValue(tool.raw))}
                    />
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function OutputInspector({
  toolName,
  output,
  onCopy
}: {
  toolName: string;
  output: unknown;
  onCopy: () => void;
}) {
  const inspection = inspectToolOutput(output);
  const [activeTab, setActiveTab] = useState<"preview" | "expanded" | "inspector">("preview");
  const tabValue = outputTabValue(inspection, activeTab);

  return (
    <div className="tool-output-inspector">
      <div className="tool-output-tabs" role="tablist" aria-label={`Output inspector for ${toolName}`}>
        {(["preview", "expanded", "inspector"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="timeline-tags">
        {inspection.truncated && <span className="badge warn">truncated output</span>}
        {inspection.empty && <span className="badge">empty output</span>}
      </div>
      <pre className="tool-output">{tabValue}</pre>
      <details>
        <summary>Expand command output</summary>
        <pre className="tool-output">{inspection.expanded}</pre>
      </details>
      <CopyToolButton label="Copy tool result" onCopy={onCopy} />
    </div>
  );
}

function outputTabValue(
  inspection: ToolOutputInspection,
  tab: "preview" | "expanded" | "inspector"
): string {
  if (tab === "expanded") {
    return inspection.expanded;
  }
  if (tab === "inspector") {
    return inspection.inspector;
  }
  return inspection.preview;
}

function CopyToolButton({ label, onCopy }: { label: string; onCopy: () => void }) {
  return (
    <button type="button" onClick={onCopy}>
      <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
      {label}
    </button>
  );
}

function formatToolValue(value: unknown): string {
  return formatToolDisplayValue(value);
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

function secretKey(key: string): boolean {
  return /api[_-]?key|authorization|credential|password|secret|token/i.test(key);
}

function secretText(value: string): boolean {
  return /Bearer\s+\S+|sk-[A-Za-z0-9_-]+|xai-[A-Za-z0-9_-]+|xox[baprs]-[A-Za-z0-9_-]+/i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
