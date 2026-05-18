import { KeyRound, Palette, RefreshCcw, SlidersHorizontal } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type {
  ConfigOverviewSnapshot,
  ModelMetadata,
  ThemeMetadata
} from "../../server/configOverview";

export type ConfigOverviewUnsupportedAction = "switch-model" | "switch-theme";

interface ConfigPanelProps {
  snapshot: ConfigOverviewSnapshot | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onUnsupportedAction?: (action: ConfigOverviewUnsupportedAction, target: ModelMetadata | ThemeMetadata) => void;
}

export function ConfigPanel({
  snapshot,
  loading = false,
  error = "",
  onRefresh,
  onUnsupportedAction
}: ConfigPanelProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const settings = useMemo(
    () => (snapshot?.effectiveSettings ?? []).filter((setting) =>
      !normalizedQuery ||
      `${setting.label} ${setting.category} ${setting.value ?? ""} ${setting.source}`.toLowerCase().includes(normalizedQuery)
    ),
    [snapshot, normalizedQuery]
  );
  const models = useMemo(
    () => (snapshot?.models ?? []).filter((model) =>
      !normalizedQuery ||
      `${model.label} ${model.model} ${model.provider} ${model.source}`.toLowerCase().includes(normalizedQuery)
    ),
    [snapshot, normalizedQuery]
  );
  const rules = useMemo(
    () => (snapshot?.projectRules ?? []).filter((rule) =>
      !normalizedQuery ||
      `${rule.filename} ${rule.scope} ${rule.path}`.toLowerCase().includes(normalizedQuery)
    ),
    [snapshot, normalizedQuery]
  );
  const features = useMemo(
    () => (snapshot?.projectFeatures ?? []).filter((feature) =>
      !normalizedQuery ||
      `${feature.label} ${feature.path} ${feature.details.join(" ")}`.toLowerCase().includes(normalizedQuery)
    ),
    [snapshot, normalizedQuery]
  );
  const themes = useMemo(
    () => (snapshot?.themes ?? []).filter((theme) =>
      !normalizedQuery ||
      `${theme.label} ${theme.source} ${theme.density} ${theme.syntaxStyle}`.toLowerCase().includes(normalizedQuery)
    ),
    [snapshot, normalizedQuery]
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <SlidersHorizontal size={16} aria-hidden="true" data-icon-role="settings" />
        <h2>Config</h2>
        <span className="badge">{snapshot?.effectiveSettings.length ?? 0} settings</span>
        <span className="badge">{snapshot?.projectRules.length ?? 0} rules</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      {snapshot && (
        <div className="timeline-tags">
          <span>{snapshot.actions.switchModel}</span>
          <span>{snapshot.browser.defaultPanelLayout}</span>
          <span>raw {snapshot.browser.rawDebugVisible ? "visible" : "hidden"}</span>
          <span>local reset {snapshot.browser.localStateReset}</span>
        </div>
      )}
      <p className="muted">Config, auth, model, rules, and theme data is read-only; private token files are never read.</p>
      <label className="field-label" htmlFor={searchId}>Search config metadata</label>
      <input
        id={searchId}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search setting, model, rule, feature, or theme"
      />
      {loading ? (
        <p className="empty-state">Loading configuration metadata...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Configuration metadata has not loaded yet.</p>
      ) : (
        <>
          {snapshot.warnings.map((warning) => (
            <p className="inline-error" role="alert" key={warning}>{warning}</p>
          ))}
          {snapshot.auth.failureStates.map((failure) => (
            <p className="inline-error" role="alert" key={failure}>{failure}</p>
          ))}
          <ul className="compact-list" aria-label="Config sources">
            {snapshot.sources.map((source) => (
              <li key={source.id}>
                <strong>{source.label}</strong>{" "}
                <span className="muted">{source.kind} / {source.status} / precedence {source.precedence}</span>
                {source.path && <span> - {source.path}</span>}
              </li>
            ))}
          </ul>
          {settings.length > 0 && (
            <ul className="stack-list" aria-label="Effective settings">
              {settings.map((setting) => (
                <li key={setting.id}>
                  <div className="timeline-head">
                    <strong>{setting.label}</strong>
                    <span className="badge">{setting.category}</span>
                  </div>
                  <p>{formatScalar(setting.value)}</p>
                  <p className="muted">{setting.source} / precedence {setting.precedence}</p>
                  {setting.details.length > 0 && <p className="muted">{setting.details.join(", ")}</p>}
                </li>
              ))}
            </ul>
          )}
          <div className="meta-list">
            <dt><KeyRound size={14} /> Auth freshness</dt>
            <dd>
              {snapshot.auth.freshness.exists ? "auth metadata present" : "auth metadata missing"}
              {" / "}
              {snapshot.auth.freshness.reauthNeeded ? "reauth may be needed" : "fresh"}
              {" / contents read: "}
              no
            </dd>
            <dt>Auth precedence</dt>
            <dd>{snapshot.auth.freshness.sourcePrecedence.join(" > ")}</dd>
            <dt>Provider</dt>
            <dd>{formatProvider(snapshot.auth.providerMetadata)}</dd>
          </div>
          <ul className="compact-list" aria-label="Auth methods">
            {snapshot.auth.methods.map((method) => (
              <li key={method.id}>
                <strong>{method.label}</strong>{" "}
                <span className={`badge ${method.status === "active" || method.status === "configured" ? "good" : method.status === "missing" || method.status === "stale" ? "warn" : ""}`}>
                  {method.status}
                </span>{" "}
                <span className="muted">{method.source}</span>
              </li>
            ))}
          </ul>
          {models.length > 0 && (
            <ul className="stack-list" aria-label="Model catalog">
              {models.map((model) => (
                <li key={model.id}>
                  <div className="timeline-head">
                    <strong>{model.label}</strong>
                    <span className={`badge ${model.active ? "good" : ""}`}>{model.active ? "active" : model.provider}</span>
                  </div>
                  <p>{model.model} / context {model.contextWindow ?? "unknown"}</p>
                  <p className="muted">{model.builtIn ? "built-in" : "custom"} / {model.source}</p>
                  <button type="button" onClick={() => onUnsupportedAction?.("switch-model", model)}>
                    <SlidersHorizontal size={15} />
                    Switch model
                  </button>
                </li>
              ))}
            </ul>
          )}
          {rules.length > 0 && (
            <ul className="compact-list" aria-label="Project rules">
              {rules.map((rule) => (
                <li key={rule.id}>
                  <strong>{rule.filename}</strong>{" "}
                  <span className="muted">{rule.scope} / {rule.tokenEstimate ?? "unknown"} tokens / precedence {rule.precedence}</span>
                  {rule.ignored && <span className="badge warn">ignored</span>}
                  {rule.truncated && <span className="badge warn">truncated</span>}
                </li>
              ))}
            </ul>
          )}
          {features.length > 0 && (
            <ul className="compact-list" aria-label="Project .grok features">
              {features.map((feature) => (
                <li key={feature.id}>
                  <strong>{feature.label}</strong>{" "}
                  <span className={`badge ${feature.exists ? "good" : "warn"}`}>{feature.exists ? "present" : "missing"}</span>{" "}
                  <span className="muted">{feature.details.join(", ")}</span>
                </li>
              ))}
            </ul>
          )}
          {themes.length > 0 && (
            <ul className="compact-list" aria-label="Theme settings">
              {themes.map((theme) => (
                <li key={theme.id}>
                  <Palette size={14} />
                  <strong>{theme.label}</strong>{" "}
                  <span className={`badge ${theme.active ? "good" : ""}`}>{theme.active ? "active" : theme.builtIn ? "built-in" : "custom"}</span>{" "}
                  <span className="muted">{theme.density} / {theme.syntaxStyle}</span>
                  <button type="button" onClick={() => onUnsupportedAction?.("switch-theme", theme)}>
                    Switch theme
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className="compact-list" aria-label="Notifications and terminal support">
            {snapshot.notifications.map((notification) => (
              <li key={notification.id}>
                notifications {notification.enabled === null ? "unknown" : notification.enabled ? "enabled" : "disabled"}{" "}
                <span className="muted">{notification.events.join(", ") || "no events configured"}</span>
              </li>
            ))}
            {snapshot.terminal.map((terminal) => (
              <li key={terminal.id}>
                {terminal.label} <span className="muted">{terminal.status} / {terminal.details.join(", ")}</span>
              </li>
            ))}
          </ul>
          {settings.length === 0 && models.length === 0 && rules.length === 0 && features.length === 0 && themes.length === 0 && (
            <p className="empty-state">No configuration metadata matches this search.</p>
          )}
        </>
      )}
    </section>
  );
}

function formatScalar(value: string | number | boolean | null): string {
  if (value === null) {
    return "not configured";
  }
  return String(value);
}

function formatProvider(providerMetadata: Record<string, string | number | boolean | null>): string {
  const entries = Object.entries(providerMetadata)
    .filter(([, value]) => value !== null)
    .map(([key, value]) => `${key}: ${value}`);
  return entries.length > 0 ? entries.join(", ") : "not configured";
}
