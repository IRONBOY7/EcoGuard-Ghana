import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { getMavlinkState } from "@/lib/mavlink";
import { assertCanViewStream } from "@/lib/rbac";
import { objectIdSchema } from "@/lib/validators";

export const runtime = "nodejs";

async function handler(request: NextRequest): Promise<NextResponse> {
  const session = await requireSession();
  const streamId = objectIdSchema.parse(request.nextUrl.searchParams.get("streamId"));
  await connectDB();
  await assertCanViewStream(session, streamId);
  return NextResponse.json({ telemetry: await getMavlinkState() });
}

export const GET = route(handler);
