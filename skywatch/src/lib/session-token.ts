import { SignJWT, jwtVerify } from "jose";
import { requireEnv } from "@/lib/env";
import { ROLES, STATUSES, type Role, type SessionUser, type UserStatus } from "@/lib/types";

export const SESSION_COOKIE = "skywatch_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): Uint8Array {
  return new TextEncoder().encode(requireEnv("JWT_SECRET"));
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    orgId: user.orgId,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer("skywatch")
    .setAudience("skywatch-web")
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySessionToken(token?: string | null): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: "skywatch",
      audience: "skywatch-web",
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      !ROLES.includes(payload.role as Role) ||
      !STATUSES.includes(payload.status as UserStatus)
    ) {
      return null;
    }

    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role as Role,
      status: payload.status as UserStatus,
      orgId: typeof payload.orgId === "string" ? payload.orgId : null,
    };
  } catch {
    return null;
  }
}
