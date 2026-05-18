import type { McpServerConfig } from "../../server/acp/AcpTypes";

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
