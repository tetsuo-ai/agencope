import type { McpServerConfig } from "../../server/acp/AcpTypes";

export interface DadState {
  available: boolean;
  installStatus: string;
  supervision: string;
  doctorChecks: Array<{
    id: string;
    status: "pass" | "warn" | "fail" | "unknown";
    summary: string;
  }>;
  commands: string[];
  modes: string[];
  runtimeData: Array<{
    label: string;
    value: string;
  }>;
  eventTraces: string[];
  loops: string[];
  watchdogs: string[];
  evidenceGates: string[];
  controls: {
    pause: "fail-closed" | "available";
    resume: "fail-closed" | "available";
    repair: "fail-closed" | "available";
    stop: "fail-closed" | "available";
  };
  safetyBoundaries: string[];
  validation: string[];
}

export const emptyMcpServers: McpServerConfig[] = [];

export const dadUnavailable: DadState = {
  available: false,
  installStatus: "not installed",
  supervision: "DAD plugin not detected. This optional panel stays inactive.",
  doctorChecks: [
    {
      id: "dad-plugin",
      status: "unknown",
      summary: "DAD plugin not detected."
    }
  ],
  commands: ["/dad", "/dad doctor", "/dad pause", "/dad resume", "/dad repair", "/dad stop"],
  modes: ["inactive"],
  runtimeData: [
    { label: "runtime data", value: "unavailable until DAD is installed" }
  ],
  eventTraces: [],
  loops: [],
  watchdogs: [],
  evidenceGates: [],
  controls: {
    pause: "fail-closed",
    resume: "fail-closed",
    repair: "fail-closed",
    stop: "fail-closed"
  },
  safetyBoundaries: [
    "AgentScope does not start DAD automatically.",
    "Browser controls remain fail-closed until a safe DAD runtime contract exists."
  ],
  validation: ["Install DAD and run /dad doctor before enabling supervision."]
};
