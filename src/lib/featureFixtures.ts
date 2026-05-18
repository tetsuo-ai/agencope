import type { McpServerConfig } from "../../server/acp/AcpTypes";

export interface MemoryItem {
  id: string;
  title: string;
  source: string;
  preview: string;
  redacted: boolean;
}

export interface PluginItem {
  id: string;
  name: string;
  trust: "trusted" | "untrusted" | "unknown";
  hooks: string[];
  skills: string[];
}

export interface DadState {
  available: boolean;
  supervision: string;
  loops: string[];
  watchdogs: string[];
  evidenceGates: string[];
}

export const emptyMcpServers: McpServerConfig[] = [];

export const memoryFixtures: MemoryItem[] = [
  {
    id: "memory-1",
    title: "Architecture decision",
    source: "mocked memory fixture",
    preview: "AgentScope stores normalized event contracts separately from UI panels.",
    redacted: false
  },
  {
    id: "memory-2",
    title: "Private setup note",
    source: "mocked memory fixture",
    preview: "[redacted] local credential-like value hidden from previews.",
    redacted: true
  }
];

export const pluginFixtures: PluginItem[] = [
  {
    id: "plugin-core",
    name: "Core Grok Build plugins",
    trust: "unknown",
    hooks: ["SessionStart", "PreToolUse", "PostToolUse"],
    skills: ["repo-review", "migration-plan"]
  }
];

export const dadUnavailable: DadState = {
  available: false,
  supervision: "DAD plugin not detected. This optional panel stays inactive.",
  loops: [],
  watchdogs: [],
  evidenceGates: []
};
