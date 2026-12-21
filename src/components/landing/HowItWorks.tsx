"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { COPY } from "@/content/landing";

/** Steps light up as the section scrolls past; a thin line fills alongside. */
export function HowItWorks() {
  const ref = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.4"] });

  return (
    <div className="relative grid gap-8 sm:grid-cols-[2px_1fr] sm:gap-10">
      <div className="hidden overflow-hidden rounded-full bg-line sm:block" aria-hidden>
        <motion.div
          className="h-full w-full origin-top bg-accent"
          style={{ scaleY: reduced ? 1 : scrollYProgress }}
        />
      </div>
      <ol ref={ref} className="flex flex-col gap-10">
        {COPY.howItWorks.map((step, i) => (
          <Step
            key={step.title}
            index={i}
            total={COPY.howItWorks.length}
            progress={scrollYProgress}
            reduced={!!reduced}
            {...step}
          />
        ))}
      </ol>
    </div>
  );
}

function Step({
  index,
  total,
  progress,
  reduced,
  title,
  body,
}: {
  index: number;
  total: number;
  progress: MotionValue<number>;
  reduced: boolean;
  title: string;
  body: string;
}) {
  const at = index / total;
  const color = useTransform(progress, [at, at + 0.15], ["var(--muted)", "var(--text)"]);
  return (
    <li className="grid grid-cols-[3rem_1fr] gap-4">
      <motion.span
        className="num font-serif text-4xl leading-none"
        style={{ color: reduced ? "var(--text)" : color }}
      >
        {String(index + 1).padStart(2, "0")}
      </motion.span>
      <div>
        <motion.h3
          className="text-lg font-semibold"
          style={{ color: reduced ? "var(--text)" : color }}
        >
          {title}
        </motion.h3>
        <p className="mt-1 max-w-[55ch] text-muted">{body}</p>
      </div>
    </li>
  );
}
