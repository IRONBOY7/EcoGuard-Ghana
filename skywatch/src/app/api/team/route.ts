import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { serialize } from "@/lib/serialize";
import { User } from "@/models/User";

export const runtime = "nodejs";

const inviteSchema = z.object({ email: z.email().max(254), name: z.string().trim().min(1).max(80) });

async function getHandler(): Promise<NextResponse> {
  const session = await requireRole("institution", "admin");
  await connectDB();
  const orgId = session.orgId || session.id;
  const members = await User.find({ role: "institution", orgId })
    .select("email name status createdAt")
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ members: serialize(members) });
}

async function postHandler(request: NextRequest): Promise<NextResponse> {
  const session = await requireRole("institution", "admin");
  const body = inviteSchema.parse(await request.json().catch(() => ({})));
  await connectDB();

  const email = body.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, "ALREADY_EXISTS", "A user with this email already exists");

  const member = await User.create({
    email,
    name: body.name,
    role: "institution",
    status: "pending",
    orgId: session.orgId || session.id,
  });

  return NextResponse.json(
    { member: serialize({ id: String(member._id), email: member.email, name: member.name }) },
    { status: 201 },
  );
}

export const GET = route(getHandler);
export const POST = route(postHandler);
