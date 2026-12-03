import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/errors";
import { generateOtp, generateSalt, hashOtp, otpExpiry } from "@/lib/otp";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendOtpEmail } from "@/lib/resend";
import { requestOtpSchema } from "@/lib/validators";
import { Otp } from "@/models/Otp";
import { User } from "@/models/User";

export const runtime = "nodejs";

async function handler(request: NextRequest): Promise<NextResponse> {
  const body = requestOtpSchema.parse(await request.json().catch(() => ({})));
  const email = body.email.toLowerCase();
  const ip = clientIp(request.headers);
  const windowSeconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 900);
  const emailLimit = Number(process.env.RATE_LIMIT_MAX_PER_EMAIL || 5);
  const ipLimit = Number(process.env.RATE_LIMIT_MAX_PER_IP || 20);

  if (!rateLimit(`otp:email:${email}`, emailLimit, windowSeconds).allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many requests for this email");
  }
  if (!rateLimit(`otp:ip:${ip}`, ipLimit, windowSeconds).allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many requests from this network");
  }

  await connectDB();

  const cooldownSeconds = Number(process.env.RESEND_COOLDOWN_SECONDS || 45);
  const latest = await Otp.findOne({ email }).sort({ createdAt: -1 }).lean();
  if (latest?.createdAt && Date.now() - latest.createdAt.getTime() < cooldownSeconds * 1000) {
    const retryAfter = Math.ceil(
      (cooldownSeconds * 1000 - (Date.now() - latest.createdAt.getTime())) / 1000,
    );
    throw new ApiError(429, "COOLDOWN", `Resend available in ${retryAfter}s`, { retryAfter });
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ email, name: email.split("@")[0], role: body.role, status: "pending" });
  }

  const code = generateOtp();
  const salt = generateSalt();
  const pepper = process.env.OTP_PEPPER || "";
  await Otp.deleteMany({ email });
  await Otp.create({
    email,
    salt,
    hash: hashOtp(code, salt, pepper),
    attempts: 0,
    expiresAt: otpExpiry(Number(process.env.OTP_TTL_MINUTES || 10)),
  });

  const delivery = await sendOtpEmail(email, code);
  return NextResponse.json({ ok: true, role: user.role, ...delivery });
}

export const POST = route(handler);
