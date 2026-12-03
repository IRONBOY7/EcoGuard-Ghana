"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LivePlayer } from "@/components/player/LivePlayer";
import { apiFetch } from "@/lib/client-api";
import { SEVERITIES, type Severity } from "@/lib/types";

interface Stream { _id: string; label: string; state: string }
interface Snapshot { _id: string; cloudinaryUrl: string }

export default function CommunityFeedPage() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [selected, setSelected] = useState("");
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [severity, setSeverity] = useState<Severity>("medium");
  const [note, setNote] = useState("");
  const [snapshotId, setSnapshotId] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const reduceMotion = useReducedMotion();

  const loadSnapshots = useCallback(async (streamId: string) => {
    const data = await apiFetch<{ snapshots: Snapshot[] }>(`/api/snapshots?streamId=${streamId}`);
    setSnapshots(data.snapshots);
    setSnapshotId((current) => current || data.snapshots[0]?._id || "");
  }, []);

  useEffect(() => {
    void apiFetch<{ streams: Stream[] }>("/api/streams")
      .then((data) => {
        setStreams(data.streams);
        setSelected((current) => current || data.streams[0]?._id || "");
        if (data.streams[0]?._id) void loadSnapshots(data.streams[0]._id);
      })
      .catch((err: Error) => setError(err.message));
  }, [loadSnapshots]);

  useEffect(() => {
    if (selected) void loadSnapshots(selected).catch(() => undefined);
  }, [selected, loadSnapshots]);

  async function submitReport(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch("/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          streamId: selected,
          severity,
          note,
          ...(snapshotId ? { snapshotId } : {}),
        }),
      });
      setSaved(true);
      setNote("");
      setTimeout(() => {
        setSaved(false);
        setDrawer(false);
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report failed");
    }
  }

  const active = streams.find((stream) => stream._id === selected);

  return (
    <div data-role="community">
      <div className="eyebrow">COMMUNITY / LIVE FEED</div>
      <div className="spread" style={{ marginBottom: 22 }}>
        <div>
          <h1 className="page-title">Shared feeds</h1>
          <p className="muted">Watch what your community has been granted.</p>
        </div>
        <Link className="btn btn-ghost" href="/community/alerts">Alerts →</Link>
      </div>

      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      {active ? (
        <div className="feed-layout">
          <motion.div initial={{ opacity: 0, scale: 0.99 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.34 }}>
            <LivePlayer streamId={active._id} label={active.label} showSnapshot />
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn btn-solid" type="button" onClick={() => setDrawer(true)}>Report incident</button>
              <button className="btn btn-ghost" type="button" onClick={() => void loadSnapshots(active._id)}>Refresh snapshots</button>
              <span className="mono muted">{snapshots.length} snapshots</span>
            </div>
          </motion.div>

          <aside className="panel">
            <div className="eyebrow">FEED RAIL</div>
            {streams.map((stream, index) => (
              <motion.button
                key={stream._id}
                type="button"
                className="rail-link"
                data-active={stream._id === selected}
                onClick={() => setSelected(stream._id)}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.06 }}
                style={{ width: "100%", textAlign: "left" }}
              >
                <span className="status-dot" data-live={stream.state === "live"} />
                {stream.label}
              </motion.button>
            ))}
            {streams.length === 0 && <p className="muted">No feeds shared with your community yet.</p>}
            <div className="mono muted" style={{ fontSize: 10, marginTop: 20 }}>
              Snapshots are still images stored in Cloudinary. Video stays on MediaMTX.
            </div>
          </aside>
        </div>
      ) : (
        <div className="panel">
          <p className="muted">No live feeds assigned to your community. Ask an Admin for access.</p>
        </div>
      )}

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              style={{ position: "fixed", inset: 0, background: "rgba(5,7,6,.65)", zIndex: 40 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.form
              className="panel"
              onSubmit={submitReport}
              initial={reduceMotion ? { opacity: 0 } : { x: 420 }}
              animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { x: 420 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "min(420px, 100%)", zIndex: 41, borderRadius: 0 }}
            >
              <div className="eyebrow">COMMUNITY / REPORT</div>
              <h2 className="page-title" style={{ fontSize: 32 }}>Log an incident</h2>
              <div className="field" style={{ marginBottom: 16 }}>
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
                <label htmlFor="note">Observation</label>
                <textarea id="note" className="textarea" required value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you see?" />
              </div>
              <div className="field" style={{ marginBottom: 20 }}>
                <label htmlFor="snapshot">Attach snapshot</label>
                <select id="snapshot" className="select" value={snapshotId} onChange={(e) => setSnapshotId(e.target.value)}>
                  <option value="">No snapshot</option>
                  {snapshots.map((snapshot) => <option key={snapshot._id} value={snapshot._id}>{snapshot._id.slice(-6)}</option>)}
                </select>
              </div>
              <div className="row">
                <button className="btn btn-solid" type="submit" disabled={saved}>{saved ? "Saved" : "Submit report"}</button>
                <button className="btn btn-ghost" type="button" onClick={() => setDrawer(false)}>Cancel</button>
              </div>
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
