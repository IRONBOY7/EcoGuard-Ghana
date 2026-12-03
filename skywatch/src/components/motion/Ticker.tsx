"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export function Ticker({ value, className }: { value: string | number; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <span className={className} style={{ display: "inline-block", position: "relative" }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.4, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
