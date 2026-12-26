"use client";

import Link from "next/link";
import { MODELS } from "@/data/pricing";
import { formatUsd } from "@/engine/money";
import type { Bucket, LineBuckets, WorkloadResult } from "@/engine/types";
import { dataLocationNote } from "@/lib/data-location";
import { formatDate } from "@/lib/format";
import type { PublicReport } from "@/server/reports";
import { QUALITY_LABEL, TASK_LABEL } from "../calculator/labels";
import { Card } from "../ui";
import { Waterfall } from "../workspace/Waterfall";
import { PriceAgeNote } from "./PriceAgeNote";
import { ShareBar } from "./ShareBar";

const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;
const int = (n: number) => n.toLocaleString("en-US");

const LEVELS: { key: keyof LineBuckets; title: string; note: string }[] = [
  { key: "safe", title: "Keep the models", note: "Caching and batch only" },
  { key: "lowRisk", title: "Same provider", note: "A cheaper model, scored close" },
  { key: "needsTesting", title: "Open to anything", note: "Needs testing first" },
];

/** A line without its own option at a level uses the next safer one. */
const at = (b: LineBuckets, key: keyof LineBuckets): Bucket =>
  b[key] ?? (key === "needsTesting" ? b.lowRisk : null) ?? b.safe;

/** What one option changes, in words. */
function describe(b: Bucket, currentId: string): string {
  const s = b.strategy;
  const parts: string[] = [];
  if (s.kind === "route") {
    const easy = s.slices.find((x) => x.modelId !== currentId) ?? s.slices[0];
    parts.push(`send the easy ${Math.round(easy.share * 100)}% to ${nameOf(easy.modelId)}`);
  } else if (s.kind === "switch") parts.push(`move to ${nameOf(s.slices[0].modelId)}`);
  if (b.byLever.caching > 0) parts.push("cache the fixed part of the prompt");
  if (b.byLever.batch > 0) parts.push("batch what can wait");
  const text = parts.length === 0 ? "no change" : parts.join(", then ");
  return `${text[0].toUpperCase()}${text.slice(1)}`;
}

/** The saved result, stage by stage, at one level of risk. Uses the report's own prices. */
function stagesAt(result: WorkloadResult, key: keyof LineBuckets) {
  const sum = (f: (b: Bucket) => number) =>
    result.lines.reduce((s, l) => s + f(at(l.buckets, key)), 0);
  const today = result.totals.currentMicros;
  const model = sum((b) => b.byLever.model);
  const prefixCache = sum((b) => b.byLever.caching);
  const batch = sum((b) => b.byLever.batch);
  return {
    stages: [
      today,
      today,
      today,
      today - model,
      today - model - prefixCache,
      today - model - prefixCache - batch,
    ],
    savings: { responseCache: 0, trim: 0, model, prefixCache, batch },
  };
}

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
