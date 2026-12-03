import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { visibleStreamIds } from "@/lib/rbac";
import { serialize } from "@/lib/serialize";
import { Stream } from "@/models/Stream";

export const runtime = "nodejs";

async function handler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  await connectDB();

  const ids = await visibleStreamIds(session);
  if (ids && ids.length === 0) return NextResponse.json({ streams: [] });

  const droneId = request.nextUrl.searchParams.get("droneId");
  const query: Record<string, unknown> = {};
  if (ids) query._id = { $in: ids };
  if (droneId && /^[a-fA-F0-9]{24}$/.test(droneId)) query.droneId = droneId;

  const streams = await Stream.find(query).sort({ label: 1 }).lean();
  return NextResponse.json({ streams: serialize(streams) });
}

export const GET = route(handler);
