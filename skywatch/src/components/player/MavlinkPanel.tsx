"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";
import type { Telemetry } from "@/lib/types";

interface MavlinkState extends Telemetry {
  connected: boolean;
  heartbeat: boolean;
  packets: number;
}

export function MavlinkPanel({ streamId }: { streamId: string }) {
  const [state, setState] = useState<MavlinkState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = await apiFetch<{ telemetry: MavlinkState }>(
          `/api/telemetry?streamId=${streamId}`,
        );
        if (!cancelled) setState(data.telemetry);
      } catch {
        if (!cancelled) setState(null);
      }
    };
    void load();
    const interval = setInterval(() => void load(), 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [streamId]);

  if (!state?.connected || state.lat === undefined || state.lon === undefined) return null;

  const x = Math.max(8, Math.min(92, ((state.lon + 180) / 360) * 100));
  const y = Math.max(8, Math.min(92, ((90 - state.lat) / 180) * 100));

  return (
    <div
      className="panel panel-tight"
      style={{ position: "absolute", right: 18, bottom: 58, zIndex: 5, width: 190, padding: 10 }}
    >
      <div className="spread" style={{ marginBottom: 8 }}>
        <span className="eyebrow" style={{ margin: 0 }}>MAVLINK</span>
        <span className={`badge ${state.updatedAt ? "badge-accent" : ""}`}>
          {state.updatedAt ? "LIVE" : "STALE"}
        </span>
      </div>
      <svg viewBox="0 0 100 100" width="100%" height="86" aria-label="Drone position map">
        <rect x="0" y="0" width="100" height="100" fill="#0a0e0d" stroke="#24302b" />
        {[25, 50, 75].map((v) => (
          <g key={v} stroke="#24302b" strokeWidth="0.4">
            <line x1={v} y1="0" x2={v} y2="100" />
            <line x1="0" y1={v} x2="100" y2={v} />
          </g>
        ))}
        <circle cx={x} cy={y} r="5" fill="none" stroke="#ffb020" strokeWidth="0.8" opacity="0.6" />
        <circle cx={x} cy={y} r="1.8" fill="#ffb020" />
      </svg>
      <div className="mono muted" style={{ fontSize: 10, marginTop: 8 }}>
        {state.lat.toFixed(4)} / {state.lon.toFixed(4)}
      </div>
      <div className="mono" style={{ fontSize: 10 }}>
        ALT {state.altM?.toFixed(0) ?? "—"}m · HDG {state.headingDeg?.toFixed(0) ?? "—"}° · BAT {state.batteryPct ?? "—"}%
      </div>
    </div>
  );
}
