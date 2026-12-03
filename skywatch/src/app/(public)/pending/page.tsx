"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";
import type { SessionUser } from "@/lib/types";

export default function PendingPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    void apiFetch<{ user: SessionUser | null }>("/api/me")
      .then((data) => {
        if (!data.user) router.replace("/login");
        else if (data.user.status === "active") router.replace(`/${data.user.role}`);
        else setUser(data.user);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  return (
    <div className="app-shell" data-role={user?.role || "admin"} style={{ display: "grid", placeItems: "center", padding: 24 }}>
      <div className="panel" style={{ width: "min(520px, 100%)", textAlign: "center", position: "relative", zIndex: 1 }}>
        <div className="radar" style={{ margin: "0 auto 24px" }} aria-hidden="true" />
        <div className="eyebrow">
          {user?.status === "suspended" ? "ACCESS SUSPENDED" : "ACCESS PENDING"}
        </div>
        <h1 className="page-title" style={{ fontSize: 40 }}>
          {user?.status === "suspended" ? "Standing by" : "Awaiting approval"}
        </h1>
        <p className="muted">
          {user?.status === "suspended"
            ? "Your account has been suspended by an Admin. Contact your organisation lead."
            : "Your account is registered. An Admin must approve it and assign your organisation before feeds appear."}
        </p>
        <p className="mono muted" style={{ fontSize: 11 }}>{user?.email || "—"}</p>
        <div className="row" style={{ justifyContent: "center", marginTop: 24 }}>
          <button className="btn" type="button" onClick={() => router.refresh()}>Refresh status</button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.push("/login");
            }}
          >
            Use another email
          </button>
        </div>
      </div>
    </div>
  );
}
