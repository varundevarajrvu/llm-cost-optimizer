"use client";

import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  BatchMath,
  CachingMath,
  CostTerm,
  ModelCost,
  Walkthrough,
  WalkRow,
  WalkStep,
  WalkStepKey,
} from "@/engine/explain";
import { formatUsd } from "@/engine/money";
import { formatPrice } from "@/lib/format";
import { cx } from "../ui";
import { LEVER_COLORS } from "./LeverChart";

/**
 * "Watch the bill come down": today's cost pinned in huge type on the left, the actual maths for
 * each lever scrolling past on the right. When a step's result line scrolls past the lower third
 * of the screen (so you've just read it), the big number counts down to the cost after that step. Every figure comes from explainWorkload, which
 * only shows numbers the engine already produced. Asked for in a user conversation (24 Dec):
 * "as a user I want to visually see my cost going down".
 */

const EASE = [0.22, 1, 0.36, 1] as const;

const STEP_TEXT: Record<WalkStepKey, { eyebrow: string; title: string; after: string }> = {
  today: { eyebrow: "Start", title: "What you pay today", after: "Today" },
  model: {
    eyebrow: "Step 1 · Model choice",
    title: "The cheapest model that meets your bar",
    after: "After model choice",
  },
  caching: {
    eyebrow: "Step 2 · Prompt caching",
    title: "Stop paying full price for the same prompt",
    after: "After caching",
  },
  batch: {
    eyebrow: "Step 3 · Batch",
    title: "Run what can wait at a discount",
    after: "After batch",
  },
};

const STEP_COLOR: Partial<Record<WalkStepKey, string>> = {
  model: LEVER_COLORS.switch,
  caching: LEVER_COLORS.caching,
  batch: LEVER_COLORS.batch,
};

const int = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n));
const per1M = (usd: number) => `${formatPrice(usd)}/M`;
const cents = (micros: number) => formatUsd(micros, { cents: true });
/** Per-request costs are fractions of a cent: three significant digits, never rounded to $0.00. */
const perRequest = (micros: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumSignificantDigits: 3,
  }).format(micros / 1_000_000);

interface CostWalkthroughProps {
  walk: Walkthrough;
  /** Monthly cost with no model change (the Safe answer), for the honesty note at the end. */
  safeMonthlyMicros: number;
}

export function CostWalkthrough({ walk, safeMonthlyMicros }: CostWalkthroughProps) {
  // 0..steps.length-1 are the steps; steps.length is the final "optimised" card.
  const [pos, setPos] = useState({ active: 0, forward: false });
  const markers = useRef<(HTMLElement | null)[]>([]);
  const setMarker = useCallback(
    (i: number) => (el: HTMLElement | null) => {
      markers.current[i] = el;
    },
    [],
  );
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // The last step whose result line is above 70% of the screen height has "landed".
      const line = window.innerHeight * 0.7;
      let i = 0;
      markers.current.forEach((el, k) => {
        if (el && el.getBoundingClientRect().top < line) i = k;
      });
      setPos((p) => (p.active === i ? p : { active: i, forward: i > p.active }));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  const { active } = pos;
  const stages = [...walk.steps.map((s) => s.afterMicros), walk.optimisedMicros];
  const labels = [...walk.steps.map((s) => STEP_TEXT[s.key].after), "Optimised"];
  const needsTesting = walk.steps.some((s) =>
    s.rows.some((r) => r.kind === "model" && r.needsTesting),
  );

  return (
    <section aria-labelledby="walk-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">The maths</p>
        <h3
          id="walk-heading"
          className="mt-1 font-display text-3xl leading-tight text-ink sm:text-4xl"
        >
          Watch the bill come down
        </h3>
        <p className="mt-2 max-w-[62ch] text-ink/80">
          The full plan, one step at a time, with your own numbers. Scroll, and the total on the
          left drops as each calculation finishes. These are the same figures as the rest of this
          report.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10">
        <Meter
          current={walk.currentMicros}
          value={stages[active]}
          label={labels[active]}
          active={active}
          count={stages.length}
          lastDrop={pos.forward && active > 0 ? stages[active - 1] - stages[active] : 0}
        />
        <ol className="flex flex-col gap-6 md:gap-0">
          {walk.steps.map((step, i) => (
            <StepItem key={step.key} active={active === i}>
              <StepCard step={step} markerRef={setMarker(i)} />
            </StepItem>
          ))}
          <StepItem active={active === walk.steps.length}>
            <FinalCard
              markerRef={setMarker(walk.steps.length)}
              walk={walk}
              needsTesting={needsTesting}
              safeMonthlyMicros={safeMonthlyMicros}
            />
          </StepItem>
        </ol>
      </div>
    </section>
  );
}

/** The pinned total. Phones: a slim bar under the site header. Desktop: a tall panel. */
function Meter({
  current,
  value,
  label,
  active,
  count,
  lastDrop,
}: {
  current: number;
  value: number;
  label: string;
  active: number;
  count: number;
  lastDrop: number;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    if (reduced) return;
    const controls = animate(shownRef.current, value, {
      duration: 0.8,
      ease: EASE,
      onUpdate: (v) => {
        shownRef.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  const display = reduced ? value : shown;
  const left = current > 0 ? Math.max(0, Math.min(1, display / current)) : 1;
  const saved = current - value;
  const pct = current > 0 ? Math.round((saved / current) * 100) : 0;

  return (
    <div className="sticky top-[72px] z-10 self-start md:top-24 print:static">
      <div className="on-dark rounded-[10px] p-4 shadow-soft sm:p-5 md:p-8">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-on-dark-muted">
            {label}
          </p>
          <p className="num text-xs text-on-dark-muted" aria-hidden>
            {active + 1}/{count}
          </p>
        </div>

        <div className="relative mt-1 md:mt-4">
          {/* The number is decorative: each step states its own total in text below. */}
          <p
            aria-hidden
            className="num font-display text-4xl leading-none text-lime sm:text-5xl md:text-[clamp(3rem,5.5vw,5rem)]"
          >
            {formatUsd(Math.round(display), { cents: true })}
            <span className="ml-1 text-[0.32em] text-on-dark-muted">/mo</span>
          </p>
          <AnimatePresence>
            {!reduced && lastDrop > 0 && (
              <motion.span
                key={active}
                aria-hidden
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: [0, 1, 1, 0], y: -18 }}
                transition={{ duration: 1.6, ease: EASE, times: [0, 0.15, 0.7, 1] }}
                className="num pointer-events-none absolute right-0 top-0 rounded-full bg-lime px-2 py-0.5 text-sm font-semibold text-spruce md:-top-2"
              >
                −{cents(lastDrop)}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Share of today's bill still left: the bar shrinks with the number. */}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-spruce-line md:mt-6">
          <div
            className="h-full origin-left rounded-full bg-lime"
            style={{ transform: `scaleX(${left})` }}
          />
        </div>
        <p className="num mt-2 text-sm text-on-dark-muted">
          {saved > 0 ? (
            <>
              <span className="font-semibold text-[#f6f1e7]">−{cents(saved)}/mo</span> so far ·{" "}
              {pct}% less than {cents(current)}
            </>
          ) : (
            "Scroll to apply each lever"
          )}
        </p>
      </div>
    </div>
  );
}

/** One scroll stop. Desktop spaces them out so each lever gets its own moment. */
function StepItem({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className="md:flex md:min-h-[60vh] md:flex-col md:justify-center md:py-8 print:min-h-0"
    >
      {children}
    </li>
  );
}

function StepCard({
  step,
  markerRef,
}: {
  step: WalkStep;
  markerRef: (el: HTMLElement | null) => void;
}) {
  const text = STEP_TEXT[step.key];
  const color = STEP_COLOR[step.key];
  const used = step.key === "today" || step.savingMicros > 0;
  return (
    <div className="rounded-[10px] border border-line bg-surface p-5 shadow-soft sm:p-6">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
        {color && (
          <span aria-hidden className="size-2 rounded-full" style={{ background: color }} />
        )}
        {text.eyebrow}
      </p>
      <h4 className="mt-1 text-xl font-semibold text-ink">{text.title}</h4>

      <ul className="mt-4 flex flex-col divide-y divide-line">
        {step.rows.map((row) => (
          <li key={row.lineId} className="py-3 first:pt-0 last:pb-0">
            <Row row={row} />
          </li>
        ))}
      </ul>

      <p
        ref={markerRef}
        className="num mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-ink/80 pt-3 text-[15px]"
      >
        <span className="font-sans text-muted">
          {step.key === "today" ? "Total today" : used ? "This step" : "No saving here"}
        </span>
        <span className="text-ink">
          {step.key !== "today" && used && (
            <span className="mr-2 font-semibold text-accent">−{cents(step.savingMicros)}</span>
          )}
          <span className="font-semibold">{cents(step.afterMicros)}/mo</span>
        </span>
      </p>
    </div>
  );
}

function Row({ row }: { row: WalkRow }) {
  switch (row.kind) {
    case "today":
      return (
        <>
          <RowHead label={row.label} target={row.cost.terms[0].modelName} arrow={false} />
          <CostMath cost={row.cost} automaticNote="automatic caching already in your bill" />
        </>
      );
    case "model":
      return (
        <>
          <RowHead
            label={row.label}
            target={row.cost.terms.length === 1 ? row.cost.terms[0].modelName : "Routing"}
            tag={row.needsTesting ? "Needs testing" : undefined}
          />
          <p className="mt-0.5 text-sm text-muted">{row.note}</p>
          <CostMath
            cost={row.cost}
            automaticNote="automatic caching on the new model"
            routed={row.strategy === "route"}
          />
          <Saving micros={row.savingMicros} />
        </>
      );
    case "caching":
      return (
        <>
          <RowHead label={row.label} target={row.math.modelName} />
          <CachingLines math={row.math} />
          <Saving micros={row.savingMicros} />
        </>
      );
    case "batch":
      return (
        <>
          <RowHead label={row.label} target={row.math.modelName} />
          <BatchLines math={row.math} />
          <Saving micros={row.savingMicros} />
        </>
      );
    case "skipped":
      return (
        <>
          <RowHead label={row.label} />
          <p className="mt-0.5 text-sm text-muted">{row.note}</p>
        </>
      );
  }
}

function RowHead({
  label,
  target,
  tag,
  arrow = true,
}: {
  label: string;
  target?: string;
  tag?: string;
  /** "→ new model" for a change; "on model" for what runs today. */
  arrow?: boolean;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
      <span className="font-medium text-ink">{label}</span>
      {target && (
        <span className="text-muted">
          {arrow ? "→" : "on"} {target}
        </span>
      )}
      {tag && (
        <span className="rounded-full border border-warn/40 px-2 text-xs text-warn">{tag}</span>
      )}
    </p>
  );
}

/** Monospace-ish working: one line per operation, result right-aligned. */
function MathLine({
  children,
  result,
  strong,
}: {
  children: React.ReactNode;
  result?: string;
  strong?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
      <span className="text-muted">{children}</span>
      {result && <span className={cx("text-ink", strong && "font-semibold")}>{result}</span>}
    </div>
  );
}

function termText(t: CostTerm) {
  return (
    <>
      {int(t.inputTokens)} in × {per1M(t.inputPer1M)} + {int(t.outputTokens)} out
      {t.reasoningMultiplier && <> × {t.reasoningMultiplier} reasoning</>} × {per1M(t.outputPer1M)}
      {t.longContext && " (long-context rate)"}
    </>
  );
}

function CostMath({
  cost,
  automaticNote,
  routed = false,
}: {
  cost: ModelCost;
  automaticNote: string;
  routed?: boolean;
}) {
  return (
    <div className="num mt-2 flex flex-col gap-1">
      {cost.terms.map((t) => (
        <div key={t.modelName} className="flex flex-col gap-0.5">
          <MathLine result={`${perRequest(t.perRequestMicros)} a request`}>
            {routed && <span className="text-ink">{t.modelName}: </span>}
            {termText(t)}
          </MathLine>
          <MathLine result={cents(t.totalMicros)}>× {int(t.requests)} requests</MathLine>
        </div>
      ))}
      {cost.autoCachingMicros > 0 && (
        <MathLine result={`−${cents(cost.autoCachingMicros)}`}>{automaticNote}</MathLine>
      )}
      {(cost.terms.length > 1 || cost.autoCachingMicros > 0) && (
        <MathLine result={`${cents(cost.totalMicros)}/mo`} strong>
          this line a month
        </MathLine>
      )}
    </div>
  );
}

function CachingLines({ math }: { math: CachingMath }) {
  return (
    <div className="num mt-2 flex flex-col gap-0.5">
      <MathLine>
        {int(math.prefixTokens)} of {int(math.inputTokens)} input tokens are the same on every
        request
      </MathLine>
      <MathLine>
        about {math.hitPct}% read from cache at {per1M(math.readPer1M)} instead of{" "}
        {per1M(math.inputPer1M)}
        {math.writePer1M !== math.inputPer1M && <>; cache writes at {per1M(math.writePer1M)}</>}
      </MathLine>
    </div>
  );
}

function BatchLines({ math }: { math: BatchMath }) {
  return (
    <div className="num mt-2 flex flex-col gap-0.5">
      <MathLine>
        {math.batchPct}% of requests can wait: {int(math.requests)} a month
      </MathLine>
      <MathLine>
        {math.offPeak ? "run in off-peak hours" : "sent through the batch API"} at{" "}
        {math.discountPct}% off
      </MathLine>
    </div>
  );
}

function Saving({ micros }: { micros: number }) {
  return (
    <p className="num mt-1 text-right text-sm font-semibold text-accent">
      saves {cents(micros)}/mo
    </p>
  );
}

function FinalCard({
  markerRef,
  walk,
  needsTesting,
  safeMonthlyMicros,
}: {
  markerRef: (el: HTMLElement | null) => void;
  walk: Walkthrough;
  needsTesting: boolean;
  safeMonthlyMicros: number;
}) {
  const saved = walk.currentMicros - walk.optimisedMicros;
  const pct = walk.currentMicros > 0 ? Math.round((saved / walk.currentMicros) * 100) : 0;
  return (
    <div className="rounded-[10px] border-2 border-accent bg-accent-soft p-5 sm:p-6">
      <p ref={markerRef} className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">
        Result
      </p>
      <p className="num mt-1 font-display text-3xl leading-tight text-ink sm:text-4xl">
        {cents(walk.optimisedMicros)}
        <span className="ml-1 font-sans text-base text-muted">/mo</span>
      </p>
      {saved > 0 ? (
        <p className="num mt-2 text-ink/80">
          {cents(walk.currentMicros)} → {cents(walk.optimisedMicros)}:{" "}
          <span className="font-semibold text-accent">
            {cents(saved)} less a month ({pct}%), {formatUsd(saved * 12)} a year
          </span>
          .
        </p>
      ) : (
        <p className="mt-2 text-ink/80">No lever lowers this bill. Nothing to change.</p>
      )}
      {needsTesting && (
        <p className="num mt-3 text-sm text-ink/80">
          This includes a model change marked <span className="text-warn">Needs testing</span>. Try
          your own prompts on it before switching. With no model change at all (the Safe answer) the
          bill is {cents(safeMonthlyMicros)}/mo.
        </p>
      )}
    </div>
  );
}
