import type { WorkloadLine } from "@/engine/types";
import { HERO_WORKLOAD } from "./examples";

/**
 * One-click workloads. The default is the exact example on the hero card, so the first
 * "Calculate" reproduces the numbers the page advertises; "lean" shows the honest
 * "already efficient" result.
 */
export const PRESETS: {
  id: string;
  label: string;
  /** The same workload in words, for the plain-English tab. Volumes are stated per month. */
  description: string;
  lines: WorkloadLine[];
}[] = [
  {
    id: "example",
    label: "Load example",
    description:
      "We run a support bot on GPT-4o: about 40k chats a month, around 3,000 tokens in (most of it a long system prompt that repeats every time) and 300 out. We also tag 200k support tickets a month with Claude Opus 5.5 in a nightly batch, about 800 tokens in and 20 out.",
    lines: HERO_WORKLOAD,
  },
  {
    id: "lean",
    label: "An already-lean setup",
    description:
      "A ticket tagger on GPT-6 Luna handles 2M tickets a month, about 600 tokens in and 20 out, live. A docs Q&A assistant on Gemini 4 Hydrogen answers 20k questions a month, about 3,000 tokens in and 300 out, and answer quality is critical.",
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
