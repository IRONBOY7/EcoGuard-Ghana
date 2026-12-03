import { NextResponse } from "next/server";
import { dbHealthy } from "@/lib/db";
import { route } from "@/lib/errors";
import { mediamtxHealthy } from "@/lib/mediamtx";

export const runtime = "nodejs";

async function handler(): Promise<NextResponse> {
  const [database, media] = await Promise.all([dbHealthy(), mediamtxHealthy()]);
  const ok = database && media;
  return NextResponse.json(
    { ok, database, mediamtx: media, ingestMode: process.env.INGEST_MODE || "simulated" },
    { status: ok ? 200 : 503 },
  );
}

export const GET = route(handler);
