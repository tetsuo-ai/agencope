import type { ComponentType } from "react";
import type { AgentScopeEvent } from "./events";
import { promptTemplates, type PromptTemplate } from "./promptTemplates";

export interface PanelRegistration<Props = Record<string, never>> {
  id: string;
  title: string;
  component: ComponentType<Props>;
}

type EventHandler = (event: AgentScopeEvent) => void;

const panels = new Map<string, PanelRegistration>();
const handlers = new Map<string, Set<EventHandler>>();
const templates = new Map<string, PromptTemplate>(
  promptTemplates.map((template) => [template.id, template])
);

export function registerPanel<Props>(
  id: string,
  title: string,
  component: ComponentType<Props>
): void {
  panels.set(id, { id, title, component: component as ComponentType });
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

export function registerPromptTemplate(template: PromptTemplate): void {
  templates.set(template.id, template);
}

export function getPromptTemplates(): PromptTemplate[] {
  return [...templates.values()];
}

export function clearExtensionRegistryForTests(): void {
  panels.clear();
  handlers.clear();
  templates.clear();
  for (const template of promptTemplates) {
    templates.set(template.id, template);
  }
}
