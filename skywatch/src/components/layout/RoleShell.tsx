"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Ticker } from "@/components/motion/Ticker";
import type { Role } from "@/lib/types";

const NAV: Record<Role, { href: string; label: string }[]> = {
  admin: [
    { href: "/admin/fleet", label: "Fleet" },
    { href: "/admin/streams", label: "Streams" },
    { href: "/admin/people", label: "People" },
    { href: "/admin/access", label: "Access" },
    { href: "/admin/audit", label: "Audit" },
    { href: "/admin/health", label: "Health" },
  ],
  community: [
    { href: "/community/feed", label: "Live feed" },
    { href: "/community/alerts", label: "Alerts" },
    { href: "/community/reports", label: "Reports" },
  ],
  institution: [
    { href: "/institution/feeds", label: "Feeds" },
    { href: "/institution/incidents", label: "Incidents" },
    { href: "/institution/team", label: "Team" },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  community: "Community",
  institution: "Institution",
};

export function RoleShell({
  role,
  email,
  liveCount = 0,
  children,
}: {
  role: Role;
  email?: string;
  liveCount?: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app-shell" data-role={role}>
      <aside className="rail">
        <div className="brand">
          SKY<span>WATCH</span>
        </div>
        <div className="brand-sub">AERIAL OBSERVATORY / {ROLE_LABEL[role].toUpperCase()}</div>
        {NAV[role].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rail-link"
            data-active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
          >
            <span className="dot" />
            {item.label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <div className="mono muted" style={{ fontSize: 10, marginBottom: 8 }}>
          {email || "SIGNED IN"}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={logout} type="button">
          Sign out
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="row">
            <span className="badge badge-live">
              <span className="status-dot" data-live="true" />
              LIVE <Ticker value={String(liveCount).padStart(2, "0")} />
            </span>
            <span className="mono muted">SKYWATCH / {ROLE_LABEL[role].toUpperCase()}</span>
          </div>
          <div className="mono muted" suppressHydrationWarning>
            UTC {new Date().toISOString().slice(11, 19)}
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
