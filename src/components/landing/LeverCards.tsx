"use client";

import { motion } from "motion/react";
import type { LeverExample } from "@/content/examples";
import { formatUsd } from "@/engine/money";
import { LEVER_COLORS } from "../results/LeverChart";

export function LeverCards({ examples }: { examples: LeverExample[] }) {
  return (
    <div className="flex flex-col gap-4">
      {examples.map((ex) => {
        const pct = Math.round((1 - ex.afterMicros / ex.beforeMicros) * 100);
        return (
          <motion.article
            key={ex.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[8px] border border-line bg-surface p-5 shadow-soft sm:p-6"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: LEVER_COLORS[ex.key] }}
              />
              <h3 className="font-semibold text-ink">{ex.title}</h3>
            </div>
            <p className="mt-2 max-w-[60ch] text-sm text-muted">{ex.body}</p>
            <div className="mt-4 rounded-[6px] bg-bg p-3 text-sm">
              <p className="text-xs text-muted">{ex.setup}</p>
              <p className="num mt-1 text-ink">
                {formatUsd(ex.beforeMicros, { cents: false })}/mo →{" "}
                <span className="font-semibold text-accent">
                  {formatUsd(ex.afterMicros, { cents: false })}/mo
                </span>{" "}
                <span className="text-muted">({pct}% less)</span>
              </p>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
