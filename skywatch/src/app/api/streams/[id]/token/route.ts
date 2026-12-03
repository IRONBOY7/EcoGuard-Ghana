import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { issuePlaybackToken } from "@/lib/mediamtx";
import { assertCanViewStream } from "@/lib/rbac";
import { objectIdSchema } from "@/lib/validators";
import { Stream } from "@/models/Stream";

export const runtime = "nodejs";

async function handler(_request: Request, context: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireSession();
  const { id } = await context.params;
  const streamId = objectIdSchema.parse(id);
  await connectDB();

  const stream = await Stream.findById(streamId).lean();
  if (!stream) throw new ApiError(404, "NOT_FOUND", "Stream not found");

  await assertCanViewStream(session, streamId);
  const grant = await issuePlaybackToken(String(stream.path), session.id);
  return NextResponse.json(grant);
}

export const POST = route(handler);
