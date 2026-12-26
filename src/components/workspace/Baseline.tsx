"use client";

import { DEFAULT_CATALOG, findModel } from "@/engine/catalog";
import { formatUsd } from "@/engine/money";
import { assumedHitRate, type Plan, splitCost } from "@/engine/plan";
import { Button, Card } from "../ui";
import type { ImportNote } from "./state";

const PARTS = [
  { key: "freshInput", label: "Input", color: "var(--split-input)" },
  { key: "cachedInput", label: "Repeated input", color: "var(--split-cached)" },
  { key: "output", label: "Output", color: "var(--split-output)" },
] as const;

/** What the workload costs today, where the money goes, and what we had to assume. */
export function Baseline({
  baseline,
  incomplete,
  importNote,
  onNext,
}: {
  baseline: Plan | null;
  incomplete: number;
  importNote: ImportNote | null;
  onNext: () => void;
}) {
  const total = baseline?.currentMicros ?? 0;
  const split = { freshInput: 0, cachedInput: 0, output: 0 };
  baseline?.lines.forEach((l) => {
    const s = splitCost(l.line);
    split.freshInput += s.freshInput;
    split.cachedInput += s.cachedInput;
    split.output += s.output;
  });
  const parts = PARTS.filter((p) => split[p.key] > 0);
  const lines = [...(baseline?.lines ?? [])].sort((a, b) => b.currentMicros - a.currentMicros);
  const share = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const unknowns: string[] = [];
  for (const l of lines) {
    const hit = assumedHitRate(l.line);
    const name = findModel(DEFAULT_CATALOG, l.line.modelId).displayName;
    if (hit !== null && l.line.cacheHitPct === undefined)
      unknowns.push(
        `${l.line.label}: we assume ${Math.round(hit * 100)}% of repeated text is read from ${name}’s automatic cache. Your real hit rate is in the API’s usage field.`,
      );
  }

  return (
    <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
      <h2 className="text-[15px] font-medium text-muted">
        {importNote ? "Today, at list prices" : "Today, estimated from your numbers"}
      </h2>
      <p className="num font-display mt-1 text-5xl" aria-live="polite">
        {baseline ? formatUsd(total, { cents: true }) : "–"}
        <span className="ml-1 text-lg tracking-normal text-muted">/ month</span>
      </p>

      {importNote && (
        <p className="mt-2 text-sm text-muted">
          {importNote.billedMonthlyUsd === null
            ? "Your export has no cost column, so there is no billed figure to compare with."
            : `Your export shows ${formatUsd(importNote.billedMonthlyUsd * 1e6, { cents: true })} billed, scaled to 30 days. A gap usually means discounts or cache hits.`}
        </p>
      )}

      {total > 0 && (
        <>
          <div className="mt-6 flex h-4 gap-0.5" aria-hidden>
            {parts.map((p) => (
              <div
                key={p.key}
                title={`${p.label}: ${formatUsd(split[p.key], { cents: true })}`}
                className="min-w-1 first:rounded-l last:rounded-r"
                style={{ flexGrow: split[p.key], flexBasis: 0, background: p.color }}
              />
            ))}
          </div>
          <dl className="mt-3 flex flex-col gap-1 text-[15px]">
            {parts.map((p) => (
              <div key={p.key} className="flex items-center gap-2">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ background: p.color }} />
                <dt>{p.label}</dt>
                <dd className="num ml-auto">
                  {formatUsd(split[p.key], { cents: true })}{" "}
                  <span className="inline-block w-11 text-right text-muted">
                    {share(split[p.key])}%
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          {lines.length > 1 && (
            <>
              <h3 className="mt-6 text-[15px] font-medium">Most expensive first</h3>
              <ul className="mt-2 flex flex-col gap-1 text-[15px]">
                {lines.slice(0, 5).map((l) => (
                  <li key={l.line.id} className="flex justify-between gap-4">
                    <span className="truncate">{l.line.label}</span>
                    <span className="num">{share(l.currentMicros)}%</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {unknowns.length > 0 && (
            <>
              <h3 className="mt-6 text-[15px] font-medium">Worth measuring</h3>
              <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                {unknowns.slice(0, 3).map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <div className="sticky bottom-4 mt-6">
        <Button
          variant="gold"
          type="button"
          className="w-full"
          onClick={onNext}
          disabled={incomplete > 0 || !baseline}
        >
          Compare scenarios
        </Button>
        {incomplete > 0 && (
          <p role="status" className="mt-2 text-sm text-muted">
            {incomplete === 1 ? "One workload still needs" : `${incomplete} workloads still need`} a
            model or a number.
          </p>
        )}
      </div>
    </Card>
  );
}
