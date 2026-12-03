import { NextResponse, type NextRequest } from "next/server";
import { verifyPlaybackToken } from "@/lib/mediamtx";
import { route } from "@/lib/errors";

export const runtime = "nodejs";

function basicCredentials(header: string): { user: string; password: string } | null {
  if (!header.startsWith("Basic ")) return null;
  try {
    const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    const [user, password] = decoded.split(":");
    return { user, password };
  } catch {
    return null;
  }
}

async function authorize(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl;
  const action = url.searchParams.get("action") || "read";
  const path = url.searchParams.get("path") || "";
  const authorization = request.headers.get("authorization") || "";
  const bearer = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const token = bearer || url.searchParams.get("token") || "";

  if (action === "publish") {
    const configuredToken = process.env.MEDIAMTX_PUBLISH_TOKEN || "";
    const credentials = basicCredentials(authorization);
    const userOk =
      credentials?.user === (process.env.MEDIAMTX_PUBLISH_USER || "publisher") &&
      credentials?.password === (process.env.MEDIAMTX_PUBLISH_PASSWORD || "");
    const allowed = Boolean(
      (configuredToken && token === configuredToken) ||
      (process.env.MEDIAMTX_PUBLISH_PASSWORD && userOk),
    );
    if (!allowed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ ok: true });
  }

  const valid = token ? await verifyPlaybackToken(token, path || undefined) : false;
  if (!valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true });
}

export const GET = route(authorize);
export const POST = route(authorize);
