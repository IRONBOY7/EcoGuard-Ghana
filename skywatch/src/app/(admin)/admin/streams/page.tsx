"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Drone { _id: string; name: string; ingest?: { sourceLabel?: string } }
interface Stream {
  _id: string;
  label: string;
  path: string;
  state: string;
  visibility: string;
  droneId: string;
}

export default function StreamsPage() {
  const [drones, setDrones] = useState<Drone[]>([]);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ droneId: "", path: "", label: "", visibility: "assigned" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [d, s] = await Promise.all([
      apiFetch<{ drones: Drone[] }>("/api/admin/drones"),
      apiFetch<{ streams: Stream[] }>("/api/admin/streams"),
    ]);
    setDrones(d.drones);
    setStreams(s.streams);
    setForm((current) => ({ ...current, droneId: current.droneId || d.drones[0]?._id || "" }));
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch("/api/admin/streams", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setForm({ droneId: drones[0]?._id || "", path: "", label: "", visibility: "assigned" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add stream");
    }
  }

  async function toggle(stream: Stream) {
    try {
      await apiFetch(`/api/admin/streams/${stream._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          droneId: stream.droneId,
          path: stream.path,
          label: stream.label,
          state: stream.state === "live" ? "offline" : "live",
          visibility: stream.visibility,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div>
      <div className="eyebrow">ADMIN / STREAMS</div>
      <div className="spread" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Streams</h1>
          <p className="muted">MediaMTX paths, states and visibility.</p>
        </div>
        <button className="btn btn-solid" type="button" onClick={() => setShowForm((value) => !value)}>
          {showForm ? "Close" : "+ Add stream"}
        </button>
      </div>

      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      {showForm && (
        <form className="panel" onSubmit={create} style={{ marginBottom: 20 }}>
          <div className="grid grid-cards">
            <div className="field">
              <label htmlFor="drone">Drone</label>
              <select id="drone" className="select" required value={form.droneId} onChange={(e) => setForm({ ...form, droneId: e.target.value })}>
                <option value="">Select drone</option>
                {drones.map((drone) => <option key={drone._id} value={drone._id}>{drone.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="label">Label</label>
              <input id="label" className="input" required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="path">MediaMTX path</label>
              <input id="path" className="input" required placeholder="north-ridge" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="visibility">Visibility</label>
              <select id="visibility" className="select" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="assigned">Assigned only</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
          <button className="btn btn-solid" type="submit" style={{ marginTop: 18 }}>Add stream</button>
        </form>
      )}

      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        <table className="data-table">
          <thead>
            <tr><th>Label</th><th>Path</th><th>State</th><th>Visibility</th><th /></tr>
          </thead>
          <tbody>
            {streams.map((stream, index) => (
              <motion.tr key={stream._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: index * 0.04 }}>
                <td>{stream.label}</td>
                <td className="mono muted">/{stream.path}</td>
                <td>
                  <span className="badge badge-live">
                    <span className="status-dot" data-live={stream.state === "live"} />
                    {stream.state.toUpperCase()}
                  </span>
                </td>
                <td className="mono muted">{stream.visibility.toUpperCase()}</td>
                <td><button className="btn btn-sm btn-ghost" type="button" onClick={() => void toggle(stream)}>Toggle state</button></td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {streams.length === 0 && <p className="muted">No streams yet.</p>}
    </div>
  );
}
