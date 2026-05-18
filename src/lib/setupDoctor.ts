export const AGENTSCOPE_DOCTOR_SCHEMA_VERSION = 1;

export type DoctorSeverity = "info" | "warning" | "error";

export interface DoctorRemediation {
  label: string;
  command?: string;
  docs?: string;
}

export interface DoctorCheck {
  id: string;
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
