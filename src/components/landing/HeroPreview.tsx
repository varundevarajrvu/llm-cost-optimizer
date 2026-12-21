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
    <div className="overflow-hidden rounded-[8px] border border-line bg-surface shadow-soft">
      {media && <div className="border-b border-line bg-[#fafaf7]">{media}</div>}
      <div className="p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            Example report
          </p>
          <p className="text-xs text-muted">2 workloads</p>
        </div>
        <ul className="mt-4 flex flex-col divide-y divide-line">
          {result.lines.map((l) => (
            <li key={l.lineId} className="py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-ink">{l.label}</span>
                <span className="num flex items-center gap-1.5 text-muted">
                  {formatUsd(l.stages.current, { cents: false })}
                  <ArrowRight size={12} aria-hidden />
                  <span className="font-semibold text-accent">
                    {formatUsd(l.stages.afterBatch, { cents: false })}
                  </span>
                  /mo
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {nameOf(l.currentModelId)} → {nameOf(l.strategy.slices.at(-1)!.modelId)}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-line" aria-hidden>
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
        <div className="mt-4 flex items-end justify-between">
          <p className="text-sm text-muted">Annual savings</p>
          <MoneyNumber
            micros={totals.annualSavingsMicros}
            className="font-serif text-4xl text-accent"
          />
        </div>
      </div>
    </div>
  );
}
