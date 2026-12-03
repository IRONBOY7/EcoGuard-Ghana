import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { droneSchema, objectIdSchema } from "@/lib/validators";
import { Drone } from "@/models/Drone";

export const runtime = "nodejs";

async function handler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const { id } = await context.params;
  const droneId = objectIdSchema.parse(id);
  const body = droneSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const drone = await Drone.findById(droneId);
  if (!drone) throw new ApiError(404, "NOT_FOUND", "Drone not found");

  drone.name = body.name;
  drone.set("model", body.model);
  if (body.status) drone.status = body.status;
  drone.ingest = {
    mode: body.ingestMode,
    protocol: body.protocol,
    sourceLabel: body.sourceLabel || drone.ingest?.sourceLabel || "laptop / fpv4win",
  };
  drone.mavlink = {
    enabled: body.mavlinkEnabled || false,
    transport: body.mavlinkTransport || "udp",
    endpoint: body.mavlinkEndpoint || "",
    baud: body.mavlinkBaud || 57600,
  };
  await drone.save();

  await writeAudit(admin.id, "drone.update", { type: "drone", id: droneId });
  return NextResponse.json({ drone: serialize(drone.toObject()) });
}

export const PATCH = route(handler);
