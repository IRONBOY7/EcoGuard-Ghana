import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { route } from "@/lib/errors";

export const runtime = "nodejs";

async function handler(): Promise<NextResponse> {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

export const POST = route(handler);
