/**
 * Core types for the cost engine. Everything in src/engine is pure: no I/O, no Date.now(),
 * no network. Money is carried as integer micro-dollars (µ$, 1 USD = 1_000_000 µ$) and only
 * converted to dollars for display.
 */

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** 1 = frontier for this task, 2 = solid, 3 = adequate, 4 = not suitable for this task. */
export type QualityTier = 1 | 2 | 3 | 4;

export type Capability = "tool_calling" | "json_mode";

/** Where the model sits in its provider's own lineup (not a quality judgment). */
export type LineupPosition = "flagship" | "mid" | "small";

/**
 * automatic: the provider caches repeated prefixes without code changes, so the user's
 *   current bill already reflects it and we never claim it as a new saving.
 * opt_in: the user has to mark cache breakpoints / pass a cache key. A real lever.
 * none: the provider offers no prompt caching for this model.
 */
export type CachingMode = "automatic" | "opt_in" | "none";

/** USD per 1M tokens, as published. */
export interface PriceSet {
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M?: number;
  /** Omitted when writes are billed at the normal input rate. */
  cacheWritePer1M?: number;
}

export interface ModelPricing extends PriceSet {
  provider: ProviderId;
  modelId: string;
  displayName: string;
  tier: LineupPosition;
  /**
   * Legacy models can be selected as "what I use today" but are never recommended. Preview
   * models can appear as options (badged) but are never the default pick.
   */
  status: "current" | "legacy" | "preview";
  contextWindow: number;
  caching: CachingMode;
  /** Prefixes shorter than this are never cached. Undefined = provider doesn't publish one. */
  minCacheTokens?: number;
  cacheTtlMinutes?: number;
  /** Explicit-cache storage, USD per 1M cached tokens per hour (Gemini explicit caching). */
  cacheStoragePer1MPerHour?: number;
  /** Fraction off list price for batch requests (0.5 = 50% off). Undefined = no batch API. */
  batchDiscount?: number;
  /** Whether cache-read pricing still applies inside a batch. */
  batchStacksWithCache?: boolean;
  /**
   * Fraction off every rate outside the provider's peak hours (DeepSeek: 0.5). Applied, like
   * batch, only to the share of requests that can wait, and only when there's no batch API.
   */
  offPeakDiscount?: number;
  /** Higher prices that apply to the whole request once the prompt exceeds a threshold. */
  longContext?: PriceSet & { aboveInputTokens: number };
  capabilities: Capability[];
  /** Model reasons by default, billing hidden thinking tokens as output. */
  thinkingByDefault: boolean;
  sourceUrl: string;
  cacheSourceUrl?: string;
  batchSourceUrl?: string;
  /** ISO date (YYYY-MM-DD) the source page was read. */
  checkedAt: string;
  notes?: string[];
}

export interface TierPlacement {
  tier: QualityTier;
  /** The benchmark page the placement rests on (Artificial Analysis model page). */
  sourceUrl: string;
  /** The provider's own description of the model. */
  docsUrl: string;
  /** Artificial Analysis Intelligence Index, when the model has a current score. */
  intelligenceIndex?: number;
  /** true when there's no benchmark score, so the level is our reading of the provider docs. */
  judgment: boolean;
  why: string;
}

/** One line of a workload, e.g. "support bot on model X". Validated by WorkloadLineSchema. */
export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** Share of input tokens that is a repeated prefix (system prompt, shared context), 0–100. */
  prefixPct: number;
  /** Share of requests that can wait up to 24h, 0–100. */
  batchPct: number;
  /**
   * Share of requests easy enough for a small model, 0–90. Omitted = our estimate for the task
   * type (ROUTING_EASY_SHARE); users who know their traffic can set their own.
   */
  easySharePct?: number;
  /**
   * Share of repeated-prefix tokens read from cache, 0–95, measured by the user. Omitted = the
   * engine works it out from volume. Either way MAX_CACHE_HIT_RATE is the ceiling.
   */
  cacheHitPct?: number;
}

export type StrategyKind = "keep" | "switch" | "route";

/** How traffic for one line is spread across models. Shares sum to 1. */
export interface Strategy {
  kind: StrategyKind;
  slices: { modelId: string; share: number }[];
}

export type LeverKey = "switch" | "route" | "caching" | "batch";

export type LeverStatus =
  | "applied"
  | "not_available" // provider/model has no such feature
  | "already_included" // automatic caching is already in today's bill
  | "below_min_cache" // prefix shorter than the provider's minimum
  | "no_prefix"
  | "no_batchable_share"
  | "not_worth_it" // enabling it would cost more than it saves
  | "not_chosen"; // a different model strategy won

export interface LeverOutcome {
  key: LeverKey;
  status: LeverStatus;
  /** Marginal saving in the order levers are applied. Always >= 0. */
  savingsMicros: number;
  note: string;
}

export interface ModelOption {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  qualityTier: QualityTier;
  /** Cost of running the whole line on this model with every free lever applied. */
  monthlyMicros: number;
  /** Saving vs today, as a whole percentage (negative = more expensive). */
  savingPct: number;
  /** What you give up or have to do to switch. */
  tradeOffs: string[];
  /** Artificial Analysis Intelligence Index of today's model and this one, when both are scored. */
  qualityScore?: { from: number; to: number };
  /** No benchmark score for one of the two models: the tier is our reading of provider docs. */
  judgment: boolean;
  preview: boolean;
}

export type BucketKey = "safe" | "lowRisk" | "needsTesting";

/** One answer for a line: its strategy, cost, saving, and that saving split by lever. */
export interface Bucket {
  key: BucketKey;
  strategy: Strategy;
  monthlyMicros: number;
  savingsMicros: number;
  /** In lever order; adds up to savingsMicros exactly. */
  byLever: { model: number; caching: number; batch: number };
}

/** Same model / same provider / anything goes. null = no option in that bucket beats the safer one. */
export interface LineBuckets {
  safe: Bucket;
  lowRisk: Bucket | null;
  needsTesting: Bucket | null;
}

export interface LineResult {
  lineId: string;
  label: string;
  taskType: TaskType;
  currentModelId: string;
  strategy: Strategy;
  /** Cost after each stage, in lever order. */
  stages: {
    /** Today's model at list price with no caching at all. */
    list: number;
    current: number;
    afterModel: number;
    afterCaching: number;
    afterBatch: number;
  };
  levers: LeverOutcome[];
  /** Meterline committed-capacity discount on the optimised spend. Reported separately. */
  committedSavingsMicros: number;
  options: ModelOption[];
  buckets: LineBuckets;
  /** Which bucket this line's recommendation is in. */
  recommendation: BucketKey;
  reason: string;
  warnings: string[];
}

export interface WorkloadResult {
  pricingVersion: string;
  lines: LineResult[];
  totals: {
    currentMicros: number;
    optimisedMicros: number;
    /** current − optimised, from free levers only (no Meterline discount). */
    monthlySavingsMicros: number;
    annualSavingsMicros: number;
    committedSavingsMicros: number;
    withMeterlineMicros: number;
    byLever: Record<LeverKey, number>;
    /**
     * Each bucket across the workload. A line without an option in a bucket counts at its next
     * safer answer, so "low risk" never assumes a switch that wasn't offered. `lines` = how many
     * lines have their own option in the bucket.
     */
    buckets: Record<BucketKey, { monthlyMicros: number; savingsMicros: number; lines: number }>;
  };
  /** Savings too small to be worth acting on: say so instead of inventing savings. */
  alreadyEfficient: boolean;
  /** Savings big enough to offer a call with Meterline. */
  highSavings: boolean;
}
