"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Drone {
  _id: string;
  name: string;
  model: string;
  status: string;
  lastSeen?: string | null;
  ingest?: { mode?: string; protocol?: string; sourceLabel?: string };
  mavlink?: { enabled?: boolean; transport?: string; endpoint?: string };
}

export default function FleetPage() {
  const [drones, setDrones] = useState<Drone[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    model: "RunCam WiFiLink",
    ingestMode: "primary",
    protocol: "rtmp",
    sourceLabel: "laptop / fpv4win",
    mavlinkEnabled: false,
    mavlinkTransport: "udp",
    mavlinkEndpoint: "127.0.0.1:14550",
  });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const data = await apiFetch<{ drones: Drone[] }>("/api/admin/drones");
    setDrones(data.drones);
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function createDrone(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch("/api/admin/drones", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowForm(false);
      setForm({ ...form, name: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register drone");
    }
  }

  return (
    <div>
      <div className="eyebrow">ADMIN / FLEET</div>
      <div className="spread" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Fleet</h1>
          <p className="muted">Drones and their configured ingest sources.</p>
        </div>
        <button className="btn btn-solid" type="button" onClick={() => setShowForm((value) => !value)}>
          {showForm ? "Close" : "+ Register drone"}
        </button>
      </div>

      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      {showForm && (
        <motion.form
          className="panel"
          onSubmit={createDrone}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: 20 }}
        >
          <div className="eyebrow">NEW DRONE / INGEST CONFIGURATION</div>
          <div className="grid grid-cards">
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="model">Model</label>
              <input id="model" className="input" required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="mode">Ingest mode</label>
              <select id="mode" className="select" value={form.ingestMode} onChange={(e) => setForm({ ...form, ingestMode: e.target.value })}>
                <option value="primary">Primary — laptop / fpv4win</option>
                <option value="fallback">Fallback — capture card / FFmpeg</option>
                <option value="simulated">Simulated FFmpeg</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="protocol">Publish protocol</label>
              <select id="protocol" className="select" value={form.protocol} onChange={(e) => setForm({ ...form, protocol: e.target.value })}>
                {["rtmp", "rtsp", "srt", "whip"].map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="source">Source label</label>
              <input id="source" className="input" value={form.sourceLabel} onChange={(e) => setForm({ ...form, sourceLabel: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="mav">MAVLink input</label>
              <select id="mav" className="select" value={form.mavlinkTransport} onChange={(e) => setForm({ ...form, mavlinkTransport: e.target.value, mavlinkEnabled: e.target.value !== "none" })}>
                <option value="none">Disabled</option>
                <option value="udp">UDP</option>
                <option value="tcp">TCP</option>
                <option value="serial">Serial</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 18 }}>
            <button className="btn btn-solid" type="submit">Register drone</button>
          </div>
        </motion.form>
      )}

      <div className="grid grid-cards">
        {drones.map((drone, index) => (
          <motion.div
            key={drone._id}
            className="panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06 }}
          >
            <div className="spread">
              <div>
                <div className="eyebrow" style={{ marginBottom: 4 }}>DRONE / {drone.status.toUpperCase()}</div>
                <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 24 }}>{drone.name}</h3>
                <div className="mono muted">{drone.model}</div>
              </div>
              <span className="status-dot" data-live={drone.status === "active"} data-amber={drone.status === "maintenance"} />
            </div>
            <div className="mono muted" style={{ marginTop: 18, fontSize: 11 }}>
              INGEST {drone.ingest?.mode?.toUpperCase() || "—"} / {drone.ingest?.protocol?.toUpperCase() || "—"}
            </div>
            <div className="mono muted" style={{ fontSize: 11 }}>
              {drone.ingest?.sourceLabel || "—"}
            </div>
            <div className="mono muted" style={{ fontSize: 11 }}>
              MAVLINK {drone.mavlink?.enabled ? `${drone.mavlink.transport?.toUpperCase()} ${drone.mavlink.endpoint || ""}` : "OFF"}
            </div>
          </motion.div>
        ))}
      </div>
      {drones.length === 0 && <p className="muted">No drones registered yet.</p>}
    </div>
  );
}
