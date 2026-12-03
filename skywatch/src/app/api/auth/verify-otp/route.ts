import { NextResponse, type NextRequest } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { compareOtpHash } from "@/lib/otp";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { verifyOtpSchema } from "@/lib/validators";
import { Otp } from "@/models/Otp";
import { User } from "@/models/User";
import type { SessionUser } from "@/lib/types";

export const runtime = "nodejs";

async function handler(request: NextRequest): Promise<NextResponse> {
  const body = verifyOtpSchema.parse(await request.json().catch(() => ({})));
  const email = body.email.toLowerCase();
  const ip = clientIp(request.headers);
  const windowSeconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 900);

  if (!rateLimit(`verify:email:${email}`, 10, windowSeconds).allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many verification attempts");
  }
  if (!rateLimit(`verify:ip:${ip}`, 40, windowSeconds).allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many verification attempts from this network");
  }

  await connectDB();
  const user = await User.findOne({ email });
  if (!user) throw new ApiError(401, "INVALID_OTP", "Invalid or expired code");

  const otp = await Otp.findOne({ email }).sort({ createdAt: -1 });
  if (!otp || otp.expiresAt.getTime() < Date.now()) {
    throw new ApiError(401, "OTP_EXPIRED", "Code expired — request a new one");
  }

  const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5);
  if (otp.attempts >= maxAttempts) {
    throw new ApiError(429, "TOO_MANY_ATTEMPTS", "Too many attempts — request a new code");
  }

  const pepper = process.env.OTP_PEPPER || "";
  if (!compareOtpHash(body.otp, otp.salt, otp.hash, pepper)) {
    otp.attempts += 1;
    await otp.save();
    throw new ApiError(401, "INVALID_OTP", `Invalid code. ${maxAttempts - otp.attempts} attempts left.`);
  }

  await Otp.deleteOne({ _id: otp._id });
  user.lastLoginAt = new Date();
  await user.save();

  const session: SessionUser = {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role as SessionUser["role"],
    status: user.status as SessionUser["status"],
    orgId: user.orgId ? String(user.orgId) : null,
  };
  await setSessionCookie(session);

  return NextResponse.json({ ok: true, role: session.role, status: session.status });
}

export const POST = route(handler);
