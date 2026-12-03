import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { streamSchema } from "@/lib/validators";
import { Drone } from "@/models/Drone";
import { Stream } from "@/models/Stream";

export const runtime = "nodejs";

async function getHandler(): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const streams = await Stream.find().sort({ label: 1 }).lean();
  return NextResponse.json({ streams: serialize(streams) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = streamSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const drone = await Drone.exists({ _id: body.droneId });
  if (!drone) throw new ApiError(400, "INVALID_DRONE", "Drone not found");

  const stream = await Stream.create({
    droneId: body.droneId,
    path: body.path,
    label: body.label,
    state: body.state || "offline",
    visibility: body.visibility || "assigned",
  });

  await writeAudit(admin.id, "stream.create", { type: "stream", id: String(stream._id) }, {
    path: body.path,
  });
  return NextResponse.json({ stream: serialize(stream.toObject()) }, { status: 201 });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
