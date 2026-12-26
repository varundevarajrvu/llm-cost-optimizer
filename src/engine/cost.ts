import {
  DAYS_PER_MONTH,
  DEFAULT_CACHE_TTL_MINUTES,
  MAX_CACHE_HIT_RATE,
  REASONING_OUTPUT_MULTIPLIER,
} from "@/data/assumptions";
import { type Catalog, findModel } from "./catalog";
import type { ModelPricing, PriceSet, Strategy, WorkloadLine } from "./types";

/** Which optional levers are switched on when costing a strategy. */
export interface LeverFlags {
  /** Turn on opt-in caching (automatic caching is always on — it's already in the bill). */
  optInCaching: boolean;
  /** Send the line's deferrable share through the batch API. */
  batch: boolean;
  /** Price at list with no caching at all, even automatic (to explain today's bill). */
  noCaching?: boolean;
}

export const NO_LEVERS: LeverFlags = { optInCaching: false, batch: false };

const MINUTES_PER_MONTH = DAYS_PER_MONTH * 24 * 60;
const HOURS_PER_MONTH = DAYS_PER_MONTH * 24;

/** Long-context prices apply to the whole request once the prompt crosses the threshold. */
export function priceSetFor(model: ModelPricing, avgInputTokens: number): PriceSet {
  if (model.longContext && avgInputTokens > model.longContext.aboveInputTokens) {
    return model.longContext;
  }
  return model;
}

export function prefixTokens(line: WorkloadLine): number {
  return Math.round((line.avgInputTokens * line.prefixPct) / 100);
}

/**
 * Share of prefix tokens served from cache. The first request in each TTL window writes the
 * cache; later ones in the window read it. With uniform traffic that's
 * 1 − windows/requests, capped at MAX_CACHE_HIT_RATE because real caches miss.
 * Explicit caches that are paid for by the hour don't expire, so they get the cap directly.
 * A rate the user measured (`measuredPct`, 0–100) replaces the estimate, under the same cap.
 */
export function cacheHitRate(
  model: ModelPricing,
  requestsPerMonth: number,
  measuredPct?: number,
): number {
  if (requestsPerMonth <= 0) return 0;
  if (measuredPct !== undefined)
    return Math.min(MAX_CACHE_HIT_RATE, Math.max(0, measuredPct / 100));
  if (model.cacheStoragePer1MPerHour !== undefined) return MAX_CACHE_HIT_RATE;
  const ttl = model.cacheTtlMinutes ?? DEFAULT_CACHE_TTL_MINUTES;
  const windows = MINUTES_PER_MONTH / ttl;
  const rate = 1 - windows / requestsPerMonth;
  return Math.min(MAX_CACHE_HIT_RATE, Math.max(0, rate));
}

export type CacheEligibility = "ok" | "not_available" | "no_prefix" | "below_min_cache";

export function cacheEligibility(model: ModelPricing, prefix: number): CacheEligibility {
  if (model.caching === "none" || model.cacheReadPer1M === undefined) return "not_available";
  if (prefix <= 0) return "no_prefix";
  if (model.minCacheTokens !== undefined && prefix < model.minCacheTokens) {
    return "below_min_cache";
  }
  return "ok";
}

function cachingActive(model: ModelPricing, prefix: number, flags: LeverFlags): boolean {
  if (flags.noCaching || cacheEligibility(model, prefix) !== "ok") return false;
  return model.caching === "automatic" || flags.optInCaching;
}

/**
 * Output tokens we bill for. The user's numbers already include hidden reasoning tokens for
 * the model they run today, so the multiplier only applies to models they'd switch to.
 */
export function billedOutputTokens(
  model: ModelPricing,
  line: WorkloadLine,
  isCurrentModel: boolean,
): number {
  const extra = model.thinkingByDefault && !isCurrentModel ? REASONING_OUTPUT_MULTIPLIER : 1;
  return line.avgOutputTokens * extra;
}

/**
 * Monthly cost, in whole µ$, of sending `requests` of this line's traffic to `model`.
 */
export function sliceCostMicros(
  model: ModelPricing,
  line: WorkloadLine,
  requests: number,
  flags: LeverFlags,
  isCurrentModel: boolean,
): number {
  if (requests <= 0) return 0;

  const p = priceSetFor(model, line.avgInputTokens);
  const outTokens = billedOutputTokens(model, line, isCurrentModel);
  const prefix = prefixTokens(line);

  // Per-request cost in fractional µ$ (tokens × USD-per-1M = µ$).
  const outputCost = outTokens * p.outputPer1M;
  const uncachedReq = line.avgInputTokens * p.inputPer1M + outputCost;

  let cachedReq = uncachedReq;
  let storage = 0;
  const caching = cachingActive(model, prefix, flags);
  if (caching) {
    const hit = cacheHitRate(model, requests, line.cacheHitPct);
    const read = p.cacheReadPer1M ?? p.inputPer1M;
    const write = p.cacheWritePer1M ?? p.inputPer1M;
    cachedReq =
      (line.avgInputTokens - prefix) * p.inputPer1M +
      prefix * (hit * read + (1 - hit) * write) +
      outputCost;
    if (model.cacheStoragePer1MPerHour !== undefined) {
      storage = prefix * model.cacheStoragePer1MPerHour * HOURS_PER_MONTH;
    }
  }

  // The share that can wait goes through the batch API, or, with no batch API, runs in the
  // provider's off-peak hours where every rate (cache hits included) is discounted.
  const offPeak = model.batchDiscount === undefined && model.offPeakDiscount !== undefined;
  const discount = flags.batch ? (model.batchDiscount ?? model.offPeakDiscount ?? 0) : 0;
  const batchShare = discount > 0 ? line.batchPct / 100 : 0;
  const liveRequests = requests * (1 - batchShare);
  const batchRequests = requests * batchShare;

  // When batch and cache discounts don't stack, batched tokens are billed at the batch rate
  // with no cache discount. A sensible team only batches if that's actually cheaper.
  const batchedReq =
    model.batchStacksWithCache || offPeak
      ? cachedReq * (1 - discount)
      : Math.min(cachedReq, uncachedReq * (1 - discount));

  return Math.round(liveRequests * cachedReq + batchRequests * batchedReq + storage);
}

/** Monthly cost of a whole line under a model strategy, in µ$. */
export function strategyCostMicros(
  catalog: Catalog,
  line: WorkloadLine,
  strategy: Strategy,
  flags: LeverFlags,
): number {
  return strategy.slices.reduce((sum, slice) => {
    const model = findModel(catalog, slice.modelId);
    const requests = line.requestsPerMonth * slice.share;
    return sum + sliceCostMicros(model, line, requests, flags, slice.modelId === line.modelId);
  }, 0);
}

/** What the line costs today: current model, list prices, automatic caching only. */
export function currentCostMicros(catalog: Catalog, line: WorkloadLine): number {
  return strategyCostMicros(catalog, line, keepStrategy(line), NO_LEVERS);
}

export function keepStrategy(line: WorkloadLine): Strategy {
  return { kind: "keep", slices: [{ modelId: line.modelId, share: 1 }] };
}
