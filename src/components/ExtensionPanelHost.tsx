import { Puzzle } from "lucide-react";
import { getRegisteredPanels } from "../lib/extensions";
import { ErrorBoundary } from "./ErrorBoundary";

export function ExtensionPanelHost() {
  const panels = getRegisteredPanels();

  if (panels.length === 0) {
    return null;
  }

  return (
    <div
      className="extension-panel-host"
      data-panel-target="extensions"
      tabIndex={-1}
      aria-label="Extension panels"
    >
      {panels.map((panel) => {
        const ExtensionPanel = panel.component;
        return (
          <ErrorBoundary key={panel.id} label={`${panel.title} extension`}>
            <section className="panel" data-extension-panel-id={panel.id}>
              <div className="panel-title">
                <Puzzle size={16} aria-hidden="true" />
                <h2>{panel.title}</h2>
                <span className="badge">extension</span>
              </div>
              <ExtensionPanel />
            </section>
          </ErrorBoundary>
        );
      })}
    </div>
  );
}
