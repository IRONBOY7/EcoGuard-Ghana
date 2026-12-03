import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { accessSchema } from "@/lib/validators";
import { Community } from "@/models/Community";
import { FeedAccess } from "@/models/FeedAccess";
import { Institution } from "@/models/Institution";
import { Stream } from "@/models/Stream";
import { User } from "@/models/User";

export const runtime = "nodejs";

async function subjectExists(subjectType: string, subjectId: string): Promise<boolean> {
  if (subjectType === "institution") return Boolean(await Institution.exists({ _id: subjectId }));
  if (subjectType === "community") return Boolean(await Community.exists({ _id: subjectId }));
  return Boolean(await User.exists({ _id: subjectId }));
}

async function getHandler(): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const grants = await FeedAccess.find().sort({ createdAt: -1 }).lean();
  return NextResponse.json({ grants: serialize(grants) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = accessSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  if (!(await Stream.exists({ _id: body.streamId }))) {
    throw new ApiError(400, "INVALID_STREAM", "Stream not found");
  }
  if (!(await subjectExists(body.subjectType, body.subjectId))) {
    throw new ApiError(400, "INVALID_SUBJECT", "Subject not found");
  }

  const grant = await FeedAccess.findOneAndUpdate(
    { streamId: body.streamId, subjectType: body.subjectType, subjectId: body.subjectId },
    { $setOnInsert: { grantedBy: admin.id } },
    { upsert: true, new: true },
  ).lean();

  await writeAudit(admin.id, "access.grant", { type: "stream", id: body.streamId }, {
    subjectType: body.subjectType,
    subjectId: body.subjectId,
  });
  return NextResponse.json({ grant: serialize(grant) }, { status: 201 });
}

async function deleteHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = accessSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  await FeedAccess.deleteOne({
    streamId: body.streamId,
    subjectType: body.subjectType,
    subjectId: body.subjectId,
  });

  await writeAudit(admin.id, "access.revoke", { type: "stream", id: body.streamId }, {
    subjectType: body.subjectType,
    subjectId: body.subjectId,
  });
  return NextResponse.json({ ok: true });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
export const DELETE = route(deleteHandler);
