"use client";

import Link from "next/link";
import { formatUsd } from "@/engine/money";
import { dataLocationNote } from "@/lib/data-location";
import { formatDate } from "@/lib/format";
import { at, describe, LEVELS, nameOf, stagesAt } from "@/lib/report-levels";
import type { PublicReport } from "@/server/reports";
import { QUALITY_LABEL, TASK_LABEL } from "../calculator/labels";
import { Card } from "../ui";
import { Waterfall } from "../workspace/Waterfall";
import { PriceAgeNote } from "./PriceAgeNote";
import { ShareBar } from "./ShareBar";
import { TopModels } from "./TopModels";

const int = (n: number) => n.toLocaleString("en-US");

/** The public, shareable report: no email, no company, only the workload and its numbers. */
export function PublicReportView({ report, url }: { report: PublicReport; url: string }) {
  const { totals } = report.result;
  const isExample = report.id === "demo";
  const best = totals.buckets.lowRisk;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">
          {best.savingsMicros > 0
            ? `From ${formatUsd(totals.currentMicros)} to ${formatUsd(best.monthlyMicros)} a month`
            : totals.buckets.needsTesting.savingsMicros > 0
              ? `${formatUsd(totals.currentMicros)} a month, with room to test`
              : `${formatUsd(totals.currentMicros)} a month, already lean`}
        </h1>
        {best.savingsMicros > 0 && (
          <p className="num font-display mt-2 text-3xl text-save sm:text-4xl">
            Saves {formatUsd(best.savingsMicros * 12, { cents: false })} a year
          </p>
        )}
        <p className="mt-3 max-w-[65ch] text-lg text-muted">
          {isExample
            ? `An example: a support bot and nightly ticket tagging, at prices checked ${formatDate(report.pricingVersion)}.`
            : `Created ${formatDate(report.createdAt)} with prices checked ${formatDate(report.pricingVersion)}. It keeps those prices.`}{" "}
          Estimated at list prices. Quality not tested.
        </p>
      </div>
      <PriceAgeNote pricingVersion={report.pricingVersion} />

      <dl className="grid gap-3 sm:grid-cols-3">
        {LEVELS.map((l) => (
          <div key={l.key} className="rounded-control border border-line bg-surface px-4 py-3">
            <dt>
              <span className="block font-medium">{l.title}</span>
              <span className="block text-sm text-muted">{l.note}</span>
            </dt>
            <dd className="num font-display mt-1 text-2xl">
              {formatUsd(totals.buckets[l.key].monthlyMicros)}
              <span className="text-sm tracking-normal text-muted"> / mo</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_440px]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl">What to change</h2>
          <ul className="mt-3">
            {report.lines.map((l, i) => {
              const r = report.result.lines[i];
              return (
                <li key={l.id} className="border-t border-line py-4 first:border-t-0">
                  <h3 className="font-medium">{l.label}</h3>
                  <dl className="num mt-2 grid gap-1.5">
                    {LEVELS.filter((v) => v.key === "safe" || r.buckets[v.key]).map((v) => {
                      const b = at(r.buckets, v.key);
                      const moved = dataLocationNote(
                        l.modelId,
                        b.strategy.slices.map((s) => s.modelId),
                      );
                      return (
                        <div key={v.key} className="grid gap-x-4 sm:grid-cols-[130px_1fr_auto]">
                          <dt className="text-muted">{v.title}</dt>
                          <dd>
                            {describe(b, l.modelId)}
                            {moved && <span className="block text-sm text-muted">{moved}</span>}
                          </dd>
                          <dd className={b.savingsMicros > 0 ? "text-save" : "text-muted"}>
                            {b.savingsMicros > 0
                              ? `Saves ${formatUsd(b.savingsMicros)} a month`
                              : "Saves nothing"}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                  <p className="num mt-2 text-sm text-muted">
                    {nameOf(l.modelId)}, {TASK_LABEL[l.taskType].toLowerCase()},{" "}
                    {QUALITY_LABEL[l.quality].toLowerCase()}. {int(l.requestsPerMonth)} requests a
                    month, {int(l.avgInputTokens)} tokens in and {int(l.avgOutputTokens)} out.
                    {l.cacheHitPct !== undefined &&
                      ` Cache hit rate entered by the author: ${l.cacheHitPct}%.`}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display mb-2 text-2xl">With the same providers</h2>
          <Waterfall plan={stagesAt(report.result, "lowRisk")} />
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-2xl">Three cheapest models for each workload</h2>
        <p className="mt-1 mb-5 text-[15px] text-muted">
          Each meets the workload’s quality bar. Costs are for the whole workload, with caching and
          batch where they help. None has been tested on real prompts.
        </p>
        <TopModels lines={report.result.lines} />
      </Card>

      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <Link
          href="/optimize"
          className="inline-flex min-h-12 items-center rounded-control bg-gold px-6 font-semibold text-ink hover:bg-gold-hover"
        >
          Check your own bill
        </Link>
        <ShareBar url={url} monthlySavingsMicros={best.savingsMicros} showOpenLink={false} />
      </div>
    </div>
  );
}
