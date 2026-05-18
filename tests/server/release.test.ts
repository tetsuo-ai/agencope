import { describe, expect, it } from "vitest";
import {
  agentScopePackageVersion,
  buildModeFromEnv,
  createReleaseMetadata
} from "../../server/release";
import { AGENTSCOPE_RELEASE_SCHEMA_VERSION, type AcpConnectionMetadata } from "../../src/lib/events";
import { loadConfig } from "../../server/config";
import packageJson from "../../package.json";

describe("release metadata", () => {
  it("reads the package version", () => {
    expect(agentScopePackageVersion()).toBe(packageJson.version);
  });

  it("classifies build modes from NODE_ENV", () => {
    expect(buildModeFromEnv({ NODE_ENV: "production" })).toBe("production");
    expect(buildModeFromEnv({ NODE_ENV: "test" })).toBe("test");
    expect(buildModeFromEnv({ NODE_ENV: "development" })).toBe("development");
    expect(buildModeFromEnv({})).toBe("development");
  });

  it("creates UI and health release metadata from config and ACP negotiation", () => {
    const acp: AcpConnectionMetadata = {
      protocolVersion: "1",
      serverInfo: { name: "mock-grok-agent", version: "0.0.0" },
      capabilities: {},
      warnings: []
    };

    expect(createReleaseMetadata(loadConfig({ AGENTSCOPE_DEBUG_RAW: "1" }, process.cwd()), acp, { NODE_ENV: "test" })).toEqual({
      schemaVersion: AGENTSCOPE_RELEASE_SCHEMA_VERSION,
      name: "AgentScope",
      version: packageJson.version,
      buildMode: "test",
      debugRaw: true,
      acpProtocolVersion: "1",
      grokVersion: "0.0.0"
    });
    expect(createReleaseMetadata(loadConfig({}, process.cwd()), null, {})).toMatchObject({
      debugRaw: false,
      acpProtocolVersion: null,
      grokVersion: null
    });
  });
});
