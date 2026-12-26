"use client";

import { COMMITTED_DISCOUNT, HIGH_SAVINGS_USD, HONEST_THRESHOLD_USD } from "@/data/assumptions";
import { formatUsd } from "@/engine/money";
import type { Plan } from "@/engine/plan";
import type { WorkloadLine } from "@/engine/types";
import { reportLinker } from "@/lib/api-client";
import { BRAND } from "@/lib/brand";
import { LeadForm } from "../results/LeadForm";
import { PriceAlertForm } from "../results/PriceAlertForm";
import { Card } from "../ui";

/**
 * What to do with the result, by how much there is to save: a call with Meterline when it is a
 * lot, price-drop alerts when it is almost nothing, and the emailed report every time.
 */
export function NextStep({
  plan,
  bestMicros,
  lines,
}: {
  plan: Plan;
  /** The most any scenario on the page saves in a month, this plan included. */
  bestMicros: number;
  lines: WorkloadLine[];
}) {
  const getReport = () => reportLinker.ensure(lines, true);

  if (bestMicros > HIGH_SAVINGS_USD * 1e6) {
    const left = plan.plannedMicros - plan.committedSavingsMicros;
    return (
      <section
        aria-labelledby="next-step"
        className="on-sky no-print grid gap-8 rounded-panel bg-[#0b2c5c] p-5 text-white sm:p-8 lg:grid-cols-[1fr_1.3fr] lg:gap-12"
      >
        <div>
          <h2 id="next-step" className="font-display text-3xl">
            Take more off with {BRAND.partner}
          </h2>
          <p className="mt-3 text-lg text-white/90">
            Your biggest scenario saves {formatUsd(bestMicros, { cents: false })} a month. At that
            size, committed capacity is worth a conversation too.
          </p>
          <p className="mt-3 text-white/85">
            At an assumed flat {COMMITTED_DISCOUNT * 100}% off list price, the plan above would go
            from {formatUsd(plan.plannedMicros, { cents: true })} to{" "}
            {formatUsd(left, { cents: true })} a month. Everything else in the plan works without
            it.
          </p>
          <p className="mt-6 text-sm text-white/75">
            {BRAND.partner} is the fictional company this project was built for, so call requests go
            to the person who made this site.
          </p>
        </div>
        <div className="rounded-control bg-surface p-5 text-ink [--focus:var(--accent)] sm:p-6">
          <LeadForm getReport={getReport} offerCall />
        </div>
      </section>
    );
  }

  return (
    <>
      {bestMicros < HONEST_THRESHOLD_USD * 1e6 && (
        <Card className="no-print grid gap-5 p-5 sm:p-6 lg:grid-cols-2 lg:items-center lg:gap-12">
          <div>
            <h2 className="font-display text-2xl">Your setup is already lean</h2>
            <p className="mt-2 text-muted">
              No scenario saves ${HONEST_THRESHOLD_USD} a month, so leave it alone. We can tell you
              when a price drops for the models you use.
            </p>
          </div>
          <PriceAlertForm modelIds={[...new Set(lines.map((l) => l.modelId))]} />
        </Card>
      )}
      <Card className="no-print grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_1.6fr] lg:gap-12">
        <div>
          <h2 className="font-display text-2xl">Email yourself this report</h2>
          <p className="mt-2 text-muted">
            You get the headline numbers, what to change for each workload, and a link you can
            forward.
          </p>
        </div>
        <LeadForm getReport={getReport} />
      </Card>
    </>
  );
}
