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

/** Step label in the order the engine applies levers. Switch and routing are alternatives. */
const STEP: Record<LeverExample["key"], string> = {
  switch: "Step 1 · model choice",
  route: "Step 1 · model choice (alternative)",
  caching: "Step 2",
  batch: "Step 3",
};

export function LeverCards({ examples }: { examples: LeverExample[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {examples.map((ex) => {
        const pct = Math.round((1 - ex.afterMicros / ex.beforeMicros) * 100);
        return (
          <motion.article
            key={ex.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col overflow-hidden rounded-[10px] border border-line bg-surface"
            style={{ borderTop: `3px solid ${LEVER_COLORS[ex.key]}` }}
          >
            <div className="lever-clip border-b border-line bg-film">
              <LoopVideo
                src={`/media/${CLIPS[ex.key].file}.mp4`}
                poster={`/media/${CLIPS[ex.key].file}.jpg`}
                label={CLIPS[ex.key].label}
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                {STEP[ex.key]}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ background: LEVER_COLORS[ex.key] }}
                />
                <h3 className="text-xl font-semibold text-ink">{ex.title}</h3>
              </div>
              <p className="mt-2 text-ink/80">{ex.body}</p>
              <div className="mt-auto pt-5">
                <div className="rounded-[10px] bg-bg p-4">
                  <p className="text-sm text-muted">{ex.setup}</p>
                  <p className="num mt-1 text-lg text-ink">
                    {formatUsd(ex.beforeMicros)}/mo →{" "}
                    <span className="font-semibold text-accent">
                      {formatUsd(ex.afterMicros)}/mo
                    </span>{" "}
                    <span className="text-muted">({pct}% less)</span>
                  </p>
                </div>
              </div>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
