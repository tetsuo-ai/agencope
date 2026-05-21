export const SURFACE_STATE_KINDS = [
  "loading",
  "empty",
  "success",
  "error",
  "disconnected",
  "permissionDenied",
  "unsupported",
  "rawDebugOff"
] as const;

export type SurfaceStateKind = (typeof SURFACE_STATE_KINDS)[number];

export interface SurfaceStateDefinition {
  label: string;
  behavior: string;
  evidence: string;
}

export interface SurfaceStateContract {
  surface: string;
  component: string;
  componentPath: string;
  tests: string[];
  docs: string[];
  states: Record<SurfaceStateKind, SurfaceStateDefinition>;
}

interface SurfaceDescriptor {
  surface: string;
  component: string;
  componentPath: string;
}

const DEFAULT_TESTS = ["tests/frontend/components.test.tsx"];
const DEFAULT_DOCS = ["docs/surface-states.md"];

const SURFACE_DESCRIPTORS: SurfaceDescriptor[] = [
  ["App Cockpit", "AppCockpit"],
  ["App Shell", "AppShell"],
  ["Background Tasks Panel", "BackgroundTasksPanel"],
  ["Command Palette", "CommandPalette"],
  ["Config Panel", "ConfigPanel"],
  ["Confirmed Action Button", "ConfirmedActionButton"],
  ["Connection Recovery Panel", "ConnectionRecoveryPanel"],
  ["DAD Panel", "DadPanel"],
  ["Diff Viewer", "DiffViewer"],
  ["Error Boundary", "ErrorBoundary"],
  ["Event Inspector", "EventInspector"],
  ["Event Log", "EventLog"],
  ["Export Dialog", "ExportDialog"],
  ["Extension Panel Host", "ExtensionPanelHost"],
  ["Grok Session Browser", "GrokSessionBrowser"],
  ["Headless Lab", "HeadlessLab"],
  ["Hook Plugin Inspector", "HookPluginInspector"],
  ["Inspector Rail", "InspectorRail"],
  ["Left Rail Nav", "LeftRailNav"],
  ["Local State Manager", "LocalStateManager"],
  ["MCP Explorer", "McpExplorer"],
  ["Memory Browser", "MemoryBrowser"],
  ["Message Stream", "MessageStream"],
  ["Performance Diagnostics Panel", "PerformanceDiagnosticsPanel"],
  ["Permission Cockpit", "PermissionCockpit"],
  ["Permission Panel", "PermissionPanel"],
  ["Plan Panel", "PlanPanel"],
  ["Prompt Composer", "PromptComposer"],
  ["Prompt Dock", "PromptDock"],
  ["Risk Label", "RiskLabel"],
  ["Rules Inspector", "RulesInspector"],
  ["Run Timeline", "RunTimeline"],
  ["Safety Banner", "SafetyBanner"],
  ["Sandbox Panel", "SandboxPanel"],
  ["Session Browser", "SessionBrowser"],
  ["Session Controls", "SessionControls"],
  ["Session Header", "SessionHeader"],
  ["Sessions Panel", "SessionsPanel"],
  ["Setup Doctor", "SetupDoctor"],
  ["Status Bar", "StatusBar"],
  ["Subagents Panel", "SubagentsPanel"],
  ["Terminal Diagnostics Panel", "TerminalDiagnosticsPanel"],
  ["Theme Settings", "ThemeSettings"],
  ["Thought Panel", "ThoughtPanel"],
  ["Timeline Item", "TimelineItem"],
  ["Tool Call Timeline", "ToolCallTimeline"]
].map(([surface, component]) => ({
  surface,
  component,
  componentPath: `src/components/${component}.tsx`
}));

export const USER_VISIBLE_SURFACE_STATES: SurfaceStateContract[] =
  SURFACE_DESCRIPTORS.map((surface) => ({
    ...surface,
    tests: DEFAULT_TESTS,
    docs: DEFAULT_DOCS,
    states: statesForSurface(surface.surface)
  }));

export function surfaceStateContractsByComponent(
  contracts = USER_VISIBLE_SURFACE_STATES
): Map<string, SurfaceStateContract> {
  return new Map(contracts.map((contract) => [contract.component, contract]));
}

export function validateSurfaceStateContracts(
  contracts = USER_VISIBLE_SURFACE_STATES
): string[] {
  const errors: string[] = [];
  const seenComponents = new Set<string>();

  for (const contract of contracts) {
    if (!contract.surface.trim()) {
      errors.push("Surface state contract has an empty surface name.");
    }
    if (!contract.component.trim()) {
      errors.push(`${contract.surface}: component is required.`);
    }
    if (seenComponents.has(contract.component)) {
      errors.push(`${contract.component}: duplicate surface state contract.`);
    }
    seenComponents.add(contract.component);
    if (!contract.componentPath.trim()) {
      errors.push(`${contract.surface}: componentPath is required.`);
    }
    if (contract.tests.length === 0) {
      errors.push(`${contract.surface}: at least one test path is required.`);
    }
    if (contract.docs.length === 0) {
      errors.push(`${contract.surface}: at least one docs path is required.`);
    }

    for (const state of SURFACE_STATE_KINDS) {
      const definition = contract.states[state];
      if (!definition) {
        errors.push(`${contract.surface}: missing ${state} state definition.`);
        continue;
      }
      for (const field of ["label", "behavior", "evidence"] as const) {
        if (definition[field].trim().length < 12) {
          errors.push(`${contract.surface}.${state}.${field} needs concrete state evidence.`);
        }
      }
    }
  }

  return errors;
}

function statesForSurface(surface: string): Record<SurfaceStateKind, SurfaceStateDefinition> {
  return {
    loading: {
      label: `${surface} loading`,
      behavior: `${surface} shows progress, pending refresh, or skeleton copy while data or action state is not ready.`,
      evidence: "Component or app tests cover loading props, loading text, pending buttons, or spinner states."
    },
    empty: {
      label: `${surface} empty`,
      behavior: `${surface} explains the no-data state without implying that local Grok or workspace data was read.`,
      evidence: "Component tests assert empty-state copy or fallback rendering when lists and optional payloads are empty."
    },
    success: {
      label: `${surface} success`,
      behavior: `${surface} renders validated data, completed action results, copied state, selected state, or ready metadata.`,
      evidence: "Component and app tests assert populated rendering, selected items, copied values, or ready status."
    },
    error: {
      label: `${surface} error`,
      behavior: `${surface} contains failures locally with visible error text and without crashing the cockpit shell.`,
      evidence: "Component, app, integration, or error-boundary tests assert visible recoverable errors."
    },
    disconnected: {
      label: `${surface} disconnected`,
      behavior: `${surface} remains understandable when the bridge, WebSocket, local process, or Grok runtime is unavailable.`,
      evidence: "App, recovery, setup doctor, or component tests cover disconnected, idle, unavailable, or retry states."
    },
    permissionDenied: {
      label: `${surface} permission denied`,
      behavior: `${surface} renders blocked, denied, disabled, or confirmation-required actions without providing an unsafe execution path.`,
      evidence: "Safety, permission, component, or app tests assert denied actions stay disabled, audited, or visibly blocked."
    },
    unsupported: {
      label: `${surface} unsupported`,
      behavior: `${surface} fails closed for unsupported ACP messages, extension methods, schema versions, actions, or local capabilities.`,
      evidence: "Contract, schema, component, or app tests assert unsupported inputs render diagnostics and do not execute."
    },
    rawDebugOff: {
      label: `${surface} raw debug off`,
      behavior: `${surface} hides raw ACP payloads, private bodies, and secret-bearing detail unless raw debug is explicitly enabled.`,
      evidence: "Raw-debug, redaction, export, event, component, or app tests assert redacted default rendering."
    }
  };
}
