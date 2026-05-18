import { readFileSync } from "node:fs";
import type {
  AcpConnectionMetadata,
  AgentScopeBuildMode,
  AgentScopeReleaseMetadata
} from "../src/lib/events";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION } from "../src/lib/events";
import type { AgentScopeConfig } from "./config";

interface PackageMetadata {
  version: string;
}

const packageMetadata = JSON.parse(
  readFileSync("package.json", "utf8")
) as PackageMetadata;

export function agentScopePackageVersion(): string {
  return packageMetadata.version;
}

export function buildModeFromEnv(env: NodeJS.ProcessEnv = process.env): AgentScopeBuildMode {
  if (env.NODE_ENV === "production") {
    return "production";
  }
  if (env.NODE_ENV === "test") {
    return "test";
  }
  return "development";
}

export function createReleaseMetadata(
  config: AgentScopeConfig,
  acp: AcpConnectionMetadata | null,
  env: NodeJS.ProcessEnv = process.env
): AgentScopeReleaseMetadata {
  return {
    schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
    name: "AgentScope",
    version: agentScopePackageVersion(),
    buildMode: buildModeFromEnv(env),
    debugRaw: config.debugRaw,
    acpProtocolVersion: acp?.protocolVersion ?? null,
    grokVersion: acp?.serverInfo.version ?? null
  };
}
