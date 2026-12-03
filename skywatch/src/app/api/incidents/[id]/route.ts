import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { objectIdSchema } from "@/lib/validators";
import { z } from "zod";
import { Incident } from "@/models/Incident";

export const runtime = "nodejs";

const patchSchema = z.object({ status: z.enum(["open", "acknowledged", "closed"]) });

async function handler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireSession();
  const { id } = await context.params;
  const incidentId = objectIdSchema.parse(id);
  const body = patchSchema.parse(await request.json().catch(() => ({})));

  await connectDB();
  const incident = await Incident.findById(incidentId);
  if (!incident) throw new ApiError(404, "NOT_FOUND", "Incident not found");

  if (session.role === "community" && String(incident.reporterId) !== session.id) {
    throw new ApiError(403, "FORBIDDEN", "You can only update your own reports");
  }

  incident.status = body.status;
  await incident.save();
  return NextResponse.json({ incident: serialize(incident.toObject()) });
}

export const PATCH = route(handler);
