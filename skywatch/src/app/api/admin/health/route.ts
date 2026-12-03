import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { dbHealthy } from "@/lib/db";
import { route } from "@/lib/errors";
import { mediamtxHealthy } from "@/lib/mediamtx";

export const runtime = "nodejs";

async function handler(): Promise<NextResponse> {
  await requireRole("admin");
  const [database, mediamtx] = await Promise.all([dbHealthy(), mediamtxHealthy()]);
  return NextResponse.json({
    database,
    mediamtx,
    ingestMode: process.env.INGEST_MODE || "simulated",
    publishProtocol: process.env.MEDIAMTX_PUBLISH_PROTOCOL || "rtmp",
    mavlinkEnabled: process.env.MAVLINK_ENABLED === "true",
  });
}

export const GET = route(handler);
