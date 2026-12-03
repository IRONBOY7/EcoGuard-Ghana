import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { streamSchema, objectIdSchema } from "@/lib/validators";
import { Stream } from "@/models/Stream";

export const runtime = "nodejs";

async function handler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const { id } = await context.params;
  const streamId = objectIdSchema.parse(id);
  const body = streamSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const stream = await Stream.findById(streamId);
  if (!stream) throw new ApiError(404, "NOT_FOUND", "Stream not found");

  stream.set("droneId", body.droneId);
  stream.path = body.path;
  stream.label = body.label;
  if (body.state) stream.state = body.state;
  if (body.visibility) stream.visibility = body.visibility;
  await stream.save();

  await writeAudit(admin.id, "stream.update", { type: "stream", id: streamId });
  return NextResponse.json({ stream: serialize(stream.toObject()) });
}

export const PATCH = route(handler);
