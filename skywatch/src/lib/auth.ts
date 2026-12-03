import { cookies } from "next/headers";
import { ApiError } from "@/lib/errors";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session-token";
import type { Role, SessionUser } from "@/lib/types";

export { SESSION_COOKIE, signSessionToken, verifySessionToken };

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue");
  if (session.status === "suspended") throw new ApiError(403, "SUSPENDED", "Account suspended");
  return session;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const session = await requireSession();
  if (!roles.includes(session.role)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource");
  }
  if (session.status !== "active") {
    throw new ApiError(403, "PENDING_APPROVAL", "Account awaiting approval");
  }
  return session;
}
