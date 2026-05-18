import type { PluginItem } from "../lib/featureFixtures";

export function HookPluginInspector({ plugins }: { plugins: PluginItem[] }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Hooks & Plugins</h2>
        <span className="badge">{plugins.length}</span>
      </div>
      {plugins.length === 0 ? (
        <p className="empty-state">No plugin metadata loaded.</p>
      ) : (
        <ul className="stack-list">
          {plugins.map((plugin) => (
            <li key={plugin.id}>
              <div className="timeline-head">
                <strong>{plugin.name}</strong>
                <span className={`badge ${plugin.trust === "trusted" ? "good" : "warn"}`}>
                  {plugin.trust}
                </span>
              </div>
              <p>Hooks: {plugin.hooks.join(", ") || "none"}</p>
              <p>Skills/agents: {plugin.skills.join(", ") || "none"}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
