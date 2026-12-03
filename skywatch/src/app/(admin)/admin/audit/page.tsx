"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Log {
  _id: string;
  actorId: string;
  action: string;
  target: { type: string; id: string };
  at: string;
}

export default function AuditPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ logs: Log[] }>("/api/admin/audit")
      .then((data) => setLogs(data.logs))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="eyebrow">ADMIN / AUDIT</div>
      <h1 className="page-title" style={{ marginBottom: 24 }}>Audit log</h1>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
      <div className="panel">
        {logs.map((log, index) => (
          <motion.div
            key={log._id}
            className="timeline-item"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(index * 0.03, 0.4) }}
          >
            <div className="mono muted">{new Date(log.at).toISOString().slice(11, 19)}</div>
            <div>
              <div className="mono" style={{ color: "var(--accent)" }}>{log.action}</div>
              <div className="mono muted" style={{ fontSize: 10 }}>{log.target.type} / {log.target.id}</div>
            </div>
            <div className="mono muted" style={{ fontSize: 10 }}>{log.actorId}</div>
          </motion.div>
        ))}
        {logs.length === 0 && <p className="muted">No audit entries yet.</p>}
      </div>
    </div>
  );
}
