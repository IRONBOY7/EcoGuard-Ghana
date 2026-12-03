"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Incident {
  _id: string;
  severity: string;
  note: string;
  status: string;
  createdAt: string;
}

export default function ReportsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const data = await apiFetch<{ incidents: Incident[] }>("/api/incidents");
    setIncidents(data.incidents);
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function close(id: string) {
    try {
      await apiFetch(`/api/incidents/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "closed" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div>
      <div className="eyebrow">COMMUNITY / REPORTS</div>
      <div className="spread" style={{ marginBottom: 24 }}>
        <h1 className="page-title">My reports</h1>
        <Link className="btn btn-ghost" href="/community/feed">← Live feed</Link>
      </div>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
      <div className="grid grid-cards">
        {incidents.map((item, index) => (
          <motion.div
            key={item._id}
            className="panel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <div className="spread">
              <span className="severity" data-level={item.severity}>{item.severity.toUpperCase()}</span>
              <span className="badge">{item.status.toUpperCase()}</span>
            </div>
            <p>{item.note}</p>
            <div className="mono muted" style={{ fontSize: 10 }}>{new Date(item.createdAt).toISOString()}</div>
            {item.status !== "closed" && (
              <button className="btn btn-sm" type="button" onClick={() => void close(item._id)}>Close report</button>
            )}
          </motion.div>
        ))}
        {incidents.length === 0 && <p className="muted">You have not submitted reports yet.</p>}
      </div>
    </div>
  );
}
