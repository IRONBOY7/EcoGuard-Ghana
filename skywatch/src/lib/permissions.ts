export type Role = "admin" | "institution" | "community";
export type UserStatus = "pending" | "active" | "suspended";

export interface AccessContext {
  role: Role;
  status: UserStatus;
  orgId: string | null;
}

export function canAccessSubject(
  context: AccessContext,
  subjectType: "institution" | "community" | "user",
  subjectId: string,
  viewerId: string,
): boolean {
  if (context.status !== "active") return false;
  if (context.role === "admin") return true;
  if (!context.orgId) return false;
  if (subjectType === "user") return subjectId === viewerId;
  return context.role === subjectType && subjectId === context.orgId;
}
