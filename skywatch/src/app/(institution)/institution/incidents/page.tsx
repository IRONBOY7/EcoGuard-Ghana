"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";
import { SEVERITIES, type Severity } from "@/lib/types";

interface Stream { _id: string; label: string }
interface Incident {
  _id: string;
  severity: string;
  note: string;
  status: string;
  createdAt: string;
  snapshotId?: string | null;
}

export default function InstitutionIncidentsPage() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [streamId, setStreamId] = useState("");
  const [severity, setSeverity] = useState<Severity>("medium");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [s, i] = await Promise.all([
      apiFetch<{ streams: Stream[] }>("/api/streams"),
      apiFetch<{ incidents: Incident[] }>("/api/incidents"),
    ]);
    setStreams(s.streams);
    setIncidents(i.incidents);
    setStreamId((current) => current || s.streams[0]?._id || "");
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch("/api/incidents", {
        method: "POST",
        body: JSON.stringify({ streamId, severity, note }),
      });
      setNote("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log incident");
    }
  }

  async function update(item: Incident, status: "acknowledged" | "closed") {
    try {
      await apiFetch(`/api/incidents/${item._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="split">
      <section>
        <div className="eyebrow">INSTITUTION / INCIDENTS</div>
        <h1 className="page-title" style={{ fontSize: 36 }}>Incident log</h1>
        {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
        <form className="panel" onSubmit={create} style={{ marginTop: 18 }}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="stream">Feed</label>
            <select id="stream" className="select" required value={streamId} onChange={(e) => setStreamId(e.target.value)}>
              <option value="">Select feed</option>
              {streams.map((stream) => <option key={stream._id} value={stream._id}>{stream.label}</option>)}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 14 }}>
            <label>Severity</label>
            <div className="row wrap">
              {SEVERITIES.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`btn btn-sm ${severity === level ? "btn-solid" : "btn-ghost"}`}
                  onClick={() => setSeverity(level)}
                >
                  {level.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="note">Note</label>
            <textarea id="note" className="textarea" required value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button className="btn btn-solid" type="submit">Log incident</button>
        </form>
      </section>

      <section className="panel">
        <div className="eyebrow">TIMELINE</div>
        {incidents.map((item, index) => (
          <motion.div
            key={item._id}
            className="timeline-item"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(index * 0.04, 0.4) }}
          >
            <div className="mono muted">{new Date(item.createdAt).toISOString().slice(11, 16)}</div>
            <div>
              <div className="severity" data-level={item.severity}>{item.severity.toUpperCase()}</div>
              <div>{item.note}</div>
              {item.snapshotId && <div className="mono muted" style={{ fontSize: 10 }}>SNAPSHOT {item.snapshotId.slice(-6)}</div>}
            </div>
            <div className="row">
              <span className="badge">{item.status.toUpperCase()}</span>
              {item.status === "open" && <button className="btn btn-sm" type="button" onClick={() => void update(item, "acknowledged")}>Ack</button>}
              {item.status !== "closed" && <button className="btn btn-sm btn-ghost" type="button" onClick={() => void update(item, "closed")}>Close</button>}
            </div>
          </motion.div>
        ))}
        {incidents.length === 0 && <p className="muted">No incidents logged.</p>}
      </section>
    </div>
  );
}
