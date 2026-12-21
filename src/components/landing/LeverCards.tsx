"use client";

import { motion } from "motion/react";
import type { LeverExample } from "@/content/examples";
import { formatUsd } from "@/engine/money";
import { LoopVideo } from "../media/LoopVideo";
import { LEVER_COLORS } from "../results/LeverChart";

const CLIPS: Record<LeverExample["key"], { file: string; label: string }> = {
  switch: {
    file: "lever-switch",
    label: "A large machine is swapped for a smaller tier-2 machine and the coin stack shrinks.",
  },
  caching: {
    file: "lever-caching",
    label: "A repeated system prompt is cached once and reused; the coin stack shrinks.",
  },
  batch: {
    file: "lever-batch",
    label: "Requests are packed into one overnight crate at half price.",
  },
  route: {
    file: "lever-route",
    label: "A sorter sends easy requests to a small machine and hard ones to the large machine.",
  },
};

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
            className="overflow-hidden rounded-[8px] border border-line bg-surface shadow-soft"
          >
            <div className="lever-clip border-b border-line bg-[#fafaf7]">
              <LoopVideo
                src={`/media/${CLIPS[ex.key].file}.mp4`}
                poster={`/media/${CLIPS[ex.key].file}.jpg`}
                label={CLIPS[ex.key].label}
              />
            </div>
            <div className="p-5 sm:p-6">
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
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
