"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  COMMITTED_DISCOUNT,
  DEFAULT_CACHE_TTL_MINUTES,
  HONEST_THRESHOLD_USD,
  MAX_CACHE_HIT_RATE,
  REASONING_OUTPUT_MULTIPLIER,
  ROUTING_EASY_SHARE,
} from "@/data/assumptions";
import { SECTION_HELP } from "@/content/landing";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { explainWorkload } from "@/engine/explain";
import { getTierPlacement } from "@/data/tiers";
import { formatUsd } from "@/engine/money";
import type {
  BucketKey,
  LeverOutcome,
  LineResult,
  WorkloadLine,
  WorkloadResult,
} from "@/engine/types";
import { formatDate } from "@/lib/format";
import { TASK_LABEL } from "../calculator/labels";
import { Card, cx } from "../ui";
import { CostWalkthrough } from "./CostWalkthrough";
import { LeverChart, LEVER_COLORS } from "./LeverChart";
import { MoneyNumber } from "./MoneyNumber";
import { PriceAgeNote } from "./PriceAgeNote";

const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;

/** The three answers, safest first. */
const BUCKETS: { key: BucketKey; title: string; detail: string }[] = [
  { key: "safe", title: "Safe", detail: "Same models, plus caching and batch" },
  { key: "lowRisk", title: "Low risk", detail: "Same provider, similar quality rating" },
  { key: "needsTesting", title: "Needs testing", detail: "Best overall: test quality first" },
];
const BUCKET_TAG: Record<BucketKey, string> = {
  safe: "Safe: no model change",
  lowRisk: "Low risk: same provider, similar rating",
  needsTesting: "Needs testing: check quality first",
};

interface ResultsViewProps {
  result: WorkloadResult;
  /** Shown in the "already efficient" card (price-drop alert signup). */
  efficientSlot?: React.ReactNode;
  /** Shown in the Meterline card (book a call). */
  meterlineSlot?: React.ReactNode;
  /** The calculator's own results can jump back to the inputs; a shared report has none. */
  showEditInputs?: boolean;
  /** The inputs behind `result`. With them, the step-by-step "watch it come down" maths shows. */
  inputs?: WorkloadLine[];
}

export function ResultsView({
  result,
  efficientSlot,
  meterlineSlot,
  showEditInputs = true,
  inputs,
}: ResultsViewProps) {
  const { totals } = result;
  // null when the inputs don't reproduce this result exactly (e.g. a report on older prices).
  const walk = useMemo(() => (inputs ? explainWorkload(inputs, result) : null), [inputs, result]);
  return (
    <div className="flex flex-col gap-8" aria-live="polite">
      <PriceAgeNote pricingVersion={result.pricingVersion} />
      {/* The payoff moment gets the dark band. Money on dark is lime. Three answers, safest
          first: the saving that needs no model change is never hidden behind a switch. */}
      <div className="on-dark rounded-[10px] p-6 sm:p-8">
        <p className="mb-3 font-medium text-[#f6f1e7]">{SECTION_HELP.results}</p>
        <p className="text-sm text-on-dark-muted">
          Today:{" "}
          <span className="num font-semibold text-[#f6f1e7]">
            {formatUsd(totals.currentMicros)}/mo
          </span>
        </p>
        <div className="mt-5 grid gap-6 sm:grid-cols-3">
          {BUCKETS.map((b, i) => {
            const t = totals.buckets[b.key];
            const none = t.lines === 0 || t.savingsMicros <= 0;
            return (
              <div key={b.key} className={cx(i > 0 && "sm:border-l sm:border-spruce-line sm:pl-6")}>
                <p className="text-sm font-semibold text-[#f6f1e7]">{b.title}</p>
                <p className="text-xs text-on-dark-muted">{b.detail}</p>
                {none ? (
                  <p className="mt-2 font-display text-2xl text-on-dark-muted">No cheaper option</p>
                ) : (
                  <>
                    <MoneyNumber
                      micros={t.savingsMicros * 12}
                      suffix="/yr"
                      className={cx(
                        "mt-2 font-display",
                        i === 0 ? "text-4xl text-lime" : "text-3xl text-[#f6f1e7]",
                      )}
                    />
                    <p className="num mt-1 text-sm text-on-dark-muted">
                      saved · {formatUsd(t.monthlyMicros, { cents: true })}/mo after
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Good news first: nobody should scroll past the maths to learn there's little to do. */}
      {result.alreadyEfficient && (
        <Card className="p-6">
          <p className="text-xl font-semibold text-ink">Your setup is already efficient.</p>
          <p className="mt-2 max-w-[65ch] text-ink/80">
            We found {formatUsd(totals.monthlySavingsMicros)} a month in savings, under our $
            {HONEST_THRESHOLD_USD} bar for “worth changing anything”. We won’t pretend otherwise.
            {efficientSlot
              ? " Prices drop often, though: we can tell you when they do for your stack."
              : " Prices drop often, so it’s worth checking again in a few months."}
          </p>
          {efficientSlot && <div className="mt-4">{efficientSlot}</div>}
        </Card>
      )}

      <NextSteps result={result} showEditInputs={showEditInputs} />

      {/* Teams saving $1,000+/mo are who Meterline can help most, so the offer sits right under
          the headline numbers. It's still kept apart from the free savings, never added to them. */}
      {result.highSavings && (
        <div className="rounded-[10px] border-2 border-accent bg-accent-soft p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">
              Saving over $1,000 a month · Meterline
            </p>
            {/* Lead with the work Meterline saves, not the discount: after the free changes the
                20% can be small (on the hero example it's $5.84/mo), and a big "$5.84" would undersell. */}
            <p className="mt-2 font-display text-2xl leading-tight text-ink sm:text-3xl">
              Get these savings without the migration work
            </p>
            <p className="mt-2 max-w-[60ch] text-ink/80">
              Meterline’s routing gateway sends each request to the cheapest model that meets your
              bar, so you don’t rewire anything yourself. Committed capacity then takes a flat{" "}
              {COMMITTED_DISCOUNT * 100}% off list: another{" "}
              <span className="num font-semibold text-ink">
                {formatUsd(totals.committedSavingsMicros)}/mo
              </span>{" "}
              here, not included in the free savings above.
            </p>
          </div>
          <div className="mt-5 shrink-0 sm:mt-0">{meterlineSlot}</div>
        </div>
      )}

      {walk && (
        <CostWalkthrough walk={walk} safeMonthlyMicros={totals.buckets.safe.monthlyMicros} />
      )}

      {!result.alreadyEfficient && (
        <Card className="p-6">
          <LeverChart result={result} />
        </Card>
      )}

      <section aria-labelledby="per-line-heading">
        <h3 id="per-line-heading" className="text-xl font-semibold text-ink">
          Line by line
        </h3>
        <p className="mb-4 mt-1 text-sm text-muted">{SECTION_HELP.lines}</p>
        <div className="flex flex-col gap-3">
          {result.lines.map((line) => (
            <LineRow key={line.lineId} line={line} />
          ))}
        </div>
      </section>

      <HowWeCalculated result={result} />
    </div>
  );
}

/** What to do with the result: copy it, print it, or go back and change the inputs. */
function NextSteps({
  result,
  showEditInputs,
}: {
  result: WorkloadResult;
  showEditInputs: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const { totals } = result;
  const summary = [
    `LLM cost report (prices checked ${formatDate(result.pricingVersion)})`,
    `Today: ${formatUsd(totals.currentMicros)}/mo`,
    `Safe (same models, caching + batch): ${formatUsd(totals.buckets.safe.monthlyMicros)}/mo`,
    `Low risk (same provider, similar rating): ${formatUsd(totals.buckets.lowRisk.monthlyMicros)}/mo`,
    `Needs testing (best overall): ${formatUsd(totals.buckets.needsTesting.monthlyMicros)}/mo · saves ${formatUsd(totals.annualSavingsMicros)}/yr`,
    ...result.lines.map(
      (l) =>
        `- ${l.label}: ${formatUsd(l.stages.current)}/mo → ${formatUsd(l.stages.afterBatch)}/mo (${l.reason})`,
    ),
  ].join("\n");
  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this summary", summary);
    }
  }
  const btn =
    "inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[15px] font-medium text-ink hover:border-accent";
  return (
    <div className="no-print flex flex-wrap gap-2">
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? "Copied!" : "Copy summary"}
      </button>
      <button type="button" onClick={() => window.print()} className={btn}>
        Print or save as PDF
      </button>
      {showEditInputs && (
        <a href="#calculate" className={btn}>
          Edit inputs ↑
        </a>
      )}
    </div>
  );
}

function strategyText(line: LineResult): string {
  const { strategy } = line;
  if (strategy.kind === "switch") return nameOf(strategy.slices[0].modelId);
  if (strategy.kind === "route") {
    const [main, easy] = strategy.slices;
    return `${nameOf(main.modelId)} + ${Math.round(easy.share * 100)}% routed to ${nameOf(easy.modelId)}`;
  }
  return `Keep ${nameOf(line.currentModelId)}`;
}

function LineRow({ line }: { line: LineResult }) {
  const [open, setOpen] = useState(false);
  const saving = line.stages.current - line.stages.afterBatch;
  const panelId = `options-${line.lineId}`;

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid w-full gap-3 p-4 text-left sm:grid-cols-[1.2fr_2fr_auto] sm:items-center sm:p-5"
      >
        <div>
          <p className="font-medium text-ink">{line.label}</p>
          <p className="text-xs text-muted">{nameOf(line.currentModelId)}</p>
          <p className="mt-1 inline-block rounded-full border border-line px-2 text-xs text-ink">
            {BUCKET_TAG[line.recommendation]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="num text-muted">{formatUsd(line.stages.current)}/mo</span>
          <ArrowRight size={14} className="text-muted" aria-hidden />
          <span className="font-medium text-ink">{strategyText(line)}</span>
          <span className="num text-muted">{formatUsd(line.stages.afterBatch)}/mo</span>
        </div>
        <div className="flex items-center gap-3 sm:justify-end">
          <span className={cx("num font-semibold", saving > 0 ? "text-accent" : "text-muted")}>
            {saving > 0 ? `−${formatUsd(saving)}/mo` : "No change"}
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className={cx("text-muted transition-transform duration-200", open && "rotate-180")}
          />
        </div>
        <p className="text-sm text-muted sm:col-span-3">
          {line.reason}
          {line.recommendation !== "safe" && line.buckets.safe.savingsMicros > 0 && (
            <span className="num mt-1 block">
              With no model change: {formatUsd(line.buckets.safe.monthlyMicros)}/mo (caching and
              batch on {nameOf(line.currentModelId)}).
            </span>
          )}
          {line.stages.list > line.stages.current && (
            <span className="num mt-1 block text-xs">
              Today’s {formatUsd(line.stages.current)}/mo is list price{" "}
              {formatUsd(line.stages.list)} minus{" "}
              {formatUsd(line.stages.list - line.stages.current)} of automatic caching your provider
              already applies.
            </span>
          )}
        </p>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line"
          >
            <div className="flex flex-col gap-5 p-4 sm:p-5">
              <SwitchEvidence line={line} />
              <LeverList levers={line.levers} />
              {line.warnings.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {line.warnings.map((w) => (
                    <li key={w} className="text-xs text-warn">
                      {w}
                    </li>
                  ))}
                </ul>
              )}
              <OptionsTable line={line} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

const scoreOf = (id: string) => getTierPlacement(id, "chat").intelligenceIndex;

/** For a switch or route: what the quality call rests on, and how to check it yourself. */
function SwitchEvidence({ line }: { line: LineResult }) {
  if (line.strategy.kind === "keep") return null;
  const target = line.strategy.slices.at(-1)!.modelId;
  const from = scoreOf(line.currentModelId);
  const to = scoreOf(target);
  const shown = (score: number | undefined) => score ?? "no score";
  return (
    <div className="rounded-[10px] border border-line bg-accent-soft p-4 text-sm text-ink">
      <p className="num">
        <span className="font-semibold">Benchmark score:</span> {nameOf(line.currentModelId)}{" "}
        {shown(from)} → {nameOf(target)} {shown(to)}{" "}
        <span className="text-muted">(Artificial Analysis Intelligence Index)</span>
      </p>
      <p className="mt-1">
        <span className="font-semibold">Before you switch:</span> run about 50 of your own prompts,
        including the hardest, through both and compare the answers.
      </p>
    </div>
  );
}

const LEVER_NAME: Record<LeverOutcome["key"], string> = {
  switch: "Cheaper model",
  route: "Routing",
  caching: "Prompt caching",
  batch: "Batch",
};

/** Switch and routing are alternatives for step 1, so they show as one "model choice" row. */
function stepRows(levers: LeverOutcome[]) {
  const switchL = levers.find((l) => l.key === "switch")!;
  const routeL = levers.find((l) => l.key === "route")!;
  const model = routeL.status === "applied" ? routeL : switchL;
  return [model, ...levers.filter((l) => l.key === "caching" || l.key === "batch")];
}

function LeverList({ levers }: { levers: LeverOutcome[] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
        Levers, in the order applied
      </p>
      <ul className="flex flex-col gap-2 text-[15px]">
        {stepRows(levers).map((l) => (
          <li key={l.key} className="flex items-start gap-2">
            <span
              aria-hidden
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ background: l.status === "applied" ? LEVER_COLORS[l.key] : "var(--border)" }}
            />
            <span className="flex-1">
              <span className="font-medium text-ink">
                {(l.key === "switch" || l.key === "route") && l.status !== "applied"
                  ? "Model choice"
                  : LEVER_NAME[l.key]}
              </span>{" "}
              <span className="text-muted">{l.note}</span>
            </span>
            <span className="num shrink-0 text-ink">
              {l.savingsMicros > 0 ? `−${formatUsd(l.savingsMicros)}` : "–"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OptionsTable({ line }: { line: LineResult }) {
  if (line.options.length === 0) {
    return (
      <p className="text-sm text-muted">
        No other model in our catalog meets this line’s quality bar for{" "}
        {TASK_LABEL[line.taskType].toLowerCase()}.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="num w-full min-w-[520px] text-sm">
        <caption className="mb-2 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          Top {line.options.length} alternatives that meet your quality bar
        </caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-2 font-medium">
              Model
            </th>
            <th scope="col" className="py-2 font-medium">
              Tier
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Monthly
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Saving
            </th>
            <th scope="col" className="py-2 pl-4 font-medium">
              Trade-offs
            </th>
          </tr>
        </thead>
        <tbody>
          {line.options.map((o) => (
            <tr key={o.modelId} className="border-b border-line/70 align-top">
              <th scope="row" className="py-2 pr-2 text-left font-normal">
                {o.displayName}
                <span className="block text-xs text-muted">
                  {PROVIDER_NAMES[o.provider]} ·{" "}
                  <a
                    href={MODELS.find((m) => m.modelId === o.modelId)?.sourceUrl}
                    className="text-accent underline"
                    rel="noopener noreferrer"
                  >
                    price
                  </a>{" "}
                  ·{" "}
                  <a
                    href={getTierPlacement(o.modelId, line.taskType).sourceUrl}
                    className="text-accent underline"
                    rel="noopener noreferrer"
                  >
                    rating basis
                  </a>
                </span>
              </th>
              <td className="py-2">
                {o.qualityTier}
                <span className="block text-xs text-muted">
                  {o.qualityScore
                    ? `Quality score ${o.qualityScore.from} → ${o.qualityScore.to}`
                    : "Judgment call, no benchmark score"}
                </span>
                {o.preview && (
                  <span className="mt-1 inline-block rounded-full border border-warn/40 px-2 text-xs text-warn">
                    Preview
                  </span>
                )}
              </td>
              <td className="py-2 text-right">{formatUsd(o.monthlyMicros)}</td>
              <td className="py-2 text-right">
                {o.savingPct >= 0 ? `${o.savingPct}%` : `+${-o.savingPct}% cost`}
              </td>
              <td className="py-2 pl-4 font-sans text-xs text-muted">
                <ul className="flex flex-col gap-0.5">
                  {o.tradeOffs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HowWeCalculated({ result }: { result: WorkloadResult }) {
  return (
    <details className="group rounded-[10px] border border-line bg-surface p-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-semibold text-ink [&>span]:w-full">
        <span className="flex items-center justify-between">
          How we calculated this
          <ChevronDown
            size={16}
            aria-hidden
            className="text-muted transition-transform group-open:rotate-180"
          />
        </span>
      </summary>
      <ul className="mt-4 flex max-w-[75ch] list-disc flex-col gap-2 pl-5 text-sm text-muted">
        <li>
          Prices are each provider’s published list prices, checked{" "}
          {formatDate(result.pricingVersion)}. This report keeps those prices even if they change
          later.
        </li>
        <li>
          Levers apply in order: model choice (switch, routing, or keep), then prompt caching on the
          chosen model, then batch on the share that can wait. Each lever’s saving is the drop from
          the previous step, so nothing is counted twice.
        </li>
        <li>
          Quality tiers are rated per task type. &ldquo;Top models only&rdquo; allows tier 1 only,
          and only models scoring 55+ on the Artificial Analysis Intelligence Index; &ldquo;good
          enough&rdquo; tier 1–2, &ldquo;cheapest that works&rdquo; tier 1–3. Except under
          &ldquo;cheapest that works&rdquo;, we never suggest a model scoring more than 8 points
          below yours, or one with no score to check. &ldquo;Low risk&rdquo; always means the same
          provider and no more than 8 points lower. We never suggest a model whose context window is
          smaller than your requests, or one missing tool calling (agentic) or JSON output
          (extraction).
        </li>
        <li>
          Routing assumes this share of requests is easy enough for a small model: chat and RAG{" "}
          {ROUTING_EASY_SHARE.chat * 100}%, classification{" "}
          {ROUTING_EASY_SHARE.classification_extraction * 100}%, summarisation{" "}
          {ROUTING_EASY_SHARE.summarisation * 100}%, code {ROUTING_EASY_SHARE.code_generation * 100}
          %, agentic {ROUTING_EASY_SHARE.agentic_multistep * 100}%, unless you set your own share
          under More settings.
        </li>
        <li>
          Caching: the first request in each cache lifetime pays the write price (default{" "}
          {DEFAULT_CACHE_TTL_MINUTES} minutes when a provider doesn’t publish one), later ones pay
          the read price, capped at {MAX_CACHE_HIT_RATE * 100}% hits. Prefixes under a provider’s
          minimum get no caching. Automatic caching (OpenAI, Gemini 4, DeepSeek, Groq, Together) is
          already in your current bill, so we don’t count it as new savings.
        </li>
        <li>
          Batch and caching discounts are combined only where the provider says they stack;
          otherwise we take the cheaper of the two.
        </li>
        <li>
          Models that reason by default bill hidden thinking tokens as output; we assume{" "}
          {REASONING_OUTPUT_MULTIPLIER}x output tokens when suggesting one. Different tokenizers can
          count the same text differently by 10–30%; we use your token numbers as-is.
        </li>
        <li>
          DeepSeek is priced at its peak rate (off-peak is half). A month is 30 days. All figures in
          USD.
        </li>
        <li>
          Meterline’s committed capacity is a flat {COMMITTED_DISCOUNT * 100}% off list price,
          applied last and shown separately.
        </li>
      </ul>
    </details>
  );
}
