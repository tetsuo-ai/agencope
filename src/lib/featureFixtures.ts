import type { McpServerConfig } from "../../server/acp/AcpTypes";

export interface DadState {
  available: boolean;
  supervision: string;
  loops: string[];
  watchdogs: string[];
  evidenceGates: string[];
}

export const emptyMcpServers: McpServerConfig[] = [];

export const dadUnavailable: DadState = {
  available: false,
  supervision: "DAD plugin not detected. This optional panel stays inactive.",
  loops: [],
  watchdogs: [],
  evidenceGates: []
};
