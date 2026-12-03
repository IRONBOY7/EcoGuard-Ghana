import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { droneSchema } from "@/lib/validators";
import { Drone } from "@/models/Drone";

export const runtime = "nodejs";

async function getHandler(): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const drones = await Drone.find().sort({ name: 1 }).lean();
  return NextResponse.json({ drones: serialize(drones) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = droneSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const drone = await Drone.create({
    name: body.name,
    model: body.model,
    status: body.status || "active",
    lastSeen: null,
    ingest: {
      mode: body.ingestMode,
      protocol: body.protocol,
      sourceLabel: body.sourceLabel || "laptop / fpv4win",
    },
    mavlink: {
      enabled: body.mavlinkEnabled || false,
      transport: body.mavlinkTransport || "udp",
      endpoint: body.mavlinkEndpoint || "",
      baud: body.mavlinkBaud || 57600,
    },
  });

  await writeAudit(admin.id, "drone.create", { type: "drone", id: String(drone._id) }, {
    ingestMode: body.ingestMode,
  });
  return NextResponse.json({ drone: serialize(drone.toObject()) }, { status: 201 });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
