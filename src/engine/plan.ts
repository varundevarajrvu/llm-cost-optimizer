import { COMMITTED_DISCOUNT } from "@/data/assumptions";
import { type Catalog, DEFAULT_CATALOG, findModel } from "./catalog";
import {
  billedOutputTokens,
  cacheEligibility,
  cacheHitRate,
  currentCostMicros,
  keepStrategy,
  NO_LEVERS,
  prefixTokens,
  priceSetFor,
  strategyCostMicros,
} from "./cost";
import { analyzeLine } from "./analyze";
import { usdToMicros } from "./money";
import type { LineResult, Strategy, WorkloadLine } from "./types";

/**
 * The savings plan: what a workload costs once chosen changes are switched on, in the order a
 * request meets them:
 *   response cache → trim context → model → prefix cache → batch
 * Every stage is recomputed from scratch on the previous stage's traffic, never by multiplying
 * discounts, so each saving is a whole-micro-dollar difference and they add up exactly. A saving
 * can be negative (a cache that costs more than it avoids); we show that instead of hiding it.
 */

export const PLAN_LEVERS = ["responseCache", "trim", "model", "prefixCache", "batch"] as const;
export type PlanLever = (typeof PLAN_LEVERS)[number];

/** keep today's model, the engine's low-risk or needs-testing answer, or a model by id. */
export type ModelChoice =
  | { kind: "keep" }
  | { kind: "lowRisk" }
  | { kind: "needsTesting" }
  | { kind: "model"; modelId: string };

/** Results of the user's own evaluation. Absent = quality unknown, and we say so. */
export interface QualityEvidence {
  requiredPct: number;
  currentPct?: number;
  candidatePct?: number;
  sampleSize?: number;
}

export interface LineLevers {
  /** Share of requests answered from a response cache, 0–95. */
  hitPct: number;
  /** Tokens removed from every remaining request. Taken from the part that isn't a prefix first. */
  trimTokens: number;
  model: ModelChoice;
  prefixCache: boolean;
  batch: boolean;
  /**
   * Share of the requests sent to a new model that fail checks and run again on today's model,
   * 0–100. Applies to a switch and to the routed share alike.
   */
  escalationPct: number;
  quality?: QualityEvidence;
}

export interface PlanSettings {
  /** Cache hosting, USD a month, charged once when any line uses a response cache. */
  cacheFixedUsd: number;
  /** Embedding and lookup, USD per 1,000 requests; paid on hits and misses alike. */
  lookupUsdPer1k: number;
}

export const DEFAULT_SETTINGS: PlanSettings = { cacheFixedUsd: 0, lookupUsdPer1k: 0 };

export const NO_CHANGES: LineLevers = {
  hitPct: 0,
  trimTokens: 0,
  model: { kind: "keep" },
  prefixCache: false,
  batch: false,
  escalationPct: 0,
};

export interface LinePlan {
  line: WorkloadLine;
  result: LineResult;
  levers: LineLevers;
  strategy: Strategy;
  /** Cost after each stage; stages[0] is today. */
  stages: number[];
  savings: Record<PlanLever, number>;
  currentMicros: number;
  plannedMicros: number;
  /** Meterline's assumed discount on what this line still pays for models. Never in `savings`. */
  committedSavingsMicros: number;
  /** Requests a month that still reach a model. */
  modelRequests: number;
  /** Set when the user's own pass rate rules the model change out. */
  rejected?: string;
  /** Micro-dollars per successful task, only when the pass rates were measured. */
  costPerSuccess?: { today?: number; planned?: number };
}

export interface Plan {
  lines: LinePlan[];
  /** Today, then the whole workload after each lever, fixed cache cost included. */
  stages: number[];
  savings: Record<PlanLever, number>;
  /** savings.model in its two forms: whole lines moved, and only easy requests moved. */
  modelSplit: ModelSplit;
  currentMicros: number;
  plannedMicros: number;
  savedMicros: number;
  /** What Meterline committed capacity would take off on top. Reported apart from savedMicros. */
  committedSavingsMicros: number;
}

export interface ModelSplit {
  switch: number;
  route: number;
}

/** Remove tokens from the changing part first; only then from the repeated prefix. */
export function trimLine(line: WorkloadLine, trimTokens: number): WorkloadLine {
  const cut = Math.min(Math.max(0, Math.round(trimTokens)), line.avgInputTokens - 1);
  if (cut === 0) return line;
  const input = line.avgInputTokens - cut;
  const prefix = Math.min(prefixTokens(line), input);
  return { ...line, avgInputTokens: input, prefixPct: (prefix / input) * 100 };
}

function strategyFor(result: LineResult, line: WorkloadLine, choice: ModelChoice): Strategy {
  switch (choice.kind) {
    case "keep":
      return keepStrategy(line);
    case "lowRisk":
      return (result.buckets.lowRisk ?? result.buckets.safe).strategy;
    case "needsTesting":
      return (result.buckets.needsTesting ?? result.buckets.lowRisk ?? result.buckets.safe)
        .strategy;
    case "model":
      return choice.modelId === line.modelId
        ? keepStrategy(line)
        : { kind: "switch", slices: [{ modelId: choice.modelId, share: 1 }] };
  }
}

/** Requests the new model gets wrong are repeated on today's model: a real cost of changing. */
function escalationMicros(
  catalog: Catalog,
  line: WorkloadLine,
  strategy: Strategy,
  pct: number,
  flags: { optInCaching: boolean; batch: boolean },
): number {
  if (strategy.kind === "keep" || pct <= 0) return 0;
  // A switch sends everything to the new model; a route only its second slice.
  const share = strategy.kind === "route" ? strategy.slices[1].share : 1;
  const requests = line.requestsPerMonth * share * (Math.min(100, pct) / 100);
  return strategyCostMicros(
    catalog,
    { ...line, requestsPerMonth: requests },
    keepStrategy(line),
    flags,
  );
}

export function planLine(
  line: WorkloadLine,
  levers: LineLevers,
  settings: PlanSettings = DEFAULT_SETTINGS,
  catalog: Catalog = DEFAULT_CATALOG,
): LinePlan {
  const result = analyzeLine(line, catalog);
  const current = currentCostMicros(catalog, line);

  const hit = Math.min(95, Math.max(0, levers.hitPct)) / 100;
  const lookup =
    hit > 0 ? Math.round((line.requestsPerMonth / 1000) * usdToMicros(settings.lookupUsdPer1k)) : 0;
  const missed: WorkloadLine =
    hit > 0 ? { ...line, requestsPerMonth: line.requestsPerMonth * (1 - hit) } : line;
  const afterCache = currentCostMicros(catalog, missed) + lookup;

  const trimmed = trimLine(missed, levers.trimTokens);
  const afterTrim = currentCostMicros(catalog, trimmed) + lookup;

  let strategy = strategyFor(result, line, levers.model);
  let rejected: string | undefined;
  const q = levers.quality;
  if (strategy.kind !== "keep" && q?.candidatePct !== undefined && q.candidatePct < q.requiredPct) {
    const name = findModel(catalog, strategy.slices.at(-1)!.modelId).displayName;
    rejected = `${name} fails quality threshold: ${q.candidatePct}% passed, ${q.requiredPct}% required`;
    strategy = keepStrategy(line);
  }

  const cost = (flags: { optInCaching: boolean; batch: boolean }) =>
    strategyCostMicros(catalog, trimmed, strategy, flags) +
    escalationMicros(catalog, trimmed, strategy, levers.escalationPct, flags) +
    lookup;
  const afterModel = cost(NO_LEVERS);
  // Opt-in caching is only used where it lowers the bill: writes can cost more than reads save.
  const cached = levers.prefixCache ? cost({ optInCaching: true, batch: false }) : afterModel;
  const optInCaching = cached < afterModel;
  const afterPrefix = optInCaching ? cached : afterModel;
  const afterBatch = levers.batch ? cost({ optInCaching, batch: true }) : afterPrefix;

  const stages = [current, afterCache, afterTrim, afterModel, afterPrefix, afterBatch];
  const savings = Object.fromEntries(
    PLAN_LEVERS.map((k, i) => [k, stages[i] - stages[i + 1]]),
  ) as Record<PlanLever, number>;

  const perSuccess = (micros: number, pct: number | undefined) =>
    pct ? micros / (line.requestsPerMonth * (pct / 100)) : undefined;
  const plannedPass = strategy.kind === "keep" ? q?.currentPct : q?.candidatePct;

  return {
    line,
    result,
    levers,
    strategy,
    stages,
    savings,
    currentMicros: current,
    plannedMicros: afterBatch,
    committedSavingsMicros: Math.round((afterBatch - lookup) * COMMITTED_DISCOUNT),
    modelRequests: missed.requestsPerMonth,
    rejected,
    costPerSuccess: q
      ? { today: perSuccess(current, q.currentPct), planned: perSuccess(afterBatch, plannedPass) }
      : undefined,
  };
}

export function buildPlan(
  items: { line: WorkloadLine; levers: LineLevers }[],
  settings: PlanSettings = DEFAULT_SETTINGS,
  catalog: Catalog = DEFAULT_CATALOG,
): Plan {
  const lines = items.map((i) => planLine(i.line, i.levers, settings, catalog));
  const fixed = lines.some((l) => l.levers.hitPct > 0) ? usdToMicros(settings.cacheFixedUsd) : 0;
  const stages = Array.from({ length: PLAN_LEVERS.length + 1 }, (_, i) =>
    lines.reduce((sum, l) => sum + l.stages[i], i > 0 ? fixed : 0),
  );
  const savings = Object.fromEntries(
    PLAN_LEVERS.map((k, i) => [k, stages[i] - stages[i + 1]]),
  ) as Record<PlanLever, number>;
  const plannedMicros = stages.at(-1)!;
  const routed = lines.reduce(
    (sum, l) => sum + (l.strategy.kind === "route" ? l.savings.model : 0),
    0,
  );
  return {
    lines,
    stages,
    savings,
    modelSplit: {
      switch: savings.model - routed,
      route: routed,
    },
    currentMicros: stages[0],
    plannedMicros,
    savedMicros: stages[0] - plannedMicros,
    committedSavingsMicros: lines.reduce((sum, l) => sum + l.committedSavingsMicros, 0),
  };
}

/**
 * Share of calls sent to the new model that can be redone on today's model before the line's
 * model change stops saving money, 0–100. null = the change saves nothing to begin with.
 * Solved on the plan's own stage costs, because redone calls hit the cache at a different rate
 * than the full traffic does, so the cost isn't a straight line.
 */
export function breakEvenRedoPct(
  line: WorkloadLine,
  levers: LineLevers,
  settings: PlanSettings = DEFAULT_SETTINGS,
  catalog: Catalog = DEFAULT_CATALOG,
): number | null {
  const plan = planLine(line, { ...levers, escalationPct: 0 }, settings, catalog);
  const saving = plan.savings.model;
  if (plan.strategy.kind === "keep" || saving <= 0) return null;
  const reached = trimLine({ ...line, requestsPerMonth: plan.modelRequests }, levers.trimTokens);
  const redone = (pct: number) => escalationMicros(catalog, reached, plan.strategy, pct, NO_LEVERS);
  if (redone(100) <= saving) return 100;
  let low = 0;
  let high = 100;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (redone(mid) <= saving) low = mid;
    else high = mid;
  }
  return low;
}

// ── Baseline breakdown ──────────────────────────────────────────────────────────────────────

export interface CostSplit {
  freshInput: number;
  cachedInput: number;
  output: number;
}

/** Today's bill for one line, split into where the money goes. Sums to currentCostMicros. */
export function splitCost(line: WorkloadLine, catalog: Catalog = DEFAULT_CATALOG): CostSplit {
  const total = currentCostMicros(catalog, line);
  const model = findModel(catalog, line.modelId);
  const p = priceSetFor(model, line.avgInputTokens);
  const output = Math.round(
    line.requestsPerMonth * billedOutputTokens(model, line, true) * p.outputPer1M,
  );
  const prefix = prefixTokens(line);
  const cachedNow = model.caching === "automatic" && cacheEligibility(model, prefix) === "ok";
  const fresh = cachedNow
    ? Math.round(line.requestsPerMonth * (line.avgInputTokens - prefix) * p.inputPer1M)
    : total - output;
  return { freshInput: fresh, cachedInput: total - output - fresh, output };
}

/** The cache-hit share in today's bill (the user's, or our estimate), when the provider caches on its own. */
export function assumedHitRate(
  line: WorkloadLine,
  catalog: Catalog = DEFAULT_CATALOG,
): number | null {
  const model = findModel(catalog, line.modelId);
  if (model.caching !== "automatic") return null;
  if (cacheEligibility(model, prefixTokens(line)) !== "ok") return null;
  return cacheHitRate(model, line.requestsPerMonth, line.cacheHitPct);
}

// ── What-if ─────────────────────────────────────────────────────────────────────────────────

export interface WhatIf {
  volumePct: number;
  inputPct: number;
  outputPct: number;
}
export const NO_WHAT_IF: WhatIf = { volumePct: 100, inputPct: 100, outputPct: 100 };

/** The same workload with its volume or lengths scaled; 100 = as entered. */
export function scaleLine(line: WorkloadLine, w: WhatIf): WorkloadLine {
  const scale = (n: number, pct: number) => Math.max(1, Math.round((n * pct) / 100));
  return {
    ...line,
    requestsPerMonth: scale(line.requestsPerMonth, w.volumePct),
    avgInputTokens: scale(line.avgInputTokens, w.inputPct),
    avgOutputTokens: scale(line.avgOutputTokens, w.outputPct),
  };
}

/** Lowest hit rate, in percent, at which a response cache pays for itself. null = never. */
export function breakEvenHitPct(
  line: WorkloadLine,
  settings: PlanSettings,
  catalog: Catalog = DEFAULT_CATALOG,
): number | null {
  const current = currentCostMicros(catalog, line);
  const overhead =
    usdToMicros(settings.cacheFixedUsd) +
    (line.requestsPerMonth / 1000) * usdToMicros(settings.lookupUsdPer1k);
  if (current <= 0) return null;
  const pct = (overhead / current) * 100;
  return pct <= 95 ? pct : null;
}
