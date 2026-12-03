"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Incident {
  _id: string;
  severity: string;
  note: string;
  status: string;
  createdAt: string;
}

export default function AlertsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ incidents: Incident[] }>("/api/incidents")
      .then((data) => setIncidents(data.incidents))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="eyebrow">COMMUNITY / ALERTS</div>
      <div className="spread" style={{ marginBottom: 24 }}>
        <h1 className="page-title">Alerts</h1>
        <Link className="btn btn-ghost" href="/community/feed">← Live feed</Link>
      </div>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
      <div className="panel">
        {incidents.map((item, index) => (
          <motion.div
            key={item._id}
            className="timeline-item"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(index * 0.05, 0.4) }}
          >
            <div className="mono muted">{new Date(item.createdAt).toISOString().slice(11, 16)}</div>
            <div>
              <div className="severity" data-level={item.severity}>{item.severity.toUpperCase()}</div>
              <div>{item.note}</div>
            </div>
            <div className="badge">{item.status.toUpperCase()}</div>
          </motion.div>
        ))}
        {incidents.length === 0 && <p className="muted">No alerts yet.</p>}
      </div>
    </div>
  );
}
