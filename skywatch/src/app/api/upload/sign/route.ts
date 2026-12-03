import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/auth";
import { signUpload } from "@/lib/cloudinary";
import { route } from "@/lib/errors";
import { uploadSchema } from "@/lib/validators";

export const runtime = "nodejs";

async function handler(request: NextRequest): Promise<NextResponse> {
  await requireSession();
  const body = uploadSchema.parse(await request.json().catch(() => ({})));
  return NextResponse.json(signUpload(body.kind, body.publicId));
}

export const POST = route(handler);
