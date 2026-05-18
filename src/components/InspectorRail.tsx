import { Clipboard, PanelRight } from "lucide-react";
import type { TimelineEntry } from "./TimelineItem";

interface InspectorRailProps {
  entry: TimelineEntry | null;
  debugRaw: boolean;
  onCopy: (value: string) => void;
}

export function InspectorRail({ entry, debugRaw, onCopy }: InspectorRailProps) {
  const details = entry ? JSON.stringify(entry.payload, null, 2) : "";

  return (
    <section className="inspector-panel">
      <div className="panel-title">
        <div className="title-with-icon">
          <PanelRight size={16} />
          <h2>Inspector</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Copy selected event JSON"
          title="Copy selected event JSON"
          disabled={!entry}
          onClick={() => onCopy(details)}
        >
          <Clipboard size={15} />
        </button>
      </div>
      {entry ? (
        <div className="inspector-content">
          <p className="eyebrow">{entry.type}</p>
          <h3>{entry.title}</h3>
          <p>{entry.summary}</p>
          <dl className="inspector-meta">
            <div>
              <dt>Event ID</dt>
              <dd>{entry.id}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{new Date(entry.timestamp).toLocaleString()}</dd>
            </div>
          </dl>
          {debugRaw ? (
            <pre className="json-preview">{details}</pre>
          ) : (
            <p className="empty-state">Raw payload display is disabled. Enable AGENTSCOPE_DEBUG_RAW=1 to inspect raw ACP fields.</p>
          )}
        </div>
      ) : (
        <div className="timeline-empty">
          <h3>No selection</h3>
          <p>Select a timeline item to inspect summary, audit metadata, related IDs, and redacted JSON.</p>
        </div>
      )}
    </section>
  );
}
