import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { assertCanViewStream, visibleStreamIds } from "@/lib/rbac";
import { serialize } from "@/lib/serialize";
import { snapshotSchema } from "@/lib/validators";
import { Snapshot } from "@/models/Snapshot";

export const runtime = "nodejs";

async function getHandler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  await connectDB();
  const ids = await visibleStreamIds(session);
  if (ids && ids.length === 0) return NextResponse.json({ snapshots: [] });

  const streamId = request.nextUrl.searchParams.get("streamId");
  const query: Record<string, unknown> = {};
  if (ids) query.streamId = { $in: ids };
  if (streamId && /^[a-fA-F0-9]{24}$/.test(streamId)) query.streamId = streamId;

  const snapshots = await Snapshot.find(query).sort({ createdAt: -1 }).limit(100).lean();
  return NextResponse.json({ snapshots: serialize(snapshots) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  const body = snapshotSchema.parse(await request.json().catch(() => ({})));
  await connectDB();
  await assertCanViewStream(session, body.streamId);

  const snapshot = await Snapshot.create({
    streamId: body.streamId,
    userId: session.id,
    cloudinaryUrl: body.cloudinaryUrl,
    publicId: body.publicId,
    annotation: body.annotation || null,
  });

  return NextResponse.json({ snapshot: serialize(snapshot.toObject()) }, { status: 201 });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
