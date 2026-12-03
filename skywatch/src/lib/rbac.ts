import { FeedAccess } from "@/models/FeedAccess";
import { Stream } from "@/models/Stream";
import { ApiError } from "@/lib/errors";
import { canAccessSubject } from "@/lib/permissions";
import type { SessionUser } from "@/lib/types";

export async function canViewStream(session: SessionUser, streamId: string): Promise<boolean> {
  if (session.status !== "active") return false;
  if (session.role === "admin") return true;
  if (!session.orgId) return false;
  if (!canAccessSubject(session, session.role, session.orgId, session.id)) return false;

  const stream = await Stream.findById(streamId).lean();
  if (!stream || stream.visibility === "private") return false;

  const grant = await FeedAccess.exists({
    streamId,
    subjectType: session.role,
    subjectId: session.orgId,
  });
  return Boolean(grant);
}

export async function assertCanViewStream(session: SessionUser, streamId: string): Promise<void> {
  if (!(await canViewStream(session, streamId))) {
    throw new ApiError(403, "FORBIDDEN", "Feed not available");
  }
}

export async function visibleStreamIds(session: SessionUser): Promise<string[] | null> {
  if (session.role === "admin") return null;
  if (!session.orgId) return [];
  const grants = await FeedAccess.find({
    subjectType: session.role,
    subjectId: session.orgId,
  }).select("streamId");
  return grants.map((grant) => String(grant.streamId));
}
