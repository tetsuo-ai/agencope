import { readFileSync } from "node:fs";
import type {
  AcpConnectionMetadata,
  AgenCopeBuildMode,
  AgenCopeReleaseMetadata
} from "../src/lib/events";
import { AGENCOPE_RELEASE_SCHEMA_VERSION } from "../src/lib/events";
import type { AgenCopeConfig } from "./config";

interface PackageMetadata {
  version: string;
}

const packageMetadata = JSON.parse(
  readFileSync("package.json", "utf8")
) as PackageMetadata;

export function agenCopePackageVersion(): string {
  return packageMetadata.version;
}

export function buildModeFromEnv(env: NodeJS.ProcessEnv = process.env): AgenCopeBuildMode {
  if (env.NODE_ENV === "production") {
    return "production";
  }
  if (env.NODE_ENV === "test") {
    return "test";
  }
  return "development";
}

export function createReleaseMetadata(
  config: AgenCopeConfig,
  acp: AcpConnectionMetadata | null,
  env: NodeJS.ProcessEnv = process.env
): AgenCopeReleaseMetadata {
  return {
    schemaVersion: AGENCOPE_RELEASE_SCHEMA_VERSION,
    name: "AgenCope",
    version: agenCopePackageVersion(),
    buildMode: buildModeFromEnv(env),
    debugRaw: config.debugRaw,
    acpProtocolVersion: acp?.protocolVersion ?? null,
    grokVersion: acp?.serverInfo.version ?? null
  };
}
