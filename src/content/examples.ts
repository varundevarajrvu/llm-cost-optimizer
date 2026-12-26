import { analyzeWorkload } from "@/engine/analyze";
import type { WorkloadLine } from "@/engine/types";

/**
 * Worked examples for the landing page, computed by the real engine with the real catalog,
 * so the marketing numbers can never drift from what the tool says.
 */

const base: Omit<WorkloadLine, "id" | "label" | "modelId"> = {
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  prefixPct: 0,
  batchPct: 0,
};

export const HERO_WORKLOAD: WorkloadLine[] = [
  {
    ...base,
    id: "hero-1",
    label: "Support bot",
    modelId: "gpt-4o",
    requestsPerMonth: 40_000,
    avgInputTokens: 3_000,
    prefixPct: 70,
  },
  {
    ...base,
    id: "hero-2",
    label: "Nightly ticket tagging",
    modelId: "claude-opus-5-5",
    requestsPerMonth: 200_000,
    avgInputTokens: 800,
    avgOutputTokens: 20,
    taskType: "classification_extraction",
    quality: "cheapest_that_works",
    prefixPct: 50,
    batchPct: 100,
  },
];

export function heroExample() {
  return analyzeWorkload(HERO_WORKLOAD);
}
