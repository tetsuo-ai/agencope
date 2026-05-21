import { EventInspector } from "./EventInspector";
import type { TimelineEntry } from "./TimelineItem";

interface InspectorRailProps {
  entry: TimelineEntry | null;
  entries?: TimelineEntry[];
  debugRaw: boolean;
  onCopy: (value: string) => void;
}

export function InspectorRail({ entry, entries = [], debugRaw, onCopy }: InspectorRailProps) {
  return (
    <section className="inspector-panel cp-inspector">
      <EventInspector entry={entry} entries={entries} debugRaw={debugRaw} onCopy={onCopy} />
    </section>
  );
}
