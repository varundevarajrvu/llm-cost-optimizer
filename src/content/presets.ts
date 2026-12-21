import type { WorkloadLine } from "@/engine/types";
import { HERO_WORKLOAD } from "./examples";

/**
 * One-click workloads. The default is the exact example on the hero card, so the first
 * "Calculate" reproduces the numbers the page advertises; "lean" shows the honest
 * "already efficient" result.
 */
export const PRESETS: { id: string; label: string; lines: WorkloadLine[] }[] = [
  { id: "example", label: "The example above", lines: HERO_WORKLOAD },
  {
    id: "lean",
    label: "An already-lean setup",
    lines: [
      {
        id: "lean-1",
        label: "Ticket tagger",
        modelId: "gpt-6-luna",
        requestsPerMonth: 2_000_000,
        avgInputTokens: 600,
        avgOutputTokens: 20,
        taskType: "classification_extraction",
        quality: "good_enough",
        prefixPct: 0,
        batchPct: 0,
      },
      {
        id: "lean-2",
        label: "Docs Q&A",
        modelId: "gemini-4-hydrogen",
        requestsPerMonth: 20_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 300,
        taskType: "rag_qa",
        quality: "must_stay_frontier",
        prefixPct: 40,
        batchPct: 0,
      },
    ],
  },
];
