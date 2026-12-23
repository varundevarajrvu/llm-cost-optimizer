import type { QualityTier, TaskType, TierPlacement } from "@/engine/types";

/**
 * Quality tier per model PER TASK TYPE (a model can be tier 1 for classification and tier 3
 * for agentic work). 1 = frontier, 2 = solid, 3 = adequate, 4 = not suitable.
 *
 * v1 (2026-12-22): a model's overall level comes from its Artificial Analysis Intelligence
 * Index, read from the model's own page on that date, using fixed bands:
 *   55+ frontier · 45–54 mid · 35–44 strong value · under 35 small.
 * The per-task split inside each level (e.g. mid models are tier 1 for extraction, tier 2 for
 * code) is a stated rule, below. Models with no current score keep a level read from their
 * provider's docs and are marked `judgment`.
 */

export const BENCHMARK_CHECKED = "2026-12-24";
const aa = (slug: string) => `https://artificialanalysis.ai/models/${slug}`;

type Profile = Record<TaskType, QualityTier>;

/** Closed frontier models, described by their providers as the most capable they offer. */
const FRONTIER: Profile = {
  chat: 1,
  classification_extraction: 1,
  summarisation: 1,
  code_generation: 1,
  rag_qa: 1,
  agentic_multistep: 1,
};

/** Closed mid-tier models: strong on bounded tasks, a step below on open-ended reasoning. */
const MID: Profile = {
  chat: 2,
  classification_extraction: 1,
  summarisation: 1,
  code_generation: 2,
  rag_qa: 1,
  agentic_multistep: 2,
};

/** Strong-value models (index 35–44): solid on bounded tasks, a step down on open-ended ones. */
const STRONG: Profile = {
  chat: 2,
  classification_extraction: 1,
  summarisation: 2,
  code_generation: 2,
  rag_qa: 2,
  agentic_multistep: 2,
};

/** Small, cheap models: fine for short structured outputs, weak at long multi-step work. */
const SMALL: Profile = {
  chat: 3,
  classification_extraction: 2,
  summarisation: 2,
  code_generation: 3,
  rag_qa: 3,
  agentic_multistep: 3,
};

/** Very small open models (< ~30B total params). Not suitable for agentic or code work. */
const TINY: Profile = {
  chat: 3,
  classification_extraction: 2,
  summarisation: 3,
  code_generation: 4,
  rag_qa: 3,
  agentic_multistep: 4,
};

interface ModelTierEntry {
  profile: Profile;
  /** Provider's description of the model. */
  sourceUrl: string;
  /** Artificial Analysis model page, when one exists (checked on BENCHMARK_CHECKED). */
  benchmarkUrl?: string;
  /** Intelligence Index from that page; omitted when the page shows no current score. */
  index?: number;
  why: string;
}

const ENTRIES: Record<string, ModelTierEntry> = {
  "gpt-6.3-astra": {
    profile: FRONTIER,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.3-astra",
    benchmarkUrl: aa("gpt-6-3-astra"),
    index: 61,
    why: "OpenAI's top 'flagship' model on its pricing page.",
  },
  "gpt-6.2-sol": {
    profile: MID,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.2-sol",
    benchmarkUrl: aa("gpt-6-2-sol"),
    index: 54,
    why: "OpenAI's mid-priced current model (a quarter of Astra's price).",
  },
  "gpt-6-luna": {
    profile: SMALL,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6-luna",
    benchmarkUrl: aa("gpt-6-luna"),
    index: 24,
    why: "OpenAI's smallest current model.",
  },
  "gpt-4o": {
    profile: MID,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-4o",
    benchmarkUrl: aa("gpt-4o"),
    why: "Former flagship, now several generations old.",
  },
  "gpt-4o-mini": {
    profile: SMALL,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-4o-mini",
    benchmarkUrl: aa("gpt-4o-mini"),
    why: "Former small model, several generations old.",
  },
  "claude-fable-5-2": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-fable-5-2"),
    index: 62,
    why: "Anthropic's most capable generally available model.",
  },
  "claude-opus-5-6": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-opus-5-6"),
    index: 65,
    why: "Anthropic's newest Opus; scores 65, ahead of Opus 5.5 (55) at the same price.",
  },
  "claude-sonnet-5-6": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-sonnet-5-6"),
    index: 59,
    why: "Anthropic's newest Sonnet; scores 59, inside the frontier band (55+).",
  },
  "claude-mythos-5-2": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "No Artificial Analysis page. Same price and listing as Fable 5.2, so rated with it; limited availability.",
  },
  "claude-haiku-4-5": {
    profile: SMALL,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-4-5-haiku"),
    why: "Older small model; its Artificial Analysis page shows no current score.",
  },
  "claude-opus-5-5": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-opus-5-5"),
    index: 55,
    why: "Anthropic's Opus line, positioned for complex reasoning and agents.",
  },
  "claude-sonnet-5-5": {
    profile: MID,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-sonnet-5-5"),
    index: 52,
    why: "Anthropic's mid-tier model.",
  },
  "claude-haiku-5-5": {
    profile: SMALL,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-haiku-5-5"),
    index: 34,
    why: "Anthropic's smallest, fastest model.",
  },
  "claude-sonnet-4-6": {
    profile: MID,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    benchmarkUrl: aa("claude-sonnet-4-6"),
    why: "Previous-generation mid-tier model.",
  },
  "gemini-4-carbon": {
    profile: FRONTIER,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon",
    benchmarkUrl: aa("gemini-4-carbon"),
    index: 55,
    why: "Google: 'Our most capable reasoning model ... autonomous multi-step agents'.",
  },
  "gemini-4-hydrogen": {
    profile: MID,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen",
    benchmarkUrl: aa("gemini-4-hydrogen"),
    index: 50,
    why: "Google: 'speed and efficiency for everyday coding and agentic workflows'.",
  },
  "gemini-3.5-flash-lite": {
    profile: SMALL,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite",
    benchmarkUrl: aa("gemini-3-5-flash-lite"),
    why: "Google: 'cost-efficient ... translation, and simple data processing'.",
  },
  "mistral-large-4": {
    profile: SMALL,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-large-4-0/llms.txt",
    benchmarkUrl: aa("mistral-large-4"),
    index: 24,
    why: "Mistral's previous-generation flagship. It scores 24, level with GPT-6 Luna and below Mistral 5 Flash (37), so it rates as small despite the name.",
  },
  "mistral-5-flash": {
    profile: STRONG,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-5-flash/llms.txt",
    benchmarkUrl: aa("mistral-5-0-flash"),
    index: 37,
    why: "Mistral: 422B MoE 'built for agentic and coding workloads'.",
  },
  "mistral-5-nano": {
    profile: SMALL,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-5-nano/llms.txt",
    benchmarkUrl: aa("mistral-5-0-nano"),
    index: 33,
    why: "Mistral: 'built for high-volume, latency- and cost-sensitive workloads'.",
  },
  "deepseek-v4-pro": {
    profile: STRONG,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    benchmarkUrl: aa("deepseek-v4-pro"),
    why: "DeepSeek's larger API model.",
  },
  "deepseek-flash": {
    profile: STRONG,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    benchmarkUrl: aa("deepseek-v4-1-flash"),
    index: 38,
    why: "DeepSeek's smaller API model. It scores 38, level with Mistral 5 Flash (37), so it rates as strong value.",
  },
  "openai/gpt-oss-120b": {
    profile: SMALL,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    benchmarkUrl: aa("gpt-oss-120b"),
    why: "2025-era open-weight model; capable but behind current closed models.",
  },
  "openai/gpt-oss-20b": {
    profile: TINY,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    benchmarkUrl: aa("gpt-oss-20b"),
    why: "Small 2025-era open-weight model.",
  },
  "moonshotai/Kimi-K3.1-Pro": {
    profile: STRONG,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    benchmarkUrl: aa("kimi-k3-1-pro"),
    index: 43,
    why: "Largest open-weight chat model on Together's serverless list.",
  },
  "zai-org/GLM-5.3": {
    profile: STRONG,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    benchmarkUrl: aa("glm-5-3"),
    why: "Large open-weight model on Together's serverless list.",
  },
  "Qwen/Qwen3.5-9B": {
    profile: TINY,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    benchmarkUrl: aa("qwen3-5-9b"),
    why: "9B-parameter open model; Together suggests it as a starting vision model.",
  },
};

export function getTier(modelId: string, task: TaskType): QualityTier {
  const entry = ENTRIES[modelId];
  if (!entry) throw new Error(`No tier entry for model ${modelId}`);
  return entry.profile[task];
}

export function getTierPlacement(modelId: string, task: TaskType): TierPlacement {
  const entry = ENTRIES[modelId];
  if (!entry) throw new Error(`No tier entry for model ${modelId}`);
  return {
    tier: entry.profile[task],
    sourceUrl: entry.benchmarkUrl ?? entry.sourceUrl,
    docsUrl: entry.sourceUrl,
    intelligenceIndex: entry.index,
    judgment: entry.index === undefined,
    why: entry.why,
  };
}

/** The band a score falls in; used by a test to keep every scored model on the stated rule. */
export function bandForIndex(index: number): "frontier" | "mid" | "strong" | "small" {
  if (index >= 55) return "frontier";
  if (index >= 45) return "mid";
  if (index >= 35) return "strong";
  return "small";
}

/** Which named level a model's profile is, for that same check. */
export function levelOf(modelId: string): "frontier" | "mid" | "strong" | "small" | "tiny" {
  const p = ENTRIES[modelId]?.profile;
  if (p === FRONTIER) return "frontier";
  if (p === MID) return "mid";
  if (p === STRONG) return "strong";
  if (p === SMALL) return "small";
  return "tiny";
}

export const TIERED_MODEL_IDS = Object.keys(ENTRIES);
