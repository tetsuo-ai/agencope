import type { PermissionRuleSummary } from "../components/PermissionPanel";
import type { ConfigOverviewSnapshot } from "../../server/configOverview";
import { initialDashboardState, reduceEvent, type DashboardState } from "./dashboardState";
import { dispatchRegisteredEventHandlers } from "./extensions";
import type {
  AgenCopeEvent,
  AgenCopeState,
  MemoryRuntimeEvent
} from "./events";

export type DashboardAction =
  | { type: "state"; state: AgenCopeState }
  | { type: "event"; event: AgenCopeEvent }
  | { type: "clearRun" };

export function appReducer(state: DashboardState, action: DashboardAction): DashboardState {
  if (action.type === "state") {
    return { ...state, server: action.state };
  }
  if (action.type === "clearRun") {
    return {
      ...initialDashboardState,
      server: state.server
    };
  }

  dispatchRegisteredEventHandlers(action.event);
  return reduceEvent(state, action.event);
}

export function grokCompactModeEnabled(snapshot: ConfigOverviewSnapshot | null): boolean {
  if (!snapshot) {
    return false;
  }

  const effectiveCompact = snapshot.effectiveSettings.some(
    (setting) => setting.id === "ui.compact" && setting.value === true
  );
  const activeThemeCompact = snapshot.themes.some(
    (theme) => theme.active && theme.compact === true
  );
  const browserDensity = snapshot.browser.density.toLowerCase();
  return effectiveCompact || activeThemeCompact || browserDensity === "compact";
}

export function grokLightThemeEnabled(snapshot: ConfigOverviewSnapshot | null): boolean {
  if (!snapshot) {
    return false;
  }

  const themeSetting = snapshot.effectiveSettings.find(
    (setting) => setting.id === "ui.theme" && typeof setting.value === "string"
  )?.value;
  const activeTheme = snapshot.themes.find((theme) => theme.active);
  return [
    snapshot.browser.theme,
    themeSetting,
    activeTheme?.id,
    activeTheme?.label
  ].some((theme) => isGrokLightTheme(theme));
}

export function permissionRulesFromConfig(
  snapshot: ConfigOverviewSnapshot | null
): PermissionRuleSummary {
  const allow = snapshot?.effectiveSettings.find((setting) => setting.id === "tools.allow");
  const deny = snapshot?.effectiveSettings.find((setting) => setting.id === "tools.deny");
  return {
    allow: allow?.details ?? [],
    deny: deny?.details ?? [],
    source: allow?.source || deny?.source || "CLI flags"
  };
}

export function isMemoryRuntimeEvent(event: AgenCopeEvent): event is MemoryRuntimeEvent {
  return event.type === "memory_runtime";
}

function isGrokLightTheme(theme: unknown): boolean {
  if (typeof theme !== "string") {
    return false;
  }

  const normalized = theme.toLowerCase().replace(/[\s_-]/g, "");
  return normalized === "grokday" || normalized === "day" || normalized === "light";
}
