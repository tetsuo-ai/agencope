import type { ToolRisk } from "./events";

export const AGENTSCOPE_SECURITY_SCHEMA_VERSION = 1;
export const AGENTSCOPE_HTTP_JSON_LIMIT_BYTES = 128 * 1024;
export const AGENTSCOPE_WS_MESSAGE_LIMIT_BYTES = 128 * 1024;
export const AGENTSCOPE_WS_MAX_PAYLOAD_BYTES = 512 * 1024;
export const AGENTSCOPE_REPLAY_IMPORT_MAX_BYTES = 512 * 1024;

export type SafetyAuditAction =
  | "permission_decision"
  | "session_load"
  | "replay_import"
  | "export"
  | "memory_action"
  | "hook_plugin_action"
  | "mcp_action"
  | "headless_command"
  | "config_action"
  | "skill_subagent_action"
  | "session_action"
  | "browser_state_reset"
  | "local_state_clear_history"
  | "local_state_delete";

export type SafetyAuditStatus =
  | "requested"
  | "approved"
  | "denied"
  | "blocked"
  | "copied"
  | "validated"
  | "deleted"
  | "failed";

export interface SecurityHeaders {
  "Content-Security-Policy": string;
  "Cross-Origin-Opener-Policy": string;
  "Permissions-Policy": string;
  "Referrer-Policy": string;
  "X-Content-Type-Options": string;
}

export const AGENTSCOPE_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'"
].join("; ");

export function securityHeaders(): SecurityHeaders {
  return {
    "Content-Security-Policy": AGENTSCOPE_CONTENT_SECURITY_POLICY,
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff"
  };
}

export function encodedBytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function safetyAuditRisk(action: SafetyAuditAction): ToolRisk {
  switch (action) {
    case "permission_decision":
    case "headless_command":
      return "execute";
    case "local_state_delete":
    case "local_state_clear_history":
    case "browser_state_reset":
    case "memory_action":
    case "hook_plugin_action":
    case "config_action":
    case "skill_subagent_action":
    case "session_action":
      return "write";
    case "mcp_action":
      return "network";
    case "session_load":
    case "replay_import":
    case "export":
      return "read";
  }
}
