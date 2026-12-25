import { makeCatalog } from "@/engine/catalog";
import type { ModelPricing, QualityTier, TaskType, WorkloadLine } from "@/engine/types";

/**
 * Made-up models with round prices so every expected number in the tests can be checked by
 * hand. Prices are USD per 1M tokens, so cost in µ$ = tokens × price.
 */
const base = {
  status: "current",
  thinkingByDefault: false,
  capabilities: ["tool_calling", "json_mode"],
  sourceUrl: "https://example.com/pricing",
  checkedAt: "2026-12-21",
} as const;

export const BIG: ModelPricing = {
  ...base,
  capabilities: ["tool_calling", "json_mode"],
  provider: "anthropic",
  modelId: "big",
  displayName: "Big",
  tier: "flagship",
  inputPer1M: 10,
  outputPer1M: 30,
  cacheReadPer1M: 1,
  cacheWritePer1M: 12.5,
  contextWindow: 200_000,
  caching: "opt_in",
  minCacheTokens: 1024,
  cacheTtlMinutes: 5,
  batchDiscount: 0.5,
  batchStacksWithCache: true,
};

export const MID: ModelPricing = {
  ...base,
  capabilities: ["tool_calling", "json_mode"],
  provider: "anthropic",
  modelId: "mid",
  displayName: "Mid",
  tier: "mid",
  inputPer1M: 2,
  outputPer1M: 6,
  cacheReadPer1M: 0.2,
  cacheWritePer1M: 2.5,
  contextWindow: 200_000,
  caching: "opt_in",
  minCacheTokens: 1024,
  cacheTtlMinutes: 5,
  batchDiscount: 0.5,
  batchStacksWithCache: true,
};

/** Automatic caching, no write premium, batch that does NOT stack with caching (Groq-style). */
export const SMALL: ModelPricing = {
  ...base,
  capabilities: ["json_mode"],
  provider: "groq",
  modelId: "small",
  displayName: "Small",
  tier: "small",
  inputPer1M: 0.5,
  outputPer1M: 1.5,
  cacheReadPer1M: 0.25,
  contextWindow: 32_000,
  caching: "automatic",
  minCacheTokens: 1024,
  cacheTtlMinutes: 5,
  batchDiscount: 0.5,
  batchStacksWithCache: false,
};

const TIERS: Record<string, Record<TaskType, QualityTier>> = {
  big: {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 1,
    rag_qa: 1,
    agentic_multistep: 1,
  },
  mid: {
    chat: 2,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 2,
    rag_qa: 2,
    agentic_multistep: 2,
  },
  small: {
    chat: 3,
    classification_extraction: 2,
    summarisation: 3,
    code_generation: 4,
    rag_qa: 3,
    agentic_multistep: 4,
  },
};

/** Every fixture model gets the same benchmark score, so only tiers and prices decide. */
export function fixtureCatalog(models: ModelPricing[] = [BIG, MID, SMALL]) {
  return makeCatalog(
    models,
    (id, task) => TIERS[id][task],
    "test",
    () => 60,
  );
}

export function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "l1",
    label: "Test line",
    modelId: "big",
    requestsPerMonth: 1000,
    avgInputTokens: 1000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "must_stay_frontier",
    prefixPct: 0,
    batchPct: 0,
    ...overrides,
  };
}
