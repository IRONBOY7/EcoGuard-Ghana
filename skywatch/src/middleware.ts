import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

const rolePaths = ["/admin", "/community", "/institution"] as const;
type RolePath = (typeof rolePaths)[number];

function isRolePath(pathname: string): pathname is RolePath {
  return rolePaths.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (isRolePath(pathname)) {
    const expectedRole = pathname.split("/")[1];
    if (!session) {
      const login = new URL("/login", request.url);
      login.searchParams.set("role", expectedRole);
      return NextResponse.redirect(login);
    }
    if (session.status !== "active") {
      return NextResponse.redirect(new URL("/pending", request.url));
    }
    if (session.role !== expectedRole) {
      return NextResponse.redirect(new URL(`/${session.role}`, request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/login") {
    if (session?.status === "active") {
      return NextResponse.redirect(new URL(`/${session.role}`, request.url));
    }
    if (session) return NextResponse.redirect(new URL("/pending", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/verify",
    "/pending",
    "/admin/:path*",
    "/community/:path*",
    "/institution/:path*",
  ],
};
