export const ROLES = ["admin", "institution", "community"] as const;
export type Role = (typeof ROLES)[number];

export const STATUSES = ["pending", "active", "suspended"] as const;
export type UserStatus = (typeof STATUSES)[number];

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  orgId: string | null;
}

export interface Telemetry {
  latencyMs?: number;
  bitrateKbps?: number;
  batteryPct?: number;
  lat?: number;
  lon?: number;
  altM?: number;
  headingDeg?: number;
  groundSpeed?: number;
  updatedAt?: string;
}
