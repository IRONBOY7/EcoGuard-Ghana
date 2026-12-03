import { AuditLog } from "@/models/AuditLog";

export async function writeAudit(
  actorId: string,
  action: string,
  target: { type: string; id: string },
  metadata?: Record<string, unknown>,
): Promise<void> {
  await AuditLog.create({ actorId, action, target, metadata: metadata ?? null });
}
