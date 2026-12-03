import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { route } from "@/lib/errors";

export const runtime = "nodejs";

async function handler(): Promise<NextResponse> {
  return NextResponse.json({ user: await getSession() });
}

export const GET = route(handler);
