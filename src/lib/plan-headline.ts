import { HONEST_THRESHOLD_USD } from "@/data/assumptions";
import { formatUsd } from "@/engine/money";
import type { Plan } from "@/engine/plan";

/** Cents only below $1,000, where they matter. */
export const planUsd = (micros: number) => formatUsd(micros, { cents: Math.abs(micros) < 1e9 });

export interface PlanHeadline {
  title: string;
  /** Second line for a plan that saves nothing yet. Empty once something is saved. */
  note: string;
}

/**
 * The first thing the plan says. Before anything saves money it leads with the best scenario on
 * the page, unless none reaches the threshold below which we call the setup lean.
 */
export function planHeadline(
  plan: Pick<Plan, "currentMicros" | "plannedMicros" | "savedMicros">,
  /** The most any scenario on the page saves in a month. */
  bestMicros: number,
): PlanHeadline {
  if (plan.savedMicros > 0) {
    // Same precision on both sides; cents only when whole dollars would hide the change.
    const cents = plan.plannedMicros < 100e6 || plan.savedMicros < 1e6;
    const show = (n: number) => formatUsd(n, { cents });
    return {
      title: `Pay ${show(plan.plannedMicros)} instead of ${show(plan.currentMicros)}`,
      note: "",
    };
  }
  const canSave = bestMicros >= HONEST_THRESHOLD_USD * 1e6;
  if (plan.savedMicros < 0) {
    return {
      title: `This plan costs ${planUsd(-plan.savedMicros)} more than today`,
      note: canSave ? `Another scenario below saves ${planUsd(bestMicros)} a month.` : "",
    };
  }
  if (canSave) {
    const year = formatUsd(bestMicros * 12, { cents: false });
    return {
      title: `You could save ${planUsd(bestMicros)} a month, ${year} a year`,
      note: `You pay ${planUsd(plan.currentMicros)} a month today. Switch on the changes below.`,
    };
  }
  return {
    title: `Stay at ${planUsd(plan.currentMicros)} a month`,
    note:
      bestMicros > 0
        ? `Your setup is already lean. The best scenario saves less than $${HONEST_THRESHOLD_USD} a month.`
        : "Your setup is already lean. At today’s prices we found nothing cheaper that meets your quality bar.",
  };
}
