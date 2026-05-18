import type { ComponentType } from "react";
import type { AgentScopeEvent } from "./events";
import { promptTemplates, type PromptTemplate } from "./promptTemplates";

export const AGENTSCOPE_EXTENSION_API_VERSION = 1;
export const AGENTSCOPE_EXTENSION_API_CAPABILITIES = [
  "panels",
  "promptTemplates",
  "eventHandlers",
  "timelineRenderers"
] as const;

export type ExtensionCapability = typeof AGENTSCOPE_EXTENSION_API_CAPABILITIES[number];

export interface ExtensionDeprecation {
  reason: string;
  replacement?: string;
  removeAfterVersion?: number;
}

export interface ExtensionManifest {
  id: string;
  minApiVersion?: number;
  capabilities?: string[];
}

export interface ExtensionApiInfo {
  version: typeof AGENTSCOPE_EXTENSION_API_VERSION;
  capabilities: ExtensionCapability[];
}

export type ExtensionNegotiationResult =
  | {
      ok: true;
      version: typeof AGENTSCOPE_EXTENSION_API_VERSION;
      capabilities: ExtensionCapability[];
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
      unsupportedCapabilities: string[];
    };

export type RegistrationConflictKind = "duplicate_id";

export interface RegistrationConflict {
  kind: RegistrationConflictKind;
  id: string;
}

export type RegistrationResult<T> =
  | { ok: true; registration: T; warnings: string[] }
  | { ok: false; error: string; conflict: RegistrationConflict };

export interface PanelRegistration<Props = Record<string, never>> {
  id: string;
  title: string;
  component: ComponentType<Props>;
  deprecated?: ExtensionDeprecation;
}

export interface TimelineRendererProps {
  event: AgentScopeEvent;
  selected: boolean;
  debugRaw: boolean;
}

export interface TimelineRendererRegistration {
  id: string;
  eventType: AgentScopeEvent["type"] | "*";
  component: ComponentType<TimelineRendererProps>;
  priority: number;
  deprecated?: ExtensionDeprecation;
}

type EventHandler = (event: AgentScopeEvent) => void;
type PromptTemplateRegistration = PromptTemplate & { deprecated?: ExtensionDeprecation };

const panels = new Map<string, PanelRegistration>();
const handlers = new Map<string, Set<EventHandler>>();
const templates = new Map<string, PromptTemplateRegistration>(
  promptTemplates.map((template) => [template.id, template])
);
const timelineRenderers = new Map<string, TimelineRendererRegistration>();

export function getExtensionApiInfo(): ExtensionApiInfo {
  return {
    version: AGENTSCOPE_EXTENSION_API_VERSION,
    capabilities: [...AGENTSCOPE_EXTENSION_API_CAPABILITIES]
  };
}

export function negotiateExtensionCapabilities(manifest: ExtensionManifest): ExtensionNegotiationResult {
  if ((manifest.minApiVersion ?? 1) > AGENTSCOPE_EXTENSION_API_VERSION) {
    return {
      ok: false,
      error: `Extension '${manifest.id}' requires AgentScope extension API ${manifest.minApiVersion}.`,
      unsupportedCapabilities: []
    };
  }

  const requested = manifest.capabilities ?? [];
  const unsupportedCapabilities = requested.filter((capability) =>
    !isExtensionCapability(capability)
  );
  if (unsupportedCapabilities.length > 0) {
    return {
      ok: false,
      error: `Extension '${manifest.id}' requested unsupported capabilities.`,
      unsupportedCapabilities
    };
  }

  return {
    ok: true,
    version: AGENTSCOPE_EXTENSION_API_VERSION,
    capabilities: requested.length > 0
      ? requested.filter(isExtensionCapability)
      : [...AGENTSCOPE_EXTENSION_API_CAPABILITIES],
    warnings: []
  };
}

export function registerPanel<Props>(
  id: string,
  title: string,
  component: ComponentType<Props>,
  deprecated?: ExtensionDeprecation
): RegistrationResult<PanelRegistration> {
  if (panels.has(id)) {
    return duplicateRegistration(id);
  }
  const registration = { id, title, component: component as ComponentType, deprecated };
  panels.set(id, registration);
  return successfulRegistration(registration);
}

export function getRegisteredPanels(): PanelRegistration[] {
  return [...panels.values()];
}

export function registerEventHandler(
  type: AgentScopeEvent["type"] | "*",
  handler: EventHandler
): () => void {
  const existing = handlers.get(type) ?? new Set<EventHandler>();
  existing.add(handler);
  handlers.set(type, existing);
  return () => existing.delete(handler);
}

export function dispatchRegisteredEventHandlers(event: AgentScopeEvent): void {
  for (const handler of handlers.get("*") ?? []) {
    handler(event);
  }
  for (const handler of handlers.get(event.type) ?? []) {
    handler(event);
  }
}

export function registerPromptTemplate(
  template: PromptTemplateRegistration
): RegistrationResult<PromptTemplateRegistration> {
  if (templates.has(template.id)) {
    return duplicateRegistration(template.id);
  }
  templates.set(template.id, template);
  return successfulRegistration(template);
}

export function getPromptTemplates(): PromptTemplate[] {
  return [...templates.values()];
}

export function registerTimelineRenderer(
  renderer: Omit<TimelineRendererRegistration, "priority"> & { priority?: number }
): RegistrationResult<TimelineRendererRegistration> {
  if (timelineRenderers.has(renderer.id)) {
    return duplicateRegistration(renderer.id);
  }
  const registration = {
    ...renderer,
    priority: renderer.priority ?? 0
  };
  timelineRenderers.set(renderer.id, registration);
  return successfulRegistration(registration);
}

export function getTimelineRenderers(eventType?: AgentScopeEvent["type"]): TimelineRendererRegistration[] {
  return [...timelineRenderers.values()]
    .filter((renderer) => !eventType || renderer.eventType === "*" || renderer.eventType === eventType)
    .sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));
}

export function getExtensionDeprecationWarnings(): string[] {
  return [
    ...[...panels.values()].map((registration) =>
      deprecationWarning("panel", registration.id, registration.deprecated)
    ),
    ...[...templates.values()].map((registration) =>
      deprecationWarning("prompt template", registration.id, registration.deprecated)
    ),
    ...[...timelineRenderers.values()].map((registration) =>
      deprecationWarning("timeline renderer", registration.id, registration.deprecated)
    )
  ].filter((warning): warning is string => Boolean(warning));
}

export function clearExtensionRegistryForTests(): void {
  panels.clear();
  handlers.clear();
  templates.clear();
  timelineRenderers.clear();
  for (const template of promptTemplates) {
    templates.set(template.id, template);
  }
}

function successfulRegistration<T>(registration: T): RegistrationResult<T> {
  return {
    ok: true,
    registration,
    warnings: []
  };
}

function duplicateRegistration<T>(id: string): RegistrationResult<T> {
  return {
    ok: false,
    error: `Extension registration '${id}' already exists.`,
    conflict: {
      kind: "duplicate_id",
      id
    }
  };
}

function isExtensionCapability(value: string): value is ExtensionCapability {
  return (AGENTSCOPE_EXTENSION_API_CAPABILITIES as readonly string[]).includes(value);
}

function deprecationWarning(
  type: string,
  id: string,
  deprecated: ExtensionDeprecation | undefined
): string | null {
  if (!deprecated) {
    return null;
  }
  const replacement = deprecated.replacement ? ` Use '${deprecated.replacement}' instead.` : "";
  const removal = deprecated.removeAfterVersion
    ? ` Removal is planned after extension API ${deprecated.removeAfterVersion}.`
    : "";
  return `${type} '${id}' is deprecated: ${deprecated.reason}.${replacement}${removal}`;
}
