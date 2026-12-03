"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Health {
  database: boolean;
  mediamtx: boolean;
  ingestMode: string;
  publishProtocol: string;
  mavlinkEnabled: boolean;
}

export default function HealthPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<Health>("/api/admin/health")
      .then(setHealth)
      .catch((err: Error) => setError(err.message));
  }, []);

  const rows = health
    ? [
        ["MongoDB", health.database],
        ["MediaMTX", health.mediamtx],
        ["Ingest mode", health.ingestMode],
        ["Publish protocol", health.publishProtocol],
        ["MAVLink overlay", health.mavlinkEnabled],
      ]
    : [];

  return (
    <div>
      <div className="eyebrow">ADMIN / SYSTEM HEALTH</div>
      <h1 className="page-title" style={{ marginBottom: 24 }}>System health</h1>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
      <div className="grid grid-cards">
        {rows.map(([label, value]) => (
          <div className="panel" key={String(label)}>
            <div className="eyebrow">{String(label)}</div>
            <div className="spread" style={{ marginTop: 14 }}>
              <span className="mono" style={{ fontSize: 18 }}>
                {typeof value === "boolean" ? (value ? "OK" : "DOWN") : String(value).toUpperCase()}
              </span>
              {typeof value === "boolean" && (
                <span className="status-dot" data-live={value} data-amber={!value} />
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mono muted" style={{ fontSize: 11, marginTop: 20 }}>
        Health reflects server configuration. Video bytes are never routed through the app.
      </p>
    </div>
  );
}
