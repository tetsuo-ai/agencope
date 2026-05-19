export const REAL_GROK_SMOKE_CHECKS = [
  "setup",
  "prompt",
  "permissionRequestHandling",
  "sessionLoad",
  "reconnect",
  "mcpStatus",
  "memoryDisabledEnabledState",
  "unsupportedRequestFailClosed"
] as const;

export type RealGrokSmokeCheck = typeof REAL_GROK_SMOKE_CHECKS[number];
