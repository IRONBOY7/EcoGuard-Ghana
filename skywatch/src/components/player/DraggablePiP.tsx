"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRef, useState } from "react";
import { LivePlayer } from "@/components/player/LivePlayer";

export function DraggablePiP({
  streamId,
  label,
  onClose,
}: {
  streamId: string;
  label: string;
  onClose: () => void;
}) {
  const boundsRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const nudge = (dx: number, dy: number) =>
    setOffset((current) => ({ x: current.x + dx, y: current.y + dy }));

  return (
    <div ref={boundsRef} style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 30 }}>
      <motion.div
        drag={!reduceMotion}
        dragMomentum={false}
        dragElastic={0.06}
        dragConstraints={boundsRef}
        animate={{ x: offset.x, y: offset.y }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        style={{ position: "absolute", right: 24, bottom: 24, width: 280, pointerEvents: "auto" }}
        className="panel panel-tight"
      >
        <div className="spread" style={{ marginBottom: 8 }}>
          <span className="eyebrow" style={{ margin: 0 }}>PiP / {label}</span>
          <div className="row" style={{ gap: 4 }}>
            <button className="btn btn-ghost btn-sm" type="button" aria-label="Move picture in picture left" onClick={() => nudge(-20, 0)}>←</button>
            <button className="btn btn-ghost btn-sm" type="button" aria-label="Move picture in picture up" onClick={() => nudge(0, -20)}>↑</button>
            <button className="btn btn-ghost btn-sm" type="button" aria-label="Move picture in picture down" onClick={() => nudge(0, 20)}>↓</button>
            <button className="btn btn-ghost btn-sm" type="button" aria-label="Move picture in picture right" onClick={() => nudge(20, 0)}>→</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={onClose}>×</button>
          </div>
        </div>
        <LivePlayer streamId={streamId} label={label} compact />
      </motion.div>
    </div>
  );
}
