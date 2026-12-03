import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { assertCanViewStream, visibleStreamIds } from "@/lib/rbac";
import { serialize } from "@/lib/serialize";
import { incidentSchema } from "@/lib/validators";
import { Incident } from "@/models/Incident";

export const runtime = "nodejs";

async function getHandler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  await connectDB();

  const ids = await visibleStreamIds(session);
  if (ids && ids.length === 0) return NextResponse.json({ incidents: [] });

  const streamId = request.nextUrl.searchParams.get("streamId");
  const query: Record<string, unknown> = {};
  if (ids) query.streamId = { $in: ids };
  if (streamId && /^[a-fA-F0-9]{24}$/.test(streamId)) query.streamId = streamId;
  if (session.role === "community") query.reporterId = session.id;

  const incidents = await Incident.find(query)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return NextResponse.json({ incidents: serialize(incidents) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  const body = incidentSchema.parse(await request.json().catch(() => ({})));
  await connectDB();
  await assertCanViewStream(session, body.streamId);

  const incident = await Incident.create({
    streamId: body.streamId,
    reporterId: session.id,
    severity: body.severity,
    note: body.note,
    snapshotId: body.snapshotId || null,
    status: body.status || "open",
  });

  return NextResponse.json({ incident: serialize(incident.toObject()) }, { status: 201 });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
