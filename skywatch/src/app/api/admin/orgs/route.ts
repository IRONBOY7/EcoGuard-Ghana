import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { objectIdSchema, orgSchema } from "@/lib/validators";
import { Community } from "@/models/Community";
import { Institution } from "@/models/Institution";

export const runtime = "nodejs";

const typeEnum = z.enum(["institution", "community"]);
const createSchema = orgSchema.extend({ type: typeEnum });
const patchSchema = z.object({
  type: typeEnum,
  id: objectIdSchema,
  status: z.enum(["pending", "active", "suspended"]),
});

function modelFor(type: z.infer<typeof typeEnum>) {
  return type === "institution" ? Institution : Community;
}

async function getHandler(request: NextRequest): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const type = typeEnum.parse(request.nextUrl.searchParams.get("type") || "institution");
  const orgs = await modelFor(type).find().sort({ name: 1 }).lean();
  return NextResponse.json({ orgs: serialize(orgs), type });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = createSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const org = await modelFor(body.type).create({
    name: body.name,
    status: body.status || "pending",
    logoUrl: null,
  });
  await writeAudit(admin.id, "org.create", { type: body.type, id: String(org._id) });
  return NextResponse.json({ org: serialize(org.toObject()) }, { status: 201 });
}

async function patchHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = patchSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const org = await modelFor(body.type).findById(body.id);
  if (!org) throw new ApiError(404, "NOT_FOUND", "Organisation not found");
  org.status = body.status;
  await org.save();
  await writeAudit(admin.id, `org.${body.status}`, { type: body.type, id: body.id });
  return NextResponse.json({ org: serialize(org.toObject()) });
}

export const GET = route(getHandler);
export const POST = route(postHandler);
export const PATCH = route(patchHandler);
