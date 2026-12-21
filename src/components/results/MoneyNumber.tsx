"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatUsd } from "@/engine/money";

interface MoneyNumberProps {
  micros: number;
  suffix?: string;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Counts up once when first seen, and from the old to the new value when inputs change.
 * The server HTML and screen readers always get the final value.
 */
export function MoneyNumber({ micros, suffix, className }: MoneyNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (!inView || reduced) return;
    const first = last.current === null;
    const controls = animate(last.current ?? 0, micros, {
      duration: first ? 0.9 : 0.4,
      ease: EASE,
      onUpdate: setShown,
    });
    last.current = micros;
    return () => controls.stop();
  }, [micros, inView, reduced]);

  // Before it's seen (and with reduced motion) show the real number, never a placeholder.
  const display = !inView || reduced ? micros : shown;
  return (
    <span ref={ref} className={`num inline-block ${className ?? ""}`}>
      <span aria-hidden>{formatUsd(display, { cents: false })}</span>
      <span className="sr-only">{formatUsd(micros, { cents: false })}</span>
      {suffix && <span className="ml-0.5 text-[0.45em] font-normal text-muted">{suffix}</span>}
    </span>
  );
}
