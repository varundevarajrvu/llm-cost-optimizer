import type { TaskType } from "@/engine/types";

/**
 * Every number the engine uses that is NOT a published price lives here, with the reason.
 * The UI's "How we calculated this" panel and ARCHITECTURE.md read from this file.
 */

export const DAYS_PER_MONTH = 30;

/** Meterline committed-capacity discount. Flat, per the brief. Applied last, shown separately. */
export const COMMITTED_DISCOUNT = 0.2;

/**
 * Share of requests that are "easy" enough to route to a small model, by task type.
 * Judgment calls, kept deliberately conservative:
 * - classification/extraction: label sets are fixed and output is short; most items are
 *   unambiguous, so half is a cautious floor.
 * - chat / rag_qa: greetings, FAQ lookups and short follow-ups are a large minority of traffic.
 * - summarisation: short documents summarise fine on small models; long ones don't.
 * - code_generation / agentic_multistep: a wrong step is expensive (broken build, failed tool
 *   chain), so only a small share is routed.
 */
export const ROUTING_EASY_SHARE: Record<TaskType, number> = {
  classification_extraction: 0.5,
  chat: 0.4,
  rag_qa: 0.4,
  summarisation: 0.3,
  code_generation: 0.2,
  agentic_multistep: 0.15,
};

/** The line's own easy share when the user gave one, otherwise our estimate for its task. */
export function routingShare(line: { taskType: TaskType; easySharePct?: number }): number {
  return line.easySharePct === undefined
    ? ROUTING_EASY_SHARE[line.taskType]
    : line.easySharePct / 100;
}

/**
 * Cache hits are capped below 100%: prefixes change with deploys, traffic is bursty, and
 * best-effort caches evict under load. 90% is the most we ever assume.
 */
export const MAX_CACHE_HIT_RATE = 0.9;

/** TTL used when a provider doesn't publish one. Short = fewer assumed hits = conservative. */
export const DEFAULT_CACHE_TTL_MINUTES = 5;

/**
 * Reasoning models bill hidden thinking tokens as output. The user's own output-token
 * numbers already include this for the model they run today, so we only apply this to
 * *candidate* models that think by default. 1.5x is a conservative planning figure, not a
 * measured constant; the UI says so.
 */
export const REASONING_OUTPUT_MULTIPLIER = 1.5;

/**
 * Largest drop in Artificial Analysis Intelligence Index we'll suggest when both models have a
 * score (e.g. 52 → 46 is fine, 52 → 37 isn't). Tiers alone lumped very different models
 * together. "Cheapest that works" opts out: the user asked for the floor.
 */
export const MAX_INDEX_DROP = 8;

/** "Top models only" means at least this score: the frontier band in MODEL_TIERS.md. */
export const FRONTIER_INDEX = 55;

/** Below this monthly saving we say "you're already efficient" instead of selling savings. */
export const HONEST_THRESHOLD_USD = 50;

/** Above this monthly saving we offer a call with Meterline. */
export const HIGH_SAVINGS_USD = 1000;

/** Batch is asynchronous (up to 24h). It doesn't fit live user-facing traffic. */
export const REALTIME_TASKS: TaskType[] = ["chat", "agentic_multistep"];

/**
 * A model switch or route has a real cost (re-testing prompts, new SDK, new failure modes), so
 * we only recommend one that saves at least this share of the line's current spend.
 */
export const MIN_MODEL_CHANGE_SAVING = 0.05;

/** How many alternatives we show per line. */
export const TOP_OPTIONS = 3;
