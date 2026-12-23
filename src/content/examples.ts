import { MODELS } from "@/data/pricing";
import { analyzeLine, analyzeWorkload } from "@/engine/analyze";
import type { LeverKey, WorkloadLine } from "@/engine/types";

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

export interface LeverExample {
  key: LeverKey;
  title: string;
  body: string;
  setup: string;
  beforeMicros: number;
  afterMicros: number;
}

function leverSaving(line: WorkloadLine, key: LeverKey) {
  const r = analyzeLine(line);
  return { r, saving: r.levers.find((l) => l.key === key)!.savingsMicros };
}

/** "100k chats/month already on X; 40% are easy enough for Y", read from the engine's choice. */
function routeSetup(r: ReturnType<typeof analyzeLine>): string {
  const [main, easy] = r.strategy.slices;
  const name = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;
  return `100k chats/month already on ${name(main.modelId)}; ${Math.round(easy.share * 100)}% are easy enough for ${name(easy.modelId)}`;
}

export function leverExamples(): LeverExample[] {
  const switchLine: WorkloadLine = {
    ...base,
    id: "ex-switch",
    label: "Ticket tagging",
    modelId: "claude-opus-5-5",
    avgInputTokens: 800,
    avgOutputTokens: 20,
    taskType: "classification_extraction",
    quality: "good_enough",
  };
  const cachingLine: WorkloadLine = {
    ...base,
    id: "ex-cache",
    label: "Support bot",
    modelId: "claude-sonnet-5-5",
    avgInputTokens: 3_000,
    prefixPct: 70,
    quality: "must_stay_frontier",
    taskType: "rag_qa",
  };
  const batchLine: WorkloadLine = {
    ...base,
    id: "ex-batch",
    label: "Nightly summaries",
    modelId: "gpt-6.2-sol",
    avgInputTokens: 4_000,
    taskType: "summarisation",
    quality: "must_stay_frontier",
    batchPct: 100,
  };
  // Already on a cheap mid-tier model, so a full switch doesn't pay; routing the easy share does.
  const routeLine: WorkloadLine = {
    ...base,
    id: "ex-route",
    label: "Chat assistant",
    modelId: "deepseek-flash",
    avgInputTokens: 3_000,
    avgOutputTokens: 800,
  };

  const s = leverSaving(switchLine, "switch");
  const c = leverSaving(cachingLine, "caching");
  const b = leverSaving(batchLine, "batch");
  const ro = leverSaving(routeLine, "route");

  const cards: LeverExample[] = [
    {
      key: "switch",
      title: "Cheaper model",
      body: "Most tasks don’t need the model you launched with. We only suggest models rated at your quality bar for that task.",
      setup: "100k ticket classifications/month on Claude Opus 5.5",
      beforeMicros: s.r.stages.current,
      afterMicros: s.r.stages.current - s.saving,
    },
    {
      key: "caching",
      title: "Prompt caching",
      body: "If every request repeats the same system prompt or documents, cached reads cost a fraction of normal input.",
      setup: "100k RAG answers/month on Claude Sonnet 5.5, 70% of a 3,000-token prompt repeats",
      beforeMicros: c.r.stages.afterModel,
      afterMicros: c.r.stages.afterModel - c.saving,
    },
    {
      key: "batch",
      title: "Batch pricing",
      body: "Work nobody is waiting on (nightly jobs, backfills) runs at half price through batch APIs.",
      setup: "100k nightly summaries/month on GPT-6.2 Sol, all can wait",
      beforeMicros: b.r.stages.afterCaching,
      afterMicros: b.r.stages.afterCaching - b.saving,
    },
    {
      key: "route",
      title: "Routing",
      body: "The alternative to a full switch: send the easy share to a small model and keep hard requests where they are.",
      setup: routeSetup(ro.r),
      beforeMicros: ro.r.stages.current,
      afterMicros: ro.r.stages.current - ro.saving,
    },
  ];
  // Same order the engine applies them: model choice (switch, or routing instead), caching, batch.
  const order: LeverKey[] = ["switch", "route", "caching", "batch"];
  return order.map((k) => cards.find((c) => c.key === k)!);
}
