"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { RoleShell } from "@/components/layout/RoleShell";
import { apiFetch } from "@/lib/client-api";
import type { Role, SessionUser } from "@/lib/types";

interface StreamRecord {
  state?: string;
}

export function RoleFrame({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [liveCount, setLiveCount] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      apiFetch<{ user: SessionUser | null }>("/api/me"),
      apiFetch<{ streams: StreamRecord[] }>("/api/streams").catch(() => ({ streams: [] })),
    ])
      .then(([me, streams]) => {
        if (cancelled) return;
        if (!me.user || me.user.role !== role || me.user.status !== "active") {
          router.replace(me.user?.status === "pending" ? "/pending" : "/login");
          return;
        }
        setUser(me.user);
        setLiveCount(streams.streams.filter((stream) => stream.state === "live").length);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) router.replace("/login");
      });

    return () => {
      cancelled = true;
    };
  }, [role, router]);

  if (!ready) {
    return (
      <div
        className="app-shell"
        data-role={role}
        style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}
      >
        <div style={{ display: "grid", justifyItems: "center", gap: 18 }}>
          <div className="radar" aria-hidden="true" />
          <div className="mono muted" style={{ letterSpacing: "0.2em" }}>
            ACQUIRING SIGNAL…
          </div>
        </div>
      </div>
    );
  }

  return (
    <RoleShell role={role} email={user?.email} liveCount={liveCount}>
      {children}
    </RoleShell>
  );
}
