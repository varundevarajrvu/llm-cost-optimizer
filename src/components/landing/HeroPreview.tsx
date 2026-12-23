"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { MODELS } from "@/data/pricing";
import { formatUsd } from "@/engine/money";
import type { WorkloadResult } from "@/engine/types";
import { LEVER_COLORS } from "../results/LeverChart";
import { MoneyNumber } from "../results/MoneyNumber";

const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;
const LEVERS = ["switch", "route", "caching", "batch"] as const;

/** A real report, computed by the engine, standing in for an illustration. */
export function HeroPreview({
  result,
  media,
}: {
  result: WorkloadResult;
  /** Optional animation shown as the card's header strip. */
  media?: React.ReactNode;
}) {
  const { totals } = result;
  const saved = totals.monthlySavingsMicros || 1;
  return (
    <div className="overflow-hidden rounded-[10px] bg-surface text-ink shadow-[0_24px_48px_-24px_rgb(0_0_0/0.5)]">
      {/* The punchline sits at the top of the card so it’s above the fold on a laptop. */}
      <div className="flex items-end justify-between gap-4 px-6 pt-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            Example report · annual savings
          </p>
          <MoneyNumber
            micros={totals.annualSavingsMicros}
            className="mt-1 font-serif text-5xl leading-none text-accent"
          />
        </div>
        <p className="num pb-1 text-sm text-muted">
          {formatUsd(totals.currentMicros)} → {formatUsd(totals.optimisedMicros)}/mo
        </p>
      </div>
      {media && (
        <div className="mt-4 aspect-[2/1] overflow-hidden border-y border-line bg-film [&_img]:h-full [&_img]:object-cover [&_video]:h-full [&_video]:object-cover">
          {media}
        </div>
      )}
      {media && (
        <p className="px-6 pt-2 text-xs text-muted">
          The film uses 21 Dec prices; the numbers here are today’s.
        </p>
      )}
      <div className="px-6 pb-5">
        <ul className="flex flex-col divide-y divide-line">
          {result.lines.map((l) => (
            <li key={l.lineId} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{l.label}</span>
                <span className="num flex items-center gap-1.5 text-muted">
                  {formatUsd(l.stages.current)}
                  <ArrowRight size={14} aria-hidden />
                  <span className="font-semibold text-accent">
                    {formatUsd(l.stages.afterBatch)}
                  </span>
                  /mo
                </span>
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {nameOf(l.currentModelId)} → {nameOf(l.strategy.slices.at(-1)!.modelId)}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-line" aria-hidden>
          {LEVERS.map((k, i) =>
            totals.byLever[k] > 0 ? (
              <motion.div
                key={k}
                style={{
                  width: `${(totals.byLever[k] / saved) * 100}%`,
                  background: LEVER_COLORS[k],
                  originX: 0,
                }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.5, delay: 0.3 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              />
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}
