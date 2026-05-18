import type { ToolCallEvent } from "../lib/events";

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
                <span className={`risk ${tool.risk}`}>{tool.risk}</span>
              </div>
              <span className="muted">{tool.status}</span>
              {tool.arguments !== undefined && (
                <code>{JSON.stringify(tool.arguments).slice(0, 180)}</code>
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
