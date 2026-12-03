"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

export function Stagger({
  children,
  className,
  gap = 0.06,
}: {
  children: ReactNode[];
  className?: string;
  gap?: number;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className={className}>
      {children.map((child, index) => (
        <motion.div
          key={index}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0.1 : 0.3,
            delay: reduceMotion ? 0 : index * gap,
            ease: [0.2, 0.8, 0.2, 1],
          }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
}
