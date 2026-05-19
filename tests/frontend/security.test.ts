import { describe, expect, it } from "vitest";
import {
  AGENTSCOPE_CONTENT_SECURITY_POLICY,
  AGENTSCOPE_HTTP_JSON_LIMIT_BYTES,
  AGENTSCOPE_REPLAY_IMPORT_MAX_BYTES,
  AGENTSCOPE_SECURITY_SCHEMA_VERSION,
  AGENTSCOPE_WS_MAX_PAYLOAD_BYTES,
  AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES,
  encodedBytes,
  safetyAuditRisk,
  securityHeaders,
  type SafetyAuditAction
} from "../../src/lib/security";

describe("security contract", () => {
  it("defines bounded schema and payload limits", () => {
    expect(AGENTSCOPE_SECURITY_SCHEMA_VERSION).toBe(1);
    expect(AGENTSCOPE_HTTP_JSON_LIMIT_BYTES).toBe(128 * 1024);
    expect(AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES).toBe(128 * 1024);
    expect(AGENTSCOPE_WS_MAX_PAYLOAD_BYTES).toBe(512 * 1024);
    expect(AGENTSCOPE_REPLAY_IMPORT_MAX_BYTES).toBe(512 * 1024);
    expect(encodedBytes("a")).toBe(1);
    expect(encodedBytes("ok")).toBe(2);
  });

  it("builds local browser hardening headers", () => {
    expect(securityHeaders()).toEqual({
      "Content-Security-Policy": AGENTSCOPE_CONTENT_SECURITY_POLICY,
      "Cross-Origin-Opener-Policy": "same-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff"
    });
    expect(AGENTSCOPE_CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(AGENTSCOPE_CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
    expect(AGENTSCOPE_CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
  });

  it("classifies safety audit actions conservatively", () => {
    const cases: Array<[SafetyAuditAction, string]> = [
      ["permission_decision", "execute"],
      ["headless_command", "execute"],
      ["local_state_delete", "write"],
      ["local_state_clear_history", "write"],
      ["browser_state_reset", "write"],
      ["memory_action", "write"],
      ["hook_plugin_action", "write"],
      ["config_action", "write"],
      ["skill_subagent_action", "write"],
      ["session_action", "write"],
      ["mcp_action", "network"],
      ["session_load", "read"],
      ["replay_import", "read"],
      ["export", "read"]
    ];

    for (const [action, risk] of cases) {
      expect(safetyAuditRisk(action)).toBe(risk);
    }
  });
});
