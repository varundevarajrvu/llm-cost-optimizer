import { DEFAULT_CATALOG, findModel } from "@/engine/catalog";
import {
  breakEvenRedoPct,
  type Plan,
  PLAN_LEVERS,
  type PlanLever,
  type PlanSettings,
} from "@/engine/plan";

export const LEVER_NAME: Record<PlanLever, string> = {
  responseCache: "Response cache",
  trim: "Shorter prompts",
  model: "Model change",
  prefixCache: "Prefix caching",
  batch: "Batch",
};

/** Dollars with six decimals: exactly the micro-dollars the engine used. */
const usd = (micros: number) => (micros / 1e6).toFixed(6);

/**
 * One CSV cell. Text starting with = + - @, a tab or a return would run as a formula in a
 * spreadsheet, so it gets a leading apostrophe. Numbers are written as numbers.
 */
export function csvCell(v: string | number): string {
  if (typeof v === "number") return String(v);
  const safe = /^\s*[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Rounded down to a tenth: a share the change can still absorb. null = no saving to lose. */
const redoLimit = (p: Plan["lines"][number]) => {
  const pct = breakEvenRedoPct(p.line, p.levers);
  return pct === null ? null : Math.floor(pct * 10) / 10;
};

const strategyText = (p: Plan["lines"][number]) =>
  p.strategy.slices
    .map((s) => {
      const n = findModel(DEFAULT_CATALOG, s.modelId).displayName;
      return p.strategy.slices.length > 1 ? `${Math.round(s.share * 100)}% ${n}` : n;
    })
    .join(" + ");

export function planCsv(plan: Plan): string {
  const head = [
    "Workload",
    "Requests per month",
    "Input tokens",
    "Output tokens",
    "Model today",
    "Planned model",
    "Today USD per month",
    ...PLAN_LEVERS.map((k) => `${LEVER_NAME[k]} saving USD`),
    "Planned USD per month",
    "Quality evidence",
    "Calls redone on today's model %",
    "Model change saves until redone %",
  ];
  const rows = plan.lines.map((p) => [
    p.line.label,
    p.line.requestsPerMonth,
    p.line.avgInputTokens,
    p.line.avgOutputTokens,
    findModel(DEFAULT_CATALOG, p.line.modelId).displayName,
    strategyText(p),
    Number(usd(p.currentMicros)),
    ...PLAN_LEVERS.map((k) => Number(usd(p.savings[k]))),
    Number(usd(p.plannedMicros)),
    p.levers.quality?.candidatePct !== undefined
      ? `${p.levers.quality.candidatePct}% passed (user supplied)`
      : "Not tested",
    p.strategy.kind === "keep" ? "" : p.levers.escalationPct,
    redoLimit(p) ?? "",
  ]);
  const lineSum = plan.lines.reduce((s, l) => s + l.plannedMicros, 0);
  // Hosting is charged once for the whole workload, so it gets its own row.
  if (plan.plannedMicros !== lineSum) {
    const fixed = plan.plannedMicros - lineSum;
    rows.push([
      "Response cache hosting",
      "",
      "",
      "",
      "",
      "",
      0,
      Number(usd(-fixed)),
      0,
      0,
      0,
      0,
      Number(usd(fixed)),
      "",
      "",
      "",
    ]);
  }
  rows.push([
    "Total",
    "",
    "",
    "",
    "",
    "",
    Number(usd(plan.currentMicros)),
    ...PLAN_LEVERS.map((k) => Number(usd(plan.savings[k]))),
    Number(usd(plan.plannedMicros)),
    "",
    "",
    "",
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function planJson(plan: Plan, settings: PlanSettings, pricingVersion: string): string {
  return JSON.stringify(
    {
      tool: "Tokenfloor",
      format: 1,
      pricesCheckedThrough: pricingVersion,
      note: "Modelled at list prices. Quality is untested unless qualityEvidence is present.",
      totals: {
        todayUsd: plan.currentMicros / 1e6,
        plannedUsd: plan.plannedMicros / 1e6,
        savedUsd: plan.savedMicros / 1e6,
        savingsByLeverUsd: Object.fromEntries(PLAN_LEVERS.map((k) => [k, plan.savings[k] / 1e6])),
        modelSavingUsd: {
          cheaperModel: plan.modelSplit.switch / 1e6,
          routing: plan.modelSplit.route / 1e6,
        },
        withMeterlineCommittedUsd: (plan.plannedMicros - plan.committedSavingsMicros) / 1e6,
      },
      settings,
      lines: plan.lines.map((p) => ({
        workload: p.line,
        changes: { ...p.levers, quality: undefined },
        qualityEvidence: p.levers.quality ?? null,
        rejected: p.rejected ?? null,
        plannedModels: p.strategy.slices,
        breakEvenRedoPct: redoLimit(p),
        stagesUsd: p.stages.map((s) => s / 1e6),
      })),
    },
    null,
    2,
  );
}
