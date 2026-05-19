export const AGENTSCOPE_DOCTOR_SCHEMA_VERSION = 1;

export const DOCTOR_BASE_CHECK_IDS = [
  "node-version",
  "npm-version",
  "npm-runtime",
  "package-install",
  "package-manager",
  "package-integrity",
  "node-engine",
  "filesystem-permissions",
  "workspace",
  "workspace-readable",
  "local-state-writable",
  "disk-space",
  "local-bind",
  "public-hostnames",
  "env-vars",
  "secret-config-values",
  "grok-command",
  "grok-binary",
  "grok-version",
  "grok-stdio-startup",
  "acp-compatibility",
  "grok-extension-methods",
  "grok-auth-presence",
  "grok-auth-freshness",
  "raw-debug",
  "yolo",
  "mcp-json",
  "envrc",
  "platform",
  "sandbox-availability",
  "browser-support",
  "playwright-install",
  "todo-source",
  "ci-runtime-parity"
] as const;

export const DOCTOR_PORT_CHECK_IDS = [
  "server-port",
  "vite-port"
] as const;

export const DOCTOR_CHECK_IDS = [
  ...DOCTOR_BASE_CHECK_IDS,
  ...DOCTOR_PORT_CHECK_IDS
] as const;

export type DoctorCheckId = (typeof DOCTOR_CHECK_IDS)[number];

export type DoctorSeverity = "info" | "warning" | "error";

export interface DoctorRemediation {
  label: string;
  command?: string;
  docs?: string;
}

export interface DoctorCheck {
  id: DoctorCheckId | (string & {});
  ok: boolean;
  severity: DoctorSeverity;
  message: string;
  remediation?: DoctorRemediation;
}

export interface DoctorReport {
  schemaVersion: typeof AGENTSCOPE_DOCTOR_SCHEMA_VERSION;
  ok: boolean;
  generatedAt: string;
  checks: DoctorCheck[];
}
