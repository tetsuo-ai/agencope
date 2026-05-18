import { Palette, RefreshCcw } from "lucide-react";
import type { ConfigOverviewSnapshot, ThemeMetadata } from "../../server/configOverview";

interface ThemeSettingsProps {
  snapshot: ConfigOverviewSnapshot | null;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onSwitchTheme?: (theme: ThemeMetadata) => void;
}

export function ThemeSettings({
  snapshot,
  loading = false,
  error = "",
  onRefresh,
  onSwitchTheme
}: ThemeSettingsProps) {
  const activeTheme = snapshot?.themes.find((theme) => theme.active) ?? null;
  return (
    <section className="panel">
      <div className="panel-title">
        <Palette size={16} aria-hidden="true" data-icon-role="theme" />
        <h2>Theme settings</h2>
        <span className="badge">{snapshot?.themes.length ?? 0}</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      {loading ? (
        <p className="empty-state">Loading theme settings...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Theme settings have not loaded yet.</p>
      ) : (
        <>
          <div className="timeline-tags" aria-label="Theme summary">
            <span>active {activeTheme?.label ?? snapshot.browser.theme}</span>
            <span>density {snapshot.browser.density}</span>
            <span>reduced motion {snapshot.browser.reducedMotion}</span>
          </div>
          <ul className="stack-list" aria-label="Theme settings">
            {snapshot.themes.map((theme) => (
              <li key={theme.id}>
                <div className="timeline-head">
                  <strong>{theme.label}</strong>
                  <span className={`badge ${theme.active ? "good" : ""}`}>{theme.active ? "active" : theme.builtIn ? "built-in" : "custom"}</span>
                </div>
                <p>{theme.syntaxStyle}</p>
                <p className="muted">
                  {theme.source} / density {theme.density} / compact {formatBoolean(theme.compact)}
                </p>
                <button type="button" onClick={() => onSwitchTheme?.(theme)} disabled={theme.active}>
                  Switch theme
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function formatBoolean(value: boolean | null): string {
  if (value === null) {
    return "unknown";
  }
  return value ? "enabled" : "disabled";
}
