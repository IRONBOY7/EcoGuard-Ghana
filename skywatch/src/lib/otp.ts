import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export function generateOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function generateSalt(): string {
  return randomBytes(16).toString("hex");
}

export function hashOtp(code: string, salt: string, pepper = ""): string {
  return createHash("sha256").update(`${salt}:${code}:${pepper}`).digest("hex");
}

export function compareOtpHash(code: string, salt: string, expected: string, pepper = ""): boolean {
  const actual = hashOtp(code, salt, pepper);
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function otpExpiry(minutes: number): Date {
  return new Date(Date.now() + minutes * 60_000);
}
