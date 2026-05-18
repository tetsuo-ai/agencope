import type { AgentScopeEvent } from "../lib/events";

export function EventLog({
  events,
  debugRaw
}: {
  events: AgentScopeEvent[];
  debugRaw: boolean;
}) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Event Log</h2>
        <span className="badge">{debugRaw ? "raw allowed" : "normalized"}</span>
      </div>
      {events.length === 0 ? (
        <p className="empty-state">Normalized events appear here.</p>
      ) : (
        <ol className="event-log">
          {events.slice(-50).map((event) => (
            <li key={event.id}>
              <span>{eventLabel(event)}</span>
              <time>{new Date(event.timestamp).toLocaleTimeString()}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function eventLabel(event: AgentScopeEvent): string {
  if (event.type === "process_lifecycle") {
    return `${event.type}:${event.phase}`;
  }
  if (event.type === "error" && event.code) {
    return `${event.type}:${event.code}`;
  }
  return event.type;
}
