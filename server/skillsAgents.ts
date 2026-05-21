import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import type { AgenCopeConfig } from "./config";
import { redactSecrets } from "./config";

export const AGENCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION = 1;
export const SKILL_PREVIEW_MAX_BYTES = 12 * 1024;

export type SkillScope = "local" | "repo" | "user" | "claude" | "plugin" | "bundled" | "extra";
export type AgentRoleScope = "built-in" | "project" | "user" | "plugin" | "config";
export type PersonaScope = "built-in" | "project" | "user" | "config";
export type SkillsAgentsActionPolicy = "fail-closed";

export interface SkillMetadata {
  id: string;
  name: string;
  description: string;
  path: string;
  scope: SkillScope;
  priority: number;
  active: boolean;
  overriddenBy: string | null;
  conflicts: string[];
  arguments: string[];
  allowedTools: string[];
  userInvocable: boolean;
  pluginName: string | null;
  source: string;
  contentPreviewAvailable: boolean;
  redacted: boolean;
}

export interface AgentRoleMetadata {
  id: string;
  name: string;
  description: string;
  path: string;
  scope: AgentRoleScope;
  builtIn: boolean;
  enabled: boolean;
  capabilityMode: string | null;
  model: string | null;
  promptFile: string | null;
  permissionMode: string | null;
  agentsMd: boolean | null;
  source: string;
  redacted: boolean;
  conflicts: string[];
}

export interface PersonaMetadata {
  id: string;
  name: string;
  description: string;
  path: string;
  scope: PersonaScope;
  enabled: boolean;
  instructionsSource: string | null;
  source: string;
  redacted: boolean;
  conflicts: string[];
}

export interface SkillsSettingsSnapshot {
  configSources: string[];
  extraSkillPaths: string[];
  ignoredSkillPaths: string[];
}

export interface SubagentSettingsSnapshot {
  enabled: boolean;
  env: "enabled" | "disabled" | "unset";
  configEnabled: boolean | null;
  defaultModel: string | null;
  depthLimit: number | null;
  toggles: Record<string, boolean>;
  modelOverrides: Record<string, string>;
  configSources: string[];
}

export interface SkillsAgentsApiSnapshot {
  schemaVersion: number;
  skills: SkillMetadata[];
  agents: AgentRoleMetadata[];
  personas: PersonaMetadata[];
  settings: {
    skills: SkillsSettingsSnapshot;
    subagents: SubagentSettingsSnapshot;
  };
  actions: {
    previewSkill: "redacted-preview";
    invokeSkill: SkillsAgentsActionPolicy;
    skillify: SkillsAgentsActionPolicy;
    createSkill: SkillsAgentsActionPolicy;
    spawnSubagent: SkillsAgentsActionPolicy;
    resumeSubagent: SkillsAgentsActionPolicy;
    createWorktree: SkillsAgentsActionPolicy;
    applyWorktree: SkillsAgentsActionPolicy;
  };
  warnings: string[];
}

export interface SkillPreviewApiResponse {
  schemaVersion: number;
  skillId: string;
  title: string;
  sourcePath: string;
  content: string;
  redacted: boolean;
  truncated: boolean;
  originalBytes: number;
  maxBytes: number;
}

interface SkillCandidate {
  name: string;
  description: string;
  absolutePath: string;
  scope: SkillScope;
  priority: number;
  arguments: string[];
  allowedTools: string[];
  userInvocable: boolean;
  pluginName: string | null;
  source: string;
}

interface SkillConfig {
  paths: string[];
  ignore: string[];
  sources: string[];
}

interface SubagentConfig {
  enabled: boolean | null;
  defaultModel: string | null;
  depthLimit: number | null;
  toggles: Record<string, boolean>;
  models: Record<string, string>;
  roles: AgentRoleMetadata[];
  personas: PersonaMetadata[];
  sources: string[];
}

interface PluginRoot {
  path: string;
  scope: "plugin";
  source: string;
}

interface FrontmatterDocument {
  frontmatter: Record<string, unknown>;
}

const EMPTY_SKILL_CONFIG: SkillConfig = {
  paths: [],
  ignore: [],
  sources: []
};

const EMPTY_SUBAGENT_CONFIG: SubagentConfig = {
  enabled: null,
  defaultModel: null,
  depthLimit: null,
  toggles: {},
  models: {},
  roles: [],
  personas: [],
  sources: []
};

const SKILL_ACTIONS = {
  previewSkill: "redacted-preview",
  invokeSkill: "fail-closed",
  skillify: "fail-closed",
  createSkill: "fail-closed",
  spawnSubagent: "fail-closed",
  resumeSubagent: "fail-closed",
  createWorktree: "fail-closed",
  applyWorktree: "fail-closed"
} as const;

function buildSkillsSettings(skillConfig: SkillConfig, home: string): SkillsSettingsSnapshot {
  return {
    configSources: skillConfig.sources.map((source) => displayPath(source, home)),
    extraSkillPaths: skillConfig.paths.map((path) => displayPath(path, home)),
    ignoredSkillPaths: skillConfig.ignore.map((path) => displayPath(path, home))
  };
}

function buildSubagentsSettings(
  subagentConfig: SubagentConfig,
  env: NodeJS.ProcessEnv,
  home: string
): SubagentSettingsSnapshot {
  return {
    enabled: subagentConfig.enabled !== false && env.GROK_SUBAGENTS !== "0",
    env: env.GROK_SUBAGENTS === "1" ? "enabled" : env.GROK_SUBAGENTS === "0" ? "disabled" : "unset",
    configEnabled: subagentConfig.enabled,
    defaultModel: subagentConfig.defaultModel,
    depthLimit: subagentConfig.depthLimit,
    toggles: subagentConfig.toggles,
    modelOverrides: subagentConfig.models,
    configSources: subagentConfig.sources.map((source) => displayPath(source, home))
  };
}

export function inspectSkillsAgents(
  config: AgenCopeConfig,
  env: NodeJS.ProcessEnv = process.env
): SkillsAgentsApiSnapshot {
  const home = env.HOME || env.USERPROFILE || "";
  const repoRoot = findRepoRoot(config.workspace);
  const warnings: string[] = [];
  const skillConfig = readSkillConfig(config.workspace, home, warnings);
  const subagentConfig = readSubagentConfig(config.workspace, home, warnings);
  const skills = finalizeSkills([
    ...discoverSkills(config.workspace, repoRoot, home, skillConfig, warnings),
    ...discoverPluginSkills(config.workspace, home, config.grokArgs, warnings)
  ], home);
  const agents = finalizeAgentRoles([
    ...discoverBuiltInAgents(home, warnings),
    ...discoverProjectAgentFiles(config.workspace, repoRoot, warnings),
    ...discoverUserAgentFiles(home, warnings),
    ...discoverPluginAgentFiles(config.workspace, home, config.grokArgs, warnings),
    ...subagentConfig.roles
  ], home);
  const personas = finalizePersonas([
    ...discoverBuiltInPersonas(),
    ...discoverPersonaFiles(config.workspace, repoRoot, home, warnings),
    ...subagentConfig.personas
  ], home);

  return {
    schemaVersion: AGENCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
    skills,
    agents,
    personas,
    settings: {
      skills: buildSkillsSettings(skillConfig, home),
      subagents: buildSubagentsSettings(subagentConfig, env, home)
    },
    actions: SKILL_ACTIONS,
    warnings
  };
}

export function previewSkillContent(
  config: AgenCopeConfig,
  skillId: string,
  env: NodeJS.ProcessEnv = process.env
): SkillPreviewApiResponse | null {
  const home = env.HOME || env.USERPROFILE || "";
  const snapshot = inspectSkillsAgents(config, env);
  const skill = snapshot.skills.find((entry) => entry.id === skillId);
  if (!skill || !skill.contentPreviewAvailable) {
    return null;
  }
  const sourcePath = undisplayPath(skill.path, home);
  const raw = readFileSync(sourcePath, "utf8");
  const redacted = redactPreviewText(raw, home, config.workspace);
  const bytes = Buffer.byteLength(redacted, "utf8");
  const truncatedContent = truncateUtf8(redacted, SKILL_PREVIEW_MAX_BYTES);
  return {
    schemaVersion: AGENCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
    skillId,
    title: skill.name,
    sourcePath: skill.path,
    content: truncatedContent,
    redacted: redacted !== raw,
    truncated: bytes > SKILL_PREVIEW_MAX_BYTES,
    originalBytes: bytes,
    maxBytes: SKILL_PREVIEW_MAX_BYTES
  };
}

export function parseSkillsAgentsToml(
  value: string,
  sourcePath = "config.toml",
  home = ""
): { skills: SkillConfig; subagents: SubagentConfig } {
  const skills: SkillConfig = { ...EMPTY_SKILL_CONFIG, paths: [], ignore: [], sources: [sourcePath] };
  const subagents: SubagentConfig = {
    ...EMPTY_SUBAGENT_CONFIG,
    toggles: {},
    models: {},
    roles: [],
    personas: [],
    sources: [sourcePath]
  };
  let section: string[] = [];

  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    const sectionMatch = line.match(/^\[([^\]]+)]$/);
    if (sectionMatch) {
      section = splitTomlPath(sectionMatch[1]);
      continue;
    }
    const assignment = splitTomlAssignment(line);
    if (!assignment) {
      continue;
    }
    const [key, raw] = assignment;
    const parsed = parseTomlValue(raw);

    if (section[0] === "skills") {
      if (key === "paths" && Array.isArray(parsed)) {
        skills.paths.push(...parsed.filter(isString).map((path) => normalizePath(path, home)));
      }
      if (key === "ignore" && Array.isArray(parsed)) {
        skills.ignore.push(...parsed.filter(isString).map((path) => normalizePath(path, home)));
      }
    }

    if (section[0] === "subagents" && section.length === 1) {
      if (key === "enabled" && typeof parsed === "boolean") {
        subagents.enabled = parsed;
      }
      if (key === "default_model" && typeof parsed === "string") {
        subagents.defaultModel = parsed;
      }
      if (key === "depth_limit" && typeof parsed === "number" && Number.isFinite(parsed)) {
        subagents.depthLimit = parsed;
      }
    }
    if (section[0] === "subagents" && section[1] === "toggle" && typeof parsed === "boolean") {
      subagents.toggles[key] = parsed;
    }
    if (section[0] === "subagents" && section[1] === "models" && typeof parsed === "string") {
      subagents.models[key] = parsed;
    }
    if (section[0] === "subagents" && section[1] === "roles" && section[2]) {
      upsertRoleFromToml(subagents.roles, section[2], key, parsed, sourcePath);
    }
    if (section[0] === "subagents" && section[1] === "personas" && section[2]) {
      upsertPersonaFromToml(subagents.personas, section[2], key, parsed, sourcePath);
    }
  }

  return { skills, subagents };
}

function discoverSkills(
  workspace: string,
  repoRoot: string,
  home: string,
  skillConfig: SkillConfig,
  warnings: string[]
): SkillCandidate[] {
  const roots = skillRoots(workspace, repoRoot, home, skillConfig.paths);
  return roots.flatMap((root) => discoverSkillsFromRoot(root, workspace, repoRoot, home, skillConfig, warnings));
}

function skillRoots(
  workspace: string,
  repoRoot: string,
  home: string,
  extraPaths: string[]
): Array<{ path: string; scope: SkillScope; priority: number; source: string }> {
  const local = join(workspace, ".grok", "skills");
  const repo = join(repoRoot, ".grok", "skills");
  return [
    { path: local, scope: "local", priority: 60, source: "local .grok/skills" },
    ...(repo !== local ? [{ path: repo, scope: "repo" as const, priority: 50, source: "repo .grok/skills" }] : []),
    ...extraPaths.map((path) => ({ path, scope: "extra" as const, priority: 45, source: "[skills].paths" })),
    ...(home ? [
      { path: join(home, ".grok", "skills"), scope: "user" as const, priority: 30, source: "user .grok/skills" },
      { path: join(home, ".claude", "skills"), scope: "claude" as const, priority: 20, source: "Claude-compatible skills" },
      { path: join(home, ".grok", "bundled", "skills"), scope: "bundled" as const, priority: 10, source: "bundled skills" }
    ] : [])
  ];
}

function discoverSkillsFromRoot(
  root: { path: string; scope: SkillScope; priority: number; source: string },
  workspace: string,
  repoRoot: string,
  home: string,
  skillConfig: SkillConfig,
  warnings: string[]
): SkillCandidate[] {
  if (!existsSync(root.path)) {
    return [];
  }
  const entries = safeReadDir(root.path, warnings);
  return entries
    .map((entry) => join(root.path, entry))
    .filter((path) => safeStat(path, warnings)?.isDirectory())
    .filter((path) => !isConfiguredIgnored(path, skillConfig.ignore))
    .filter((path) => {
      if ((root.scope === "local" || root.scope === "repo") && isGitIgnored(path, repoRoot, warnings)) {
        return false;
      }
      return true;
    })
    .flatMap((path) => skillFromDirectory(path, root.scope, root.priority, root.source, home, null, warnings));
}

function discoverPluginSkills(
  workspace: string,
  home: string,
  grokArgs: string[],
  warnings: string[]
): SkillCandidate[] {
  return pluginRoots(workspace, home, grokArgs, warnings)
    .flatMap((root) => pluginDirectories(root, warnings))
    .flatMap((pluginPath) => {
      const pluginName = pluginNameFromDirectory(pluginPath, warnings);
      const skillsPath = join(pluginPath, "skills");
      if (!existsSync(skillsPath)) {
        return [];
      }
      return safeReadDir(skillsPath, warnings)
        .map((entry) => join(pluginPath, "skills", entry))
        .filter((path) => safeStat(path, warnings)?.isDirectory())
        .flatMap((path) => skillFromDirectory(path, "plugin", 40, `plugin ${pluginName}`, home, pluginName, warnings));
    });
}

function skillFromDirectory(
  path: string,
  scope: SkillScope,
  priority: number,
  source: string,
  home: string,
  pluginName: string | null,
  warnings: string[]
): SkillCandidate[] {
  const skillPath = join(path, "SKILL.md");
  if (!existsSync(skillPath)) {
    return [];
  }
  const parsed = parseFrontmatterFile(skillPath, warnings);
  const name = stringValue(parsed.frontmatter.name) ?? basename(path);
  const description = stringValue(parsed.frontmatter.description) ?? "";
  return [{
    name,
    description,
    absolutePath: skillPath,
    scope,
    priority,
    arguments: arrayFromUnknown(parsed.frontmatter.arguments).length > 0
      ? arrayFromUnknown(parsed.frontmatter.arguments)
      : arrayFromUnknown(parsed.frontmatter["argument-hint"] ?? parsed.frontmatter.argument_hint),
    allowedTools: arrayFromUnknown(parsed.frontmatter["allowed-tools"] ?? parsed.frontmatter.allowed_tools ?? parsed.frontmatter.allowedTools),
    userInvocable: /^[a-z0-9][a-z0-9-]{0,63}$/.test(name),
    pluginName,
    source: pluginName ? `plugin ${pluginName}` : source
  }].map((skill) => ({
    ...skill,
    description: redactDisplayText(skill.description, home)
  }));
}

function finalizeSkills(candidates: SkillCandidate[], home: string): SkillMetadata[] {
  const byName = new Map<string, SkillCandidate[]>();
  for (const candidate of candidates.sort((left, right) => right.priority - left.priority)) {
    byName.set(candidate.name, [...(byName.get(candidate.name) ?? []), candidate]);
  }
  return [...byName.values()].flatMap((entries) => entries.map((entry, index) => {
    const winner = entries[0];
    const conflicts = entries
      .filter((candidate) => candidate !== entry)
      .map((candidate) => `${candidate.scope}:${displayPath(candidate.absolutePath, home)}`);
    return {
      id: skillId(entry.scope, entry.name, entry.absolutePath),
      name: entry.name,
      description: entry.description,
      path: displayPath(entry.absolutePath, home),
      scope: entry.scope,
      priority: entry.priority,
      active: index === 0,
      overriddenBy: index === 0 ? null : skillId(winner.scope, winner.name, winner.absolutePath),
      conflicts,
      arguments: entry.arguments,
      allowedTools: entry.allowedTools,
      userInvocable: entry.userInvocable && index === 0,
      pluginName: entry.pluginName,
      source: entry.source,
      contentPreviewAvailable: true,
      redacted: true
    };
  }));
}

function discoverBuiltInAgents(home: string, warnings: string[]): AgentRoleMetadata[] {
  const path = home ? join(home, ".grok", "bundled", "agents") : "";
  return path ? agentFiles(path, "built-in", "bundled agents", true, warnings) : [];
}

function discoverProjectAgentFiles(
  workspace: string,
  repoRoot: string,
  warnings: string[]
): AgentRoleMetadata[] {
  const local = join(workspace, ".grok", "agents");
  const repo = join(repoRoot, ".grok", "agents");
  return [
    ...agentFiles(local, "project", "project .grok/agents", false, warnings),
    ...(repo !== local ? agentFiles(repo, "project", "repo .grok/agents", false, warnings) : [])
  ];
}

function discoverUserAgentFiles(home: string, warnings: string[]): AgentRoleMetadata[] {
  return home ? agentFiles(join(home, ".grok", "agents"), "user", "user .grok/agents", false, warnings) : [];
}

function discoverPluginAgentFiles(
  workspace: string,
  home: string,
  grokArgs: string[],
  warnings: string[]
): AgentRoleMetadata[] {
  return pluginRoots(workspace, home, grokArgs, warnings)
    .flatMap((root) => pluginDirectories(root, warnings))
    .flatMap((pluginPath) => agentFiles(
      join(pluginPath, "agents"),
      "plugin",
      `plugin ${pluginNameFromDirectory(pluginPath, warnings)}`,
      false,
      warnings
    ));
}

function agentFiles(
  directory: string,
  scope: AgentRoleScope,
  source: string,
  builtIn: boolean,
  warnings: string[]
): AgentRoleMetadata[] {
  if (!existsSync(directory)) {
    return [];
  }
  return safeReadDir(directory, warnings)
    .filter((entry) => entry.endsWith(".md"))
    .map((entry) => {
      const path = join(directory, entry);
      const parsed = parseFrontmatterFile(path, warnings);
      const name = stringValue(parsed.frontmatter.name) ?? entry.replace(/\.md$/, "");
      return {
        id: `agent:${scope}:${name}:${path}`,
        name,
        description: stringValue(parsed.frontmatter.description) ?? "",
        path: displayPath(path, ""),
        scope,
        builtIn,
        enabled: true,
        capabilityMode: stringValue(parsed.frontmatter.default_capability_mode ?? parsed.frontmatter.capability_mode) ?? null,
        model: stringValue(parsed.frontmatter.model) ?? null,
        promptFile: null,
        permissionMode: stringValue(parsed.frontmatter.permission_mode) ?? null,
        agentsMd: booleanValue(parsed.frontmatter.agents_md),
        source,
        redacted: true,
        conflicts: []
      };
    });
}

function finalizeAgentRoles(roles: AgentRoleMetadata[], home: string): AgentRoleMetadata[] {
  return markConflicts(roles, (role) => role.name, (role, conflicts) => ({
    ...role,
    path: displayPath(undisplayPath(role.path, home), home),
    conflicts
  }));
}

function discoverBuiltInPersonas(): PersonaMetadata[] {
  return [
    "implementer",
    "reviewer",
    "researcher",
    "test-writer",
    "security-auditor",
    "design-doc-writer",
    "design-doc-reviewer"
  ].map((name) => ({
    id: `persona:built-in:${name}`,
    name,
    description: builtInPersonaDescription(name),
    path: "built-in",
    scope: "built-in",
    enabled: true,
    instructionsSource: null,
    source: "built-in personas",
    redacted: true,
    conflicts: []
  }));
}

function discoverPersonaFiles(
  workspace: string,
  repoRoot: string,
  home: string,
  warnings: string[]
): PersonaMetadata[] {
  const directories = [
    { path: join(workspace, ".grok", "personas"), scope: "project" as const, source: "project .grok/personas" },
    ...(repoRoot !== workspace ? [{ path: join(repoRoot, ".grok", "personas"), scope: "project" as const, source: "repo .grok/personas" }] : []),
    ...(home ? [{ path: join(home, ".grok", "personas"), scope: "user" as const, source: "user .grok/personas" }] : [])
  ];
  return directories.flatMap((directory) => personaFiles(directory.path, directory.scope, directory.source, warnings));
}

function personaFiles(
  directory: string,
  scope: PersonaScope,
  source: string,
  warnings: string[]
): PersonaMetadata[] {
  if (!existsSync(directory)) {
    return [];
  }
  return safeReadDir(directory, warnings)
    .filter((entry) => entry.endsWith(".toml"))
    .map((entry) => {
      const path = join(directory, entry);
      const parsed = parseSkillsAgentsToml(readFileSync(path, "utf8"), path);
      const persona = parsed.subagents.personas[0];
      return persona ?? {
        id: `persona:${scope}:${entry.replace(/\.toml$/, "")}:${path}`,
        name: entry.replace(/\.toml$/, ""),
        description: "",
        path: displayPath(path, ""),
        scope,
        enabled: true,
        instructionsSource: path,
        source,
        redacted: true,
        conflicts: []
      };
    });
}

function finalizePersonas(personas: PersonaMetadata[], home: string): PersonaMetadata[] {
  return markConflicts(personas, (persona) => persona.name, (persona, conflicts) => ({
    ...persona,
    path: displayPath(undisplayPath(persona.path, home), home),
    instructionsSource: persona.instructionsSource ? displayPath(undisplayPath(persona.instructionsSource, home), home) : null,
    conflicts
  }));
}

function readSkillConfig(workspace: string, home: string, warnings: string[]): SkillConfig {
  return mergeConfigs(configPaths(workspace, home), warnings, home).skills;
}

function readSubagentConfig(workspace: string, home: string, warnings: string[]): SubagentConfig {
  return mergeConfigs(configPaths(workspace, home), warnings, home).subagents;
}

function mergeConfigs(paths: string[], warnings: string[], home: string): { skills: SkillConfig; subagents: SubagentConfig } {
  const skills: SkillConfig = { ...EMPTY_SKILL_CONFIG, paths: [], ignore: [], sources: [] };
  const subagents: SubagentConfig = {
    ...EMPTY_SUBAGENT_CONFIG,
    toggles: {},
    models: {},
    roles: [],
    personas: [],
    sources: []
  };
  for (const path of paths) {
    if (!existsSync(path)) {
      continue;
    }
    const text = safeReadText(path, warnings);
    if (text === null) {
      continue;
    }
    const parsed = parseSkillsAgentsToml(text, path, home);
    skills.paths.push(...parsed.skills.paths);
    skills.ignore.push(...parsed.skills.ignore);
    skills.sources.push(path);
    subagents.enabled = parsed.subagents.enabled ?? subagents.enabled;
    subagents.defaultModel = parsed.subagents.defaultModel ?? subagents.defaultModel;
    subagents.depthLimit = parsed.subagents.depthLimit ?? subagents.depthLimit;
    subagents.toggles = { ...subagents.toggles, ...parsed.subagents.toggles };
    subagents.models = { ...subagents.models, ...parsed.subagents.models };
    subagents.roles.push(...parsed.subagents.roles);
    subagents.personas.push(...parsed.subagents.personas);
    subagents.sources.push(path);
  }
  return { skills, subagents };
}

function configPaths(workspace: string, home: string): string[] {
  return [
    ...(home ? [join(home, ".grok", "config.toml")] : []),
    ...directoriesFromRoot(findRepoRoot(workspace), workspace).map((directory) => join(directory, ".grok", "config.toml"))
  ];
}

function upsertRoleFromToml(
  roles: AgentRoleMetadata[],
  name: string,
  key: string,
  value: unknown,
  sourcePath: string
): void {
  const role = upsertByName(roles, name, {
    id: `agent:config:${name}:${sourcePath}`,
    name,
    description: "",
    path: displayPath(sourcePath, ""),
    scope: "config",
    builtIn: false,
    enabled: true,
    capabilityMode: null,
    model: null,
    promptFile: null,
    permissionMode: null,
    agentsMd: null,
    source: "[subagents.roles]",
    redacted: true,
    conflicts: []
  });
  if (key === "description" && typeof value === "string") {
    role.description = value;
  }
  if (key === "default_capability_mode" && typeof value === "string") {
    role.capabilityMode = value;
  }
  if (key === "model" && typeof value === "string") {
    role.model = value;
  }
  if (key === "prompt_file" && typeof value === "string") {
    role.promptFile = value;
  }
}

function upsertPersonaFromToml(
  personas: PersonaMetadata[],
  name: string,
  key: string,
  value: unknown,
  sourcePath: string
): void {
  const persona = upsertByName(personas, name, {
    id: `persona:config:${name}:${sourcePath}`,
    name,
    description: "",
    path: displayPath(sourcePath, ""),
    scope: "config",
    enabled: true,
    instructionsSource: sourcePath,
    source: "[subagents.personas]",
    redacted: true,
    conflicts: []
  });
  if (key === "description" && typeof value === "string") {
    persona.description = value;
  }
  if ((key === "instructions_file" || key === "instructions") && typeof value === "string") {
    persona.instructionsSource = key === "instructions_file" ? value : sourcePath;
  }
}

function pluginRoots(
  workspace: string,
  home: string,
  grokArgs: string[],
  warnings: string[]
): PluginRoot[] {
  const config = readPluginConfig(workspace, home, warnings);
  return [
    { path: join(workspace, ".grok", "plugins"), scope: "plugin" as const, source: "project plugins" },
    ...(home ? [
      { path: join(home, ".grok", "plugins"), scope: "plugin" as const, source: "user plugins" },
      { path: join(home, ".claude", "plugins"), scope: "plugin" as const, source: "Claude-compatible plugins" },
      { path: join(home, ".grok", "installed-plugins"), scope: "plugin" as const, source: "installed plugins" }
    ] : []),
    ...config.map((path) => ({ path, scope: "plugin" as const, source: "[plugins].paths" })),
    ...pluginDirsFromArgs(grokArgs).map((path) => ({ path, scope: "plugin" as const, source: "--plugin-dir" }))
  ].filter((root) => {
    const exists = existsSync(root.path);
    if (exists && !safeStat(root.path, warnings)?.isDirectory()) {
      warnings.push(`Plugin path is not a directory: ${displayPath(root.path, home)}`);
      return false;
    }
    return exists;
  });
}

function pluginDirectories(root: PluginRoot, warnings: string[]): string[] {
  if (looksLikePlugin(root.path)) {
    return [root.path];
  }
  return safeReadDir(root.path, warnings)
    .map((entry) => join(root.path, entry))
    .filter((path) => safeStat(path, warnings)?.isDirectory())
    .filter((path) => looksLikePlugin(path));
}

function readPluginConfig(workspace: string, home: string, warnings: string[]): string[] {
  return configPaths(workspace, home).flatMap((path) => {
    if (!existsSync(path)) {
      return [];
    }
    const text = safeReadText(path, warnings);
    if (text === null) {
      return [];
    }
    return pluginPathsFromToml(text, home);
  });
}

function pluginPathsFromToml(value: string, home: string): string[] {
  let inPlugins = false;
  const paths: string[] = [];
  for (const rawLine of value.split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) {
      continue;
    }
    const section = line.match(/^\[([^\]]+)]$/);
    if (section) {
      inPlugins = section[1] === "plugins";
      continue;
    }
    const assignment = splitTomlAssignment(line);
    if (inPlugins && assignment?.[0] === "paths") {
      const parsed = parseTomlValue(assignment[1]);
      if (Array.isArray(parsed)) {
        paths.push(...parsed.filter(isString).map((path) => normalizePath(path, home)));
      }
    }
  }
  return paths;
}

function pluginNameFromDirectory(path: string, warnings: string[]): string {
  for (const candidate of [
    join(path, ".codex-plugin", "plugin.json"),
    join(path, ".claude-plugin", "plugin.json"),
    join(path, "plugin.json"),
    join(path, "package.json")
  ]) {
    const json = safeReadJson(candidate, warnings);
    if (typeof json?.name === "string") {
      return json.name;
    }
  }
  return basename(path);
}

function looksLikePlugin(path: string): boolean {
  return [
    join(path, ".codex-plugin", "plugin.json"),
    join(path, ".claude-plugin", "plugin.json"),
    join(path, "plugin.json"),
    join(path, "package.json"),
    join(path, "skills"),
    join(path, "agents")
  ].some((candidate) => existsSync(candidate));
}

function parseFrontmatterFile(path: string, warnings: string[]): FrontmatterDocument {
  const text = safeReadText(path, warnings) ?? "";
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {} };
  }
  return {
    frontmatter: parseFrontmatter(match[1])
  };
}

function parseFrontmatter(value: string): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  const lines = value.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const assignment = lines[index].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!assignment) {
      continue;
    }
    const key = assignment[1];
    const raw = assignment[2];
    if (raw === ">" || raw === "|") {
      const block: string[] = [];
      while (lines[index + 1]?.startsWith(" ")) {
        index += 1;
        block.push(lines[index].trim());
      }
      record[key] = block.join(" ").trim();
      continue;
    }
    if (raw === "") {
      const list: string[] = [];
      while (lines[index + 1]?.trim().startsWith("- ")) {
        index += 1;
        list.push(lines[index].trim().slice(2).trim());
      }
      record[key] = list;
      continue;
    }
    record[key] = parseInlineValue(raw);
  }
  return record;
}

function parseInlineValue(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    return inner ? inner.split(",").map((entry) => stripQuotes(entry.trim())) : [];
  }
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  return stripQuotes(trimmed);
}

function stripQuotes(value: string): string {
  if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function safeReadJson(path: string, warnings: string[]): Record<string, unknown> | null {
  if (!existsSync(path)) {
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    warnings.push(`Could not parse JSON metadata: ${path}`);
    return null;
  }
}

function safeReadText(path: string, warnings: string[]): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    warnings.push(`Could not read ${path}.`);
    return null;
  }
}

function safeReadDir(path: string, warnings: string[]): string[] {
  try {
    return readdirSync(path);
  } catch {
    warnings.push(`Could not list directory: ${path}`);
    return [];
  }
}

function safeStat(path: string, warnings: string[]): ReturnType<typeof statSync> | null {
  try {
    return statSync(path);
  } catch {
    warnings.push(`Could not inspect path: ${path}`);
    return null;
  }
}

function isConfiguredIgnored(path: string, ignoredPaths: string[]): boolean {
  const resolved = resolve(path);
  return ignoredPaths.some((ignored) => resolved === resolve(ignored) || resolved.startsWith(`${resolve(ignored)}/`));
}

function isGitIgnored(path: string, repoRoot: string, warnings: string[]): boolean {
  const patterns = gitignorePatterns(repoRoot, warnings);
  const relativePath = relative(repoRoot, path).replace(/\\/g, "/");
  return patterns.some((pattern) => matchesGitignorePattern(relativePath, pattern));
}

function gitignorePatterns(repoRoot: string, warnings: string[]): string[] {
  const gitignore = join(repoRoot, ".gitignore");
  if (!existsSync(gitignore)) {
    return [];
  }
  const text = safeReadText(gitignore, warnings);
  return text === null
    ? []
    : text.split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && !line.startsWith("!"));
}

function matchesGitignorePattern(relativePath: string, pattern: string): boolean {
  const normalized = pattern.replace(/^\//, "").replace(/\/$/, "");
  if (!normalized) {
    return false;
  }
  if (normalized.includes("*")) {
    const regex = new RegExp(`^${normalized.split("*").map(escapeRegex).join(".*")}(?:/.*)?$`);
    return regex.test(relativePath);
  }
  return relativePath === normalized ||
    relativePath.startsWith(`${normalized}/`) ||
    relativePath.split("/").includes(normalized);
}

function markConflicts<T>(
  values: T[],
  key: (value: T) => string,
  update: (value: T, conflicts: string[]) => T
): T[] {
  const groups = new Map<string, T[]>();
  for (const value of values) {
    groups.set(key(value), [...(groups.get(key(value)) ?? []), value]);
  }
  return values.map((value) => update(value, (groups.get(key(value)) as T[])
    .filter((candidate) => candidate !== value)
    .map((candidate) => key(candidate))));
}

function upsertByName<T extends { name: string }>(values: T[], name: string, fallback: T): T {
  const existing = values.find((value) => value.name === name);
  if (existing) {
    return existing;
  }
  values.push(fallback);
  return fallback;
}

function builtInPersonaDescription(name: string): string {
  const descriptions: Record<string, string> = {
    implementer: "Pragmatic coder for implementation tasks.",
    reviewer: "Code reviewer that writes structured feedback.",
    researcher: "Investigator for broad research tasks.",
    "test-writer": "Test specialist for existing behavior.",
    "security-auditor": "Security reviewer for vulnerabilities.",
    "design-doc-writer": "Technical writer for design documents.",
    "design-doc-reviewer": "Reviewer for design documents."
  };
  return descriptions[name];
}

function skillId(scope: SkillScope, name: string, absolutePath: string): string {
  return `skill:${scope}:${name}:${Buffer.from(absolutePath).toString("base64url")}`;
}

function normalizePath(path: string, home: string): string {
  if (path.startsWith("~/") && home) {
    return join(home, path.slice(2));
  }
  return resolve(path);
}

function displayPath(path: string, home: string): string {
  return home && path.startsWith(home) ? `~${path.slice(home.length)}` : path;
}

function undisplayPath(path: string, home: string): string {
  return path.startsWith("~/") && home ? join(home, path.slice(2)) : path;
}

function redactDisplayText(value: string, home: string): string {
  return redactSecrets(home ? value.replaceAll(home, "~") : value);
}

function redactPreviewText(value: string, home: string, workspace: string): string {
  const homeRedacted = home ? value.replaceAll(home, "~") : value;
  const replaced = homeRedacted.replaceAll(workspace, "[workspace]");
  return redactSecrets(replaced);
}

function truncateUtf8(value: string, maxBytes: number): string {
  let bytes = 0;
  let output = "";
  for (const char of value) {
    const next = Buffer.byteLength(char, "utf8");
    if (bytes + next > maxBytes) {
      break;
    }
    output += char;
    bytes += next;
  }
  return output;
}

function arrayFromUnknown(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(isString);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function booleanValue(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function pluginDirsFromArgs(args: string[]): string[] {
  const dirs: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--plugin-dir" && args[index + 1]) {
      dirs.push(args[index + 1]);
      index += 1;
    }
  }
  return dirs;
}

function findRepoRoot(workspace: string): string {
  let current = resolve(workspace);
  while (true) {
    if (existsSync(join(current, ".git"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return resolve(workspace);
    }
    current = parent;
  }
}

function directoriesFromRoot(root: string, workspace: string): string[] {
  const resolvedRoot = resolve(root);
  const directories: string[] = [];
  let current = resolve(workspace);
  while (current !== resolvedRoot) {
    directories.unshift(current);
    current = dirname(current);
  }
  directories.unshift(resolvedRoot);
  return directories;
}

function stripTomlComment(value: string): string {
  let quoted = false;
  let quote = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if ((char === "\"" || char === "'") && (!quoted || quote === char)) {
      quoted = !quoted;
      quote = quoted ? char : "";
    }
    if (char === "#" && !quoted) {
      return value.slice(0, index);
    }
  }
  return value;
}

function splitTomlAssignment(value: string): [string, string] | null {
  const index = value.indexOf("=");
  return index < 0 ? null : [unquoteTomlKey(value.slice(0, index).trim()), value.slice(index + 1).trim()];
}

function splitTomlPath(value: string): string[] {
  return value.split(".").map((part) => unquoteTomlKey(part.trim()));
}

function unquoteTomlKey(value: string): string {
  return stripQuotes(value);
}

function parseTomlValue(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    return inner ? inner.split(",").map((entry) => parseTomlValue(entry.trim())) : [];
  }
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return stripQuotes(trimmed);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
