import type { QualityTier, TaskType, TierPlacement } from "@/engine/types";

/**
 * Quality tier per model PER TASK TYPE (a model can be tier 1 for classification and tier 3
 * for agentic work). 1 = frontier, 2 = solid, 3 = adequate, 4 = not suitable.
 *
 * v0 (2026-12-21): placements start from each provider's own description of the model on the
 * linked page, so every row is marked `judgment: true`. They get replaced with benchmark /
 * leaderboard links as MODEL_TIERS.md is written. Until then, the docs must not claim more.
 */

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

/** Open-weight flagships served by third parties. */
const OPEN_FLAGSHIP: Profile = {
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
  sourceUrl: string;
  why: string;
}

const ENTRIES: Record<string, ModelTierEntry> = {
  "gpt-6.3-astra": {
    profile: FRONTIER,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.3-astra",
    why: "OpenAI's top 'flagship' model on its pricing page.",
  },
  "gpt-6.2-sol": {
    profile: MID,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.2-sol",
    why: "OpenAI's mid-priced current model (a quarter of Astra's price).",
  },
  "gpt-6-luna": {
    profile: SMALL,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6-luna",
    why: "OpenAI's smallest current model.",
  },
  "gpt-4o": {
    profile: MID,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-4o",
    why: "Former flagship, now several generations old.",
  },
  "gpt-4o-mini": {
    profile: SMALL,
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-4o-mini",
    why: "Former small model, several generations old.",
  },
  "claude-fable-5-2": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "Anthropic's most capable generally available model.",
  },
  "claude-opus-5-5": {
    profile: FRONTIER,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "Anthropic's Opus line, positioned for complex reasoning and agents.",
  },
  "claude-sonnet-5-5": {
    profile: MID,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "Anthropic's mid-tier model.",
  },
  "claude-haiku-5-5": {
    profile: SMALL,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "Anthropic's smallest, fastest model.",
  },
  "claude-sonnet-4-6": {
    profile: MID,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    why: "Previous-generation mid-tier model.",
  },
  "gemini-4-carbon": {
    profile: FRONTIER,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon",
    why: "Google: 'Our most capable reasoning model ... autonomous multi-step agents'.",
  },
  "gemini-4-hydrogen": {
    profile: MID,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen",
    why: "Google: 'speed and efficiency for everyday coding and agentic workflows'.",
  },
  "gemini-3.5-flash-lite": {
    profile: SMALL,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite",
    why: "Google: 'cost-efficient ... translation, and simple data processing'.",
  },
  "mistral-large-4": {
    profile: OPEN_FLAGSHIP,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-large-4-0/llms.txt",
    why: "Mistral's flagship; priced well below closed frontier models.",
  },
  "mistral-5-flash": {
    profile: OPEN_FLAGSHIP,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-5-flash/llms.txt",
    why: "Mistral: 422B MoE 'built for agentic and coding workloads'.",
  },
  "mistral-5-nano": {
    profile: SMALL,
    sourceUrl: "https://docs.mistral.ai/llms/models/mistral-5-nano/llms.txt",
    why: "Mistral: 'built for high-volume, latency- and cost-sensitive workloads'.",
  },
  "deepseek-v4-pro": {
    profile: OPEN_FLAGSHIP,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    why: "DeepSeek's larger API model.",
  },
  "deepseek-flash": {
    profile: SMALL,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    why: "DeepSeek's smaller, cheaper API model.",
  },
  "openai/gpt-oss-120b": {
    profile: SMALL,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    why: "2025-era open-weight model; capable but behind current closed models.",
  },
  "openai/gpt-oss-20b": {
    profile: TINY,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    why: "Small 2025-era open-weight model.",
  },
  "moonshotai/Kimi-K3.1-Pro": {
    profile: OPEN_FLAGSHIP,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    why: "Largest open-weight chat model on Together's serverless list.",
  },
  "zai-org/GLM-5.3": {
    profile: OPEN_FLAGSHIP,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    why: "Large open-weight model on Together's serverless list.",
  },
  "Qwen/Qwen3.5-9B": {
    profile: TINY,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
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
  return { tier: entry.profile[task], sourceUrl: entry.sourceUrl, judgment: true, why: entry.why };
}

export const TIERED_MODEL_IDS = Object.keys(ENTRIES);
