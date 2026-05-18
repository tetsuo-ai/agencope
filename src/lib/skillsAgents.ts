import type {
  AgentRoleMetadata,
  PersonaMetadata,
  SkillMetadata,
  SkillPreviewApiResponse,
  SkillsAgentsApiSnapshot,
  SkillsSettingsSnapshot,
  SubagentSettingsSnapshot
} from "../../server/skillsAgents";
import { httpApiUrl } from "./client";

export const AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION = 1;

type SkillsAgentsApiResult =
  | { ok: true; snapshot: SkillsAgentsApiSnapshot }
  | { ok: false; error: string };

type SkillPreviewApiResult =
  | { ok: true; preview: SkillPreviewApiResponse }
  | { ok: false; error: string };

export async function fetchSkillsAgentsSnapshot(
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<SkillsAgentsApiSnapshot> {
  const response = await fetchImpl(httpApiUrl("/api/skills-agents", configuredWebSocketUrl), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`Skills/agents request failed with HTTP ${response.status}.`);
  }

  const parsed = validateSkillsAgentsApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.snapshot;
}

export async function fetchSkillPreview(
  skillId: string,
  fetchImpl: typeof fetch = fetch,
  configuredWebSocketUrl = import.meta.env.VITE_AGENTSCOPE_WS_URL
): Promise<SkillPreviewApiResponse> {
  const response = await fetchImpl(httpApiUrl("/api/skills-agents/skill-preview", configuredWebSocketUrl), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({ skillId })
  });
  if (!response.ok) {
    throw new Error(`Skill preview request failed with HTTP ${response.status}.`);
  }

  const parsed = validateSkillPreviewApiResponse(await response.json() as unknown);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.preview;
}

export function validateSkillsAgentsApiResponse(value: unknown): SkillsAgentsApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "skills",
    "agents",
    "personas",
    "settings",
    "actions",
    "warnings"
  ])) {
    return { ok: false, error: "Skills/agents response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION) {
    return { ok: false, error: "Skills/agents response schema is unsupported." };
  }
  const skills = skillList(value.skills);
  const agents = agentList(value.agents);
  const personas = personaList(value.personas);
  const settings = settingsSnapshot(value.settings);
  if (!skills || !agents || !personas || !settings || !actions(value.actions) || !stringArray(value.warnings)) {
    return { ok: false, error: "Skills/agents metadata is malformed." };
  }
  return {
    ok: true,
    snapshot: {
      schemaVersion: AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
      skills,
      agents,
      personas,
      settings,
      actions: value.actions,
      warnings: value.warnings
    }
  };
}

export function validateSkillPreviewApiResponse(value: unknown): SkillPreviewApiResult {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "schemaVersion",
    "skillId",
    "title",
    "sourcePath",
    "content",
    "redacted",
    "truncated",
    "originalBytes",
    "maxBytes"
  ])) {
    return { ok: false, error: "Skill preview response has an unsupported shape." };
  }
  if (value.schemaVersion !== AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION) {
    return { ok: false, error: "Skill preview response schema is unsupported." };
  }
  if (
    typeof value.skillId !== "string" ||
    typeof value.title !== "string" ||
    typeof value.sourcePath !== "string" ||
    typeof value.content !== "string" ||
    typeof value.redacted !== "boolean" ||
    typeof value.truncated !== "boolean" ||
    !nonNegativeNumber(value.originalBytes) ||
    !positiveNumber(value.maxBytes)
  ) {
    return { ok: false, error: "Skill preview metadata is malformed." };
  }
  return { ok: true, preview: value as unknown as SkillPreviewApiResponse };
}

function skillList(value: unknown): SkillMetadata[] | null {
  return listOf(value, skillMetadata);
}

function agentList(value: unknown): AgentRoleMetadata[] | null {
  return listOf(value, agentMetadata);
}

function personaList(value: unknown): PersonaMetadata[] | null {
  return listOf(value, personaMetadata);
}

function skillMetadata(value: unknown): SkillMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "id",
    "name",
    "description",
    "path",
    "scope",
    "priority",
    "active",
    "overriddenBy",
    "conflicts",
    "arguments",
    "allowedTools",
    "userInvocable",
    "pluginName",
    "source",
    "contentPreviewAvailable",
    "redacted"
  ])) {
    return null;
  }
  return typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    typeof value.path === "string" &&
    skillScope(value.scope) &&
    nonNegativeNumber(value.priority) &&
    typeof value.active === "boolean" &&
    nullableString(value.overriddenBy) &&
    stringArray(value.conflicts) &&
    stringArray(value.arguments) &&
    stringArray(value.allowedTools) &&
    typeof value.userInvocable === "boolean" &&
    nullableString(value.pluginName) &&
    typeof value.source === "string" &&
    typeof value.contentPreviewAvailable === "boolean" &&
    typeof value.redacted === "boolean"
    ? value as unknown as SkillMetadata
    : null;
}

function agentMetadata(value: unknown): AgentRoleMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "id",
    "name",
    "description",
    "path",
    "scope",
    "builtIn",
    "enabled",
    "capabilityMode",
    "model",
    "promptFile",
    "permissionMode",
    "agentsMd",
    "source",
    "redacted",
    "conflicts"
  ])) {
    return null;
  }
  return typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    typeof value.path === "string" &&
    agentScope(value.scope) &&
    typeof value.builtIn === "boolean" &&
    typeof value.enabled === "boolean" &&
    nullableString(value.capabilityMode) &&
    nullableString(value.model) &&
    nullableString(value.promptFile) &&
    nullableString(value.permissionMode) &&
    nullableBoolean(value.agentsMd) &&
    typeof value.source === "string" &&
    typeof value.redacted === "boolean" &&
    stringArray(value.conflicts)
    ? value as unknown as AgentRoleMetadata
    : null;
}

function personaMetadata(value: unknown): PersonaMetadata | null {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "id",
    "name",
    "description",
    "path",
    "scope",
    "enabled",
    "instructionsSource",
    "source",
    "redacted",
    "conflicts"
  ])) {
    return null;
  }
  return typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    typeof value.path === "string" &&
    personaScope(value.scope) &&
    typeof value.enabled === "boolean" &&
    nullableString(value.instructionsSource) &&
    typeof value.source === "string" &&
    typeof value.redacted === "boolean" &&
    stringArray(value.conflicts)
    ? value as unknown as PersonaMetadata
    : null;
}

function settingsSnapshot(value: unknown): SkillsAgentsApiSnapshot["settings"] | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["skills", "subagents"])) {
    return null;
  }
  const skills = skillsSettings(value.skills);
  const subagents = subagentSettings(value.subagents);
  return skills && subagents ? { skills, subagents } : null;
}

function skillsSettings(value: unknown): SkillsSettingsSnapshot | null {
  return isRecord(value) &&
    hasOnlyKeys(value, ["configSources", "extraSkillPaths", "ignoredSkillPaths"]) &&
    stringArray(value.configSources) &&
    stringArray(value.extraSkillPaths) &&
    stringArray(value.ignoredSkillPaths)
    ? value as unknown as SkillsSettingsSnapshot
    : null;
}

function subagentSettings(value: unknown): SubagentSettingsSnapshot | null {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "enabled",
      "env",
      "configEnabled",
      "defaultModel",
      "depthLimit",
      "toggles",
      "modelOverrides",
      "configSources"
    ]) &&
    typeof value.enabled === "boolean" &&
    envState(value.env) &&
    nullableBoolean(value.configEnabled) &&
    nullableString(value.defaultModel) &&
    nullableNumber(value.depthLimit) &&
    booleanRecord(value.toggles) &&
    stringRecord(value.modelOverrides) &&
    stringArray(value.configSources)
    ? value as unknown as SubagentSettingsSnapshot
    : null;
}

function actions(value: unknown): value is SkillsAgentsApiSnapshot["actions"] {
  return isRecord(value) &&
    hasOnlyKeys(value, [
      "previewSkill",
      "invokeSkill",
      "skillify",
      "createSkill",
      "spawnSubagent",
      "resumeSubagent",
      "createWorktree",
      "applyWorktree"
    ]) &&
    value.previewSkill === "redacted-preview" &&
    value.invokeSkill === "fail-closed" &&
    value.skillify === "fail-closed" &&
    value.createSkill === "fail-closed" &&
    value.spawnSubagent === "fail-closed" &&
    value.resumeSubagent === "fail-closed" &&
    value.createWorktree === "fail-closed" &&
    value.applyWorktree === "fail-closed";
}

function listOf<T>(value: unknown, mapper: (entry: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const mapped: T[] = [];
  for (const entry of value) {
    const parsed = mapper(entry);
    if (!parsed) {
      return null;
    }
    mapped.push(parsed);
  }
  return mapped;
}

function skillScope(value: unknown): value is SkillMetadata["scope"] {
  return value === "local" ||
    value === "repo" ||
    value === "user" ||
    value === "claude" ||
    value === "plugin" ||
    value === "bundled" ||
    value === "extra";
}

function agentScope(value: unknown): value is AgentRoleMetadata["scope"] {
  return value === "built-in" ||
    value === "project" ||
    value === "user" ||
    value === "plugin" ||
    value === "config";
}

function personaScope(value: unknown): value is PersonaMetadata["scope"] {
  return value === "built-in" ||
    value === "project" ||
    value === "user" ||
    value === "config";
}

function envState(value: unknown): boolean {
  return value === "enabled" || value === "disabled" || value === "unset";
}

function nullableBoolean(value: unknown): boolean {
  return value === null || typeof value === "boolean";
}

function nullableNumber(value: unknown): boolean {
  return value === null || nonNegativeNumber(value);
}

function nullableString(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function positiveNumber(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function nonNegativeNumber(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function stringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");
}

function booleanRecord(value: unknown): value is Record<string, boolean> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "boolean");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key)) &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}
