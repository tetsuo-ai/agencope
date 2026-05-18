import { useEffect, useRef } from "react";
import type { AgentMessageChunkEvent } from "../lib/events";

export function MessageStream({ messages }: { messages: AgentMessageChunkEvent[] }) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof endRef.current?.scrollIntoView === "function") {
      endRef.current.scrollIntoView({ block: "end" });
    }
  }, [messages.length]);

  const text = messages.map((message) => message.text).join("");

  return (
    <section className="panel stream-panel">
      <div className="panel-title">
        <h2>Messages</h2>
        <span className="badge">{messages.length} chunks</span>
      </div>
      {text ? (
        <pre className="stream-text">{text}</pre>
      ) : (
        <p className="empty-state">Prompt Grok Build to start the answer stream.</p>
      )}
      <div ref={endRef} />
    </section>
  );
}
