import type { AgentThoughtChunkEvent } from "../lib/events";

export function ThoughtPanel({ thoughts }: { thoughts: AgentThoughtChunkEvent[] }) {
  const text = thoughts.map((thought) => thought.text).join("");

  return (
    <section className="panel">
      <details>
        <summary>
          <span>Thought Stream</span>
          <span className="badge">{thoughts.length} chunks</span>
        </summary>
        {text ? (
          <pre className="stream-text subdued">{text}</pre>
        ) : (
          <p className="empty-state">Reasoning/trace chunks appear here when emitted.</p>
        )}
      </details>
    </section>
  );
}
