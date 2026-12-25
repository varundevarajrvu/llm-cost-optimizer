import {
  FRONTIER_INDEX,
  MAX_INDEX_DROP,
  MIN_MODEL_CHANGE_SAVING,
  routingShare,
} from "@/data/assumptions";
import { type Catalog, findModel } from "./catalog";
import { currentCostMicros, keepStrategy, NO_LEVERS, strategyCostMicros } from "./cost";
import type {
  Capability,
  ModelPricing,
  QualityRequirement,
  QualityTier,
  Strategy,
  TaskType,
  WorkloadLine,
} from "./types";

/** Worst tier each quality requirement accepts. */
export const MAX_TIER: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: 1,
  good_enough: 2,
  cheapest_that_works: 3,
};

/** Easy requests may go to a model up to this tier when routing. */
const ROUTING_TARGET_MAX_TIER: QualityTier = 3;

export function requiredCapabilities(task: TaskType): Capability[] {
  if (task === "agentic_multistep") return ["tool_calling"];
  if (task === "classification_extraction") return ["json_mode"];
  return [];
}

export type ExclusionReason =
  "legacy" | "tier" | "quality_gap" | "no_benchmark" | "context_window" | "capability";

/** Why a model can't take this line, or null if it can. */
export function exclusionReason(
  catalog: Catalog,
  model: ModelPricing,
  line: WorkloadLine,
  maxTier: QualityTier,
): ExclusionReason | null {
  if (model.status === "legacy") return "legacy";
  if (catalog.tierOf(model.modelId, line.taskType) > maxTier) return "tier";
  const gap = qualityGapReason(catalog, model, line);
  if (gap) return gap;
  if (model.contextWindow < line.avgInputTokens + line.avgOutputTokens) return "context_window";
  const caps = requiredCapabilities(line.taskType);
  if (!caps.every((c) => model.capabilities.includes(c))) return "capability";
  return null;
}

/**
 * Tiers are coarse, so a benchmark score backs them up when both models have one:
 * - never suggest a drop of more than MAX_INDEX_DROP (unless "cheapest that works");
 * - "top models only" needs FRONTIER_INDEX+, or at least today's score if today's model is
 *   below that; a model with no score can't be suggested under it.
 */
function qualityGapReason(
  catalog: Catalog,
  model: ModelPricing,
  line: WorkloadLine,
): "quality_gap" | "no_benchmark" | null {
  const current = catalog.indexOf(line.modelId);
  const candidate = catalog.indexOf(model.modelId);
  if (line.quality === "must_stay_frontier") {
    if (candidate === undefined) return "no_benchmark";
    const floor = current !== undefined && current < FRONTIER_INDEX ? current : FRONTIER_INDEX;
    if (candidate < floor) return "quality_gap";
  }
  if (line.quality === "cheapest_that_works") return null;
  if (current !== undefined && candidate !== undefined && current - candidate > MAX_INDEX_DROP) {
    return "quality_gap";
  }
  return null;
}

/**
 * A model can be listed as an option yet never picked for you: previews, and, wherever the
 * 8-point rule applies, models with no benchmark score (the rule can't be checked for them).
 */
export function autoPickable(catalog: Catalog, model: ModelPricing, line: WorkloadLine): boolean {
  if (model.status === "preview") return false;
  return line.quality === "cheapest_that_works" || catalog.indexOf(model.modelId) !== undefined;
}

/**
 * "Low risk" is about quality, not just the provider: a benchmark score no more than
 * MAX_INDEX_DROP below today's, whatever quality bar the user picked. With no score for
 * today's model, the candidate's tier must be at least as good instead.
 */
export function isLowRiskSwitch(
  catalog: Catalog,
  model: ModelPricing,
  line: WorkloadLine,
): boolean {
  const cur = findModel(catalog, line.modelId);
  const candidate = catalog.indexOf(model.modelId);
  if (model.provider !== cur.provider || candidate === undefined) return false;
  const current = catalog.indexOf(cur.modelId);
  if (current !== undefined) return current - candidate <= MAX_INDEX_DROP;
  return catalog.tierOf(model.modelId, line.taskType) <= catalog.tierOf(cur.modelId, line.taskType);
}

export function eligibleModels(
  catalog: Catalog,
  line: WorkloadLine,
  maxTier: QualityTier,
): ModelPricing[] {
  return catalog.models.filter(
    (m) => m.modelId !== line.modelId && exclusionReason(catalog, m, line, maxTier) === null,
  );
}

export interface PricedStrategy {
  strategy: Strategy;
  /** Model change only, no optional levers. */
  modelOnlyMicros: number;
  /** With opt-in caching if it helps, then batch. */
  bestMicros: number;
  optInCaching: boolean;
}

/**
 * Cost a strategy with each optional lever on only if it lowers the bill. Caching is decided
 * before batch because batch discounts apply to the (possibly cached) price.
 */
export function priceStrategy(
  catalog: Catalog,
  line: WorkloadLine,
  strategy: Strategy,
): PricedStrategy {
  const modelOnly = strategyCostMicros(catalog, line, strategy, NO_LEVERS);
  const withCache = strategyCostMicros(catalog, line, strategy, {
    optInCaching: true,
    batch: false,
  });
  const optInCaching = withCache < modelOnly;
  const best = strategyCostMicros(catalog, line, strategy, { optInCaching, batch: true });
  return { strategy, modelOnlyMicros: modelOnly, bestMicros: best, optInCaching };
}

function switchStrategy(modelId: string): Strategy {
  return { kind: "switch", slices: [{ modelId, share: 1 }] };
}

/** Costs within this share of each other count as a tie. */
const TIE = 0.01;

/**
 * The cheapest option. Within 1% of each other, prefer the stronger model (higher Intelligence
 * Index), then the one listed first: the catalog lists each provider's newer models first, so
 * Opus 5.6 wins over Opus 5.5 at the same price. Keep always wins a tie with a change.
 */
function cheapest(options: PricedStrategy[], catalog?: Catalog): PricedStrategy | undefined {
  const score = (o: PricedStrategy) =>
    o.strategy.kind === "keep"
      ? Infinity
      : (catalog?.indexOf(o.strategy.slices.at(-1)!.modelId) ?? -1);
  return options.reduce<PricedStrategy | undefined>((best, o) => {
    if (best === undefined) return o;
    const tie =
      Math.abs(o.bestMicros - best.bestMicros) <= TIE * Math.min(o.bestMicros, best.bestMicros);
    if (!tie) return o.bestMicros < best.bestMicros ? o : best;
    return score(o) > score(best) ? o : best;
  }, undefined);
}

/**
 * Compare the three mutually exclusive model strategies and keep the cheapest:
 *   keep   — stay on the current model
 *   switch — move all traffic to the cheapest model that meets the quality bar
 *   route  — keep the current model for hard requests, send the easy share to a small model
 * A switch or route must be cheaper on its own (before caching/batch). Otherwise the
 * "model" lever could show a negative saving that caching then hides.
 * Ties go to keep: no change beats a change that saves nothing.
 */
export function chooseStrategy(catalog: Catalog, line: WorkloadLine): PricedStrategy {
  const keep = priceStrategy(catalog, line, keepStrategy(line));
  const baseline = currentCostMicros(catalog, line);
  const viable = (s: PricedStrategy) => s.modelOnlyMicros <= baseline;

  const switches = eligibleModels(catalog, line, MAX_TIER[line.quality])
    .filter((m) => autoPickable(catalog, m, line))
    .map((m) => priceStrategy(catalog, line, switchStrategy(m.modelId)))
    .filter(viable);

  const candidates = [keep, ...switches];
  const route = bestRoute(catalog, line);
  if (route && viable(route)) candidates.push(route);

  const winner = cheapest(candidates, catalog) ?? keep;
  // A change of model has to be worth the migration effort, not just a few cents cheaper.
  const worthIt = keep.bestMicros - winner.bestMicros >= keep.bestMicros * MIN_MODEL_CHANGE_SAVING;
  return winner !== keep && worthIt ? winner : keep;
}

/**
 * Routing is off for must_stay_frontier: every request must stay on a tier-1 model. It also
 * needs the current model to meet the bar, because it keeps handling the hard requests.
 */
export function bestRoute(catalog: Catalog, line: WorkloadLine): PricedStrategy | undefined {
  if (line.quality === "must_stay_frontier") return undefined;
  if (catalog.tierOf(line.modelId, line.taskType) > MAX_TIER[line.quality]) return undefined;
  const share = routingShare(line);
  if (share <= 0) return undefined;
  // 1 − 0.7 is 0.30000000000000004 in floating point; keep the shown share clean.
  const hardShare = Math.round((1 - share) * 10_000) / 10_000;
  const currentPrice = findModel(catalog, line.modelId).inputPer1M;
  const routes = eligibleModels(catalog, line, ROUTING_TARGET_MAX_TIER)
    .filter((m) => autoPickable(catalog, m, line) && m.inputPer1M < currentPrice)
    .map((m) =>
      priceStrategy(catalog, line, {
        kind: "route",
        slices: [
          { modelId: line.modelId, share: hardShare },
          { modelId: m.modelId, share },
        ],
      }),
    );
  return cheapest(routes, catalog);
}

/** Alternatives that meet the quality bar, cheapest first, each with every free lever on. */
export function rankOptions(catalog: Catalog, line: WorkloadLine): PricedStrategy[] {
  return eligibleModels(catalog, line, MAX_TIER[line.quality])
    .map((m) => priceStrategy(catalog, line, switchStrategy(m.modelId)))
    .sort((a, b) => a.bestMicros - b.bestMicros);
}
