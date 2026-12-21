"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { formatUsd } from "@/engine/money";
import type { WorkloadResult } from "@/engine/types";

interface Step {
  key: string;
  label: string;
  /** For drops, the bar spans [end, start]; for totals [0, value]. */
  start: number;
  end: number;
  kind: "total" | "drop" | "meterline";
  color: string;
}

export const LEVER_COLORS = {
  switch: "var(--lever-switch)",
  route: "var(--lever-route)",
  caching: "var(--lever-caching)",
  batch: "var(--lever-batch)",
} as const;

export function buildSteps(result: WorkloadResult): Step[] {
  const { totals } = result;
  const steps: Step[] = [
    {
      key: "current",
      label: "Today",
      start: totals.currentMicros,
      end: 0,
      kind: "total",
      color: "var(--text)",
    },
  ];
  let level = totals.currentMicros;
  const levers = [
    { key: "switch", label: "Cheaper model" },
    { key: "route", label: "Routing" },
    { key: "caching", label: "Caching" },
    { key: "batch", label: "Batch" },
  ] as const;
  // Every lever always appears (a $0 stub when unused) so the chart keeps the same shape
  // and teaches the order the levers are applied in.
  for (const l of levers) {
    const saving = totals.byLever[l.key];
    steps.push({
      key: l.key,
      label: l.label,
      start: level,
      end: level - saving,
      kind: "drop",
      color: LEVER_COLORS[l.key],
    });
    level -= saving;
  }
  steps.push({
    key: "optimised",
    label: "Optimised",
    start: totals.optimisedMicros,
    end: 0,
    kind: "total",
    // Totals are dark; colour is reserved for levers so the two can't be confused.
    color: "var(--text)",
  });
  steps.push({
    key: "meterline",
    label: "With Meterline",
    start: totals.withMeterlineMicros,
    end: 0,
    kind: "meterline",
    color: "var(--accent)",
  });
  return steps;
}

const W = 720;
const H = 260;
const PAD_TOP = 28;
const PAD_BOTTOM = 40;

/** Waterfall: today → each lever's drop, in the order applied → optimised → Meterline. */
export function LeverChart({ result }: { result: WorkloadResult }) {
  const [asTable, setAsTable] = useState(false);
  const steps = buildSteps(result);
  const max = Math.max(result.totals.currentMicros, 1);
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const y = (v: number) => PAD_TOP + plotH * (1 - v / max);
  const slot = W / steps.length;
  const barW = Math.min(64, slot * 0.56);

  const summary = steps
    .map((s) =>
      s.kind === "drop"
        ? `${s.label} saves ${formatUsd(s.start - s.end)}`
        : `${s.label} ${formatUsd(s.start)}`,
    )
    .join(", ");

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Where the savings come from</h3>
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-xs font-medium text-accent underline-offset-2 hover:underline"
          aria-pressed={asTable}
        >
          {asTable ? "View as chart" : "View as table"}
        </button>
      </div>

      {asTable ? (
        <table className="num w-full text-sm">
          <caption className="sr-only">Monthly cost after each lever, in the order applied</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-2 font-medium">
                Step
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Saves / month
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Monthly cost
              </th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.key} className="border-b border-line/70">
                <th scope="row" className="py-2 text-left font-normal">
                  {s.label}
                </th>
                <td className="py-2 text-right">
                  {s.kind === "drop"
                    ? formatUsd(s.start - s.end)
                    : s.kind === "meterline"
                      ? formatUsd(result.totals.committedSavingsMicros)
                      : "–"}
                </td>
                <td className="py-2 text-right">
                  {formatUsd(s.kind === "drop" ? s.end : s.start)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Waterfall chart of monthly LLM cost: ${summary}.`}
          className="h-auto w-full"
        >
          <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--border)" />
          {steps.map((s, i) => {
            const x = slot * i + (slot - barW) / 2;
            const top = y(Math.max(s.start, s.end));
            const height = Math.max(2, Math.abs(y(s.end) - y(s.start)));
            const value =
              s.kind === "drop"
                ? s.start === s.end
                  ? "$0"
                  : `−${formatUsd(s.start - s.end)}`
                : formatUsd(s.start);
            const next = steps[i + 1];
            // Dashed connector from where this step ends to where the next one starts.
            const level = s.kind === "drop" ? s.end : s.start;
            const connector =
              next && s.kind !== "meterline" && next.kind !== "meterline" ? (
                <line
                  x1={x + barW}
                  x2={slot * (i + 1) + (slot - barW) / 2}
                  y1={y(level)}
                  y2={y(level)}
                  stroke="var(--muted)"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                  opacity={0.6}
                />
              ) : null;
            return (
              <g key={s.key}>
                {connector}
                <motion.rect
                  x={x}
                  y={top}
                  width={barW}
                  height={height}
                  rx={3}
                  fill={s.kind === "meterline" || s.start === s.end ? "transparent" : s.color}
                  stroke={s.kind === "meterline" || s.start === s.end ? s.color : "none"}
                  strokeDasharray={s.kind === "meterline" ? "4 3" : undefined}
                  strokeWidth={s.kind === "meterline" || s.start === s.end ? 1.5 : 0}
                  style={{ originY: 1, transformBox: "fill-box" }}
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
                <text
                  x={x + barW / 2}
                  y={top - 8}
                  textAnchor="middle"
                  className="num fill-[var(--text)] text-[13px] font-medium"
                >
                  {value}
                </text>
                <text
                  x={x + barW / 2}
                  y={H - 14}
                  textAnchor="middle"
                  className="fill-[var(--muted)] text-[12px]"
                >
                  {s.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <p className="mt-2 text-xs text-muted">
        Levers are applied in this order and each bar is the extra saving on top of the previous
        step, so nothing is counted twice. Meterline&apos;s committed-capacity price (flat 20% off
        list) is shown separately and is not in the free savings.
      </p>
    </div>
  );
}
