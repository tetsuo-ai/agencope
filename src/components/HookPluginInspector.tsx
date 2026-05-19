import { Download, Plug, Puzzle, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type {
  HookMetadata,
  HookPluginApiSnapshot,
  PluginMetadata
} from "../../server/hooksPlugins";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

export type HookPluginUnsupportedAction =
  | "reload-hooks"
  | "add-hook"
  | "remove-hook"
  | "enable-plugin"
  | "disable-plugin"
  | "trust-plugin"
  | "untrust-plugin"
  | "install-plugin"
  | "update-plugin"
  | "uninstall-plugin"
  | "reload-plugins";

export function HookPluginInspector({
  snapshot,
  loading = false,
  error = "",
  onRefresh,
  onUnsupportedAction
}: {
  snapshot: HookPluginApiSnapshot | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onUnsupportedAction?: (
    action: HookPluginUnsupportedAction,
    target: PluginMetadata | HookMetadata | null
  ) => void;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const plugins = snapshot?.plugins ?? [];
  const hooks = snapshot?.hooks ?? [];
  const normalizedQuery = query.trim().toLowerCase();
  const filteredPlugins = useMemo(
    () => plugins.filter((plugin) => matchesPlugin(plugin, normalizedQuery)),
    [plugins, normalizedQuery]
  );
  const filteredHooks = useMemo(
    () => hooks.filter((hook) => matchesHook(hook, normalizedQuery)),
    [hooks, normalizedQuery]
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <Plug size={16} aria-hidden="true" data-icon-role="hooks" />
        <Puzzle size={16} aria-hidden="true" data-icon-role="plugins" />
        <h2>Hooks & Plugins</h2>
        <span className="badge">{plugins.length} plugins</span>
        <span className="badge">{hooks.length} hooks</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
        )}
      </div>
      {snapshot && (
        <div className="timeline-tags">
          <span>{snapshot.settings.pluginsUiEnabled ? "plugins UI enabled" : "plugins UI disabled"}</span>
          <span>{snapshot.settings.disabledPlugins.length} disabled</span>
          <span>{snapshot.marketplaceSources.length} marketplaces</span>
        </div>
      )}
      <p className="muted">Hook scripts and plugin executables are never run from the browser.</p>
      <label className="field-label" htmlFor={searchId}>Search hooks and plugins</label>
      <input
        id={searchId}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search hook or plugin metadata"
      />
      {loading ? (
        <p className="empty-state">Loading hook and plugin metadata...</p>
      ) : error ? (
        <p className="inline-error">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Hook and plugin metadata has not loaded yet.</p>
      ) : plugins.length === 0 && hooks.length === 0 ? (
        <p className="empty-state">No hook or plugin metadata discovered.</p>
      ) : (
        <>
          {snapshot.warnings.map((warning) => (
            <p className="inline-error" key={warning}>{warning}</p>
          ))}
          <div className="button-row" aria-label="Hook and plugin actions">
            <button
              type="button"
              onClick={() => onUnsupportedAction?.("reload-hooks", null)}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reload hooks
            </button>
            <button
              type="button"
              onClick={() => onUnsupportedAction?.("add-hook", null)}
            >
              Add hook
            </button>
            <button
              type="button"
              onClick={() => onUnsupportedAction?.("install-plugin", null)}
            >
              <Download size={14} aria-hidden="true" />
              Install plugin
            </button>
            <button
              type="button"
              onClick={() => onUnsupportedAction?.("reload-plugins", null)}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reload plugins
            </button>
          </div>
          <p className="muted">Plugin and hook mutations are fail-closed until a safe trust workflow is implemented.</p>
          {filteredPlugins.length > 0 && (
            <ul className="stack-list" aria-label="Discovered plugins">
              {filteredPlugins.map((plugin) => (
                <li key={plugin.id}>
                  <div className="timeline-head">
                    <strong>{plugin.name}</strong>
                    <span className={`badge ${plugin.trust === "trusted" ? "good" : plugin.trust === "untrusted" ? "danger" : "warn"}`}>
                      {plugin.trust}
                    </span>
                  </div>
                  <div className="timeline-tags">
                    <span>{plugin.scope}</span>
                    <span>{plugin.enabled ? "enabled" : "disabled"}</span>
                    {plugin.version && <span>v{plugin.version}</span>}
                    {plugin.trustRequired && <span>trust required</span>}
                  </div>
                  {plugin.description && <p>{plugin.description}</p>}
                  <p className="muted">{plugin.path}</p>
                  <p>Hooks: {formatList(plugin.hooks)}</p>
                  <p>Skills: {formatList(plugin.skills)}</p>
                  <p>Agents: {formatList(plugin.agents)}</p>
                  <p>MCP/LSP: {formatList([...plugin.mcpServers, ...plugin.lspServers])}</p>
                  <p>Conflicts: {formatList(plugin.conflicts)}</p>
                  <p className="muted">Marketplace source: {plugin.source}</p>
                  <div className="button-row" aria-label={`${plugin.name} plugin actions`}>
                    <button type="button" onClick={() => onUnsupportedAction?.("enable-plugin", plugin)}>
                      Enable
                    </button>
                    <button type="button" onClick={() => onUnsupportedAction?.("disable-plugin", plugin)}>
                      Disable
                    </button>
                    <button type="button" onClick={() => onUnsupportedAction?.("trust-plugin", plugin)}>
                      Trust
                    </button>
                    <button type="button" onClick={() => onUnsupportedAction?.("untrust-plugin", plugin)}>
                      Untrust
                    </button>
                    <button type="button" onClick={() => onUnsupportedAction?.("update-plugin", plugin)}>
                      Update
                    </button>
                    <ConfirmedActionButton
                      label="Uninstall"
                      warning="Uninstall is irreversible from AgentScope; restore by reinstalling the plugin from its source."
                      onConfirm={() => onUnsupportedAction?.("uninstall-plugin", plugin)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {filteredHooks.length > 0 && (
            <ul className="stack-list" aria-label="Discovered hooks">
              {filteredHooks.map((hook) => (
                <li key={hook.id}>
                  <div className="timeline-head">
                    <strong>{hook.event}</strong>
                    <span className={`badge ${hook.trusted ? "good" : "warn"}`}>
                      {hook.trusted ? "trusted" : "requires trust"}
                    </span>
                  </div>
                  <div className="timeline-tags">
                    <span>{hook.source}</span>
                    <span>{hook.transport}</span>
                    <span>status {hook.status}</span>
                    <span>{hook.enabled ? "enabled" : "disabled"}</span>
                    <span>{hook.failurePolicy}</span>
                    {hook.redacted && <span>redacted</span>}
                  </div>
                  {hook.matcher && <p>Matcher: {hook.matcher}</p>}
                  <p>{hook.command ?? hook.url ?? "Hook target unavailable"}</p>
                  <p className="muted">{hook.sourcePath}</p>
                  <p className="muted">
                    Timeout {hook.timeoutSec ?? "default"}s
                    {hook.pluginName ? ` / plugin ${hook.pluginName}` : ""}
                  </p>
                  <p className="muted">Last result: {hook.lastResult ?? "not reported"}</p>
                  <p className="muted">Stdin envelope: {hook.stdinEnvelope}</p>
                  <p className="muted">Stdout decision: {hook.stdoutDecision}</p>
                  <p className="muted">Exit codes: {hook.exitCodeBehavior}</p>
                  <p className="muted">Fail-open errors: {hook.failOpenBehavior}</p>
                  <p className="muted">Reload state: {hook.reloadState}</p>
                  <p className="muted">Trust state: {hook.trustState}</p>
                  <ConfirmedActionButton
                    label="Remove hook"
                    warning="Removing a hook is irreversible from AgentScope; restore it from hook configuration or source control."
                    icon={<Trash2 size={14} aria-hidden="true" />}
                    onConfirm={() => onUnsupportedAction?.("remove-hook", hook)}
                  />
                </li>
              ))}
            </ul>
          )}
          {filteredPlugins.length === 0 && filteredHooks.length === 0 && (
            <p className="empty-state">No hook or plugin metadata matches this search.</p>
          )}
          {snapshot.marketplaceSources.length > 0 && (
            <ul className="compact-list" aria-label="Marketplace sources">
              {snapshot.marketplaceSources.map((source) => (
                <li key={`${source.sourcePath}:${source.name}`}>
                  marketplace {source.name} <span className="muted">{source.type} {source.location || "unconfigured"}</span>
                </li>
              ))}
            </ul>
          )}
          {snapshot.marketplaceStates.length > 0 && (
            <ul className="compact-list" aria-label="Marketplace states">
              {snapshot.marketplaceStates.map((state) => (
                <li key={state.id}>
                  {state.state} <span className={`badge ${state.severity === "blocked" ? "danger" : state.severity === "warning" ? "warn" : ""}`}>{state.severity}</span>
                  <span className="muted"> {state.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function matchesPlugin(plugin: PluginMetadata, query: string): boolean {
  return !query || [
    plugin.name,
    plugin.description ?? "",
    plugin.scope,
    plugin.path,
    ...plugin.hooks,
    ...plugin.skills,
    ...plugin.agents,
    ...plugin.mcpServers,
    ...plugin.lspServers,
    ...plugin.conflicts,
    plugin.source
  ].some((value) => value.toLowerCase().includes(query));
}

function matchesHook(hook: HookMetadata, query: string): boolean {
  return !query || [
    hook.event,
    hook.matcher ?? "",
    hook.command ?? "",
    hook.url ?? "",
    hook.source,
    hook.sourcePath,
    hook.status,
    hook.lastResult ?? "",
    hook.stdinEnvelope,
    hook.stdoutDecision,
    hook.exitCodeBehavior,
    hook.failOpenBehavior,
    hook.reloadState,
    hook.trustState,
    hook.pluginName ?? ""
  ].some((value) => value.toLowerCase().includes(query));
}

function formatList(items: string[]): string {
  return items.length > 0 ? items.join(", ") : "none";
}
