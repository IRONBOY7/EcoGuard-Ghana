import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { objectIdSchema } from "@/lib/validators";
import { User } from "@/models/User";

export const runtime = "nodejs";

const patchSchema = z.object({
  id: objectIdSchema,
  status: z.enum(["pending", "active", "suspended"]),
  orgId: objectIdSchema.optional(),
});

async function getHandler(request: NextRequest): Promise<NextResponse> {
  await requireRole("admin");
  await connectDB();
  const role = request.nextUrl.searchParams.get("role");
  const status = request.nextUrl.searchParams.get("status");
  const query: Record<string, unknown> = {};
  if (role && ["admin", "institution", "community"].includes(role)) query.role = role;
  if (status && ["pending", "active", "suspended"].includes(status)) query.status = status;

  const users = await User.find(query).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ users: serialize(users) });
}

async function patchHandler(request: NextRequest): Promise<NextResponse> {
  const admin = await requireRole("admin");
  const body = patchSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const user = await User.findById(body.id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found");
  if (user.role === "admin" && admin.id === body.id && body.status !== "active") {
    throw new ApiError(400, "CANNOT_SUSPEND_SELF", "You cannot suspend your own admin account");
  }

  user.status = body.status;
  if (body.orgId) user.set("orgId", body.orgId);
  await user.save();
  await writeAudit(admin.id, `user.${body.status}`, { type: "user", id: body.id }, {
    orgId: body.orgId,
  });
  return NextResponse.json({ user: serialize(user.toObject()) });
}

export const GET = route(getHandler);
export const PATCH = route(patchHandler);
