import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { AuditLog } from "@/models/AuditLog";

export const runtime = "nodejs";

async function handler(): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const logs = await AuditLog.find().sort({ at: -1 }).limit(300).lean();
  return NextResponse.json({ logs: serialize(logs) });
}

export const GET = route(handler);
