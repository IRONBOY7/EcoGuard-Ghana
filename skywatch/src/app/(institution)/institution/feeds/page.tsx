"use client";

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { DraggablePiP } from "@/components/player/DraggablePiP";
import { LivePlayer } from "@/components/player/LivePlayer";
import { apiFetch } from "@/lib/client-api";

interface Stream { _id: string; label: string; state: string }

export default function InstitutionFeedsPage() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [columns, setColumns] = useState(1);
  const [selected, setSelected] = useState<Stream | null>(null);
  const [pip, setPip] = useState<Stream | null>(null);
  const [error, setError] = useState("");
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    void apiFetch<{ streams: Stream[] }>("/api/streams")
      .then((data) => setStreams(data.streams))
      .catch((err: Error) => setError(err.message));
  }, []);

  const visible = streams.slice(0, columns);

  return (
    <LayoutGroup id="institution-grid">
      <div className="eyebrow">INSTITUTION / MULTI-FEED</div>
      <div className="spread" style={{ marginBottom: 22 }}>
        <div>
          <h1 className="page-title">Feeds</h1>
          <p className="muted">Select a tile to expand. Drag PiP for a second view.</p>
        </div>
        <div className="row">
          {[1, 2, 4].map((count) => (
            <button
              key={count}
              type="button"
              className={`btn btn-sm ${columns === count ? "btn-solid" : "btn-ghost"}`}
              onClick={() => setColumns(count)}
            >
              {count}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      <div
        className="feed-grid"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {visible.map((stream, index) => (
          <motion.button
            key={stream._id}
            type="button"
            layoutId={selected?._id === stream._id ? undefined : `feed-${stream._id}`}
            className="panel panel-tight"
            style={{ padding: 8, textAlign: "left", cursor: "pointer", color: "inherit" }}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : index * 0.06 }}
            onClick={() => setSelected(stream)}
          >
            <div className="spread" style={{ marginBottom: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>{stream.label}</span>
              <span className="badge badge-live"><span className="status-dot" data-live={stream.state === "live"} />REC</span>
            </div>
            <LivePlayer streamId={stream._id} label={stream.label} compact />
          </motion.button>
        ))}
      </div>
      {streams.length === 0 && <p className="muted">No feeds assigned to your institution.</p>}

      <AnimatePresence>
        {selected && (
          <>
            <motion.div
              style={{ position: "fixed", inset: 0, background: "rgba(5,7,6,.88)", zIndex: 45 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
            />
            <motion.div
              layoutId={`feed-${selected._id}`}
              className="panel"
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              style={{ position: "fixed", inset: "4vh 4vw", zIndex: 46, overflow: "auto" }}
            >
              <div className="spread" style={{ marginBottom: 14 }}>
                <div>
                  <div className="eyebrow">FULLSCREEN / {selected.label}</div>
                  <h2 className="page-title" style={{ fontSize: 30 }}>{selected.label}</h2>
                </div>
                <div className="row">
                  <button
                    className="btn btn-sm"
                    type="button"
                    onClick={() => {
                      const other = streams.find((stream) => stream._id !== selected._id);
                      if (other) setPip(other);
                    }}
                  >
                    PiP
                  </button>
                  <button className="btn btn-sm btn-ghost" type="button" onClick={() => setSelected(null)}>Exit</button>
                </div>
              </div>
              <LivePlayer streamId={selected._id} label={selected.label} showSnapshot showTelemetryPanel />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {pip && <DraggablePiP streamId={pip._id} label={pip.label} onClose={() => setPip(null)} />}
    </LayoutGroup>
  );
}
