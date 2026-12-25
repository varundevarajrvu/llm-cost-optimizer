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
 * Counts up once when first seen (600ms at most, so a screenshot rarely catches it mid-way), and
 * from the old to the new value when inputs change. Skipped under reduced motion and under $100,
 * where a half-counted figure reads as a different answer. Screen readers
 * get the final value from a hidden copy; that copy can't be selected, so pasting the number
 * doesn't paste it twice.
 */
export function MoneyNumber({ micros, suffix, className }: MoneyNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const last = useRef<number | null>(null);

  const cents = Math.abs(micros) < 100_000_000;
  const instant = reduced || cents;

  useEffect(() => {
    if (!inView || instant) return;
    const first = last.current === null;
    const controls = animate(last.current ?? 0, micros, {
      duration: first ? 0.6 : 0.35,
      ease: EASE,
      onUpdate: setShown,
    });
    last.current = micros;
    return () => controls.stop();
  }, [micros, inView, instant]);

  // Before it's seen (and when not animating) show the real number, never a placeholder.
  const display = !inView || instant ? micros : shown;
  return (
    <span ref={ref} className={`num inline-block ${className ?? ""}`}>
      <span className="sr-only select-none">
        {formatUsd(micros, { cents })}
        {suffix}
      </span>
      <span aria-hidden>
        {formatUsd(display, { cents })}
        {suffix && <span className="ml-0.5 text-[0.45em] font-normal text-muted">{suffix}</span>}
      </span>
    </span>
  );
}
