"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";

/**
 * Fades and lifts a section into place, once, as it scrolls into view. Not for anything that is on
 * screen when the page opens. The stylesheet keeps the content visible for print, reduced motion
 * and browsers without JavaScript (`data-reveal`).
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  /** Seconds. Keep it small: 0.06 between neighbours. */
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <m.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      transition={reduced ? { duration: 0 } : { duration: 0.35, delay, ease: "easeOut" }}
    >
      {children}
    </m.div>
  );
}
