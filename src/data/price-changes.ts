/**
 * Every change to the price catalog, newest first, with the page it came from. Shown on
 * /models, so a buyer can see how the numbers stay true. Add a row whenever src/data/pricing.ts
 * changes (and bump PRICING_VERSION).
 */

export interface PriceChange {
  /** ISO date the change was checked and made. */
  date: string;
  modelId: string;
  /** What changed, e.g. "added", "status", "off-peak". */
  field: string;
  from: string;
  to: string;
  sourceUrl: string;
}

const ANTHROPIC_PRICING = "https://platform.claude.com/docs/en/about-claude/pricing";
const MISTRAL_DOCS = (slug: string) => `https://docs.mistral.ai/llms/models/${slug}/llms.txt`;
const DEEPSEEK_PRICING = "https://api-docs.deepseek.com/quick_start/pricing";
const GEMINI_ARGON = "https://ai.google.dev/gemini-api/docs/models/gemini-4-argon";

export const PRICE_CHANGES: PriceChange[] = [
  {
    date: "2026-12-24",
    modelId: "claude-opus-5-6",
    field: "added",
    from: "–",
    to: "$4 in / $20 out per 1M; cache read $0.20, write $5",
    sourceUrl: ANTHROPIC_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "claude-sonnet-5-6",
    field: "added",
    from: "–",
    to: "$2 in / $10 out per 1M; cache read $0.10, write $2.50",
    sourceUrl: ANTHROPIC_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "claude-mythos-5-2",
    field: "added",
    from: "–",
    to: "$8 in / $40 out per 1M (preview: limited availability)",
    sourceUrl: ANTHROPIC_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "claude-haiku-4-5",
    field: "added",
    from: "–",
    to: "$1 in / $5 out per 1M; cache read $0.10, write $1.25",
    sourceUrl: ANTHROPIC_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "mistral-5-flash",
    field: "status",
    from: "current",
    to: "preview (Public Preview, released 17 Dec)",
    sourceUrl: MISTRAL_DOCS("mistral-5-flash"),
  },
  {
    date: "2026-12-24",
    modelId: "mistral-5-nano",
    field: "status",
    from: "current",
    to: "preview (Public Preview, released 17 Dec)",
    sourceUrl: MISTRAL_DOCS("mistral-5-nano"),
  },
  {
    date: "2026-12-24",
    modelId: "deepseek-flash",
    field: "off-peak",
    from: "not modelled",
    to: "half price on requests that can wait (outside 01:00–04:00 and 06:00–10:00 UTC weekdays)",
    sourceUrl: DEEPSEEK_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "deepseek-v4-pro",
    field: "off-peak",
    from: "not modelled",
    to: "half price on requests that can wait (outside 01:00–04:00 and 06:00–10:00 UTC weekdays)",
    sourceUrl: DEEPSEEK_PRICING,
  },
  {
    date: "2026-12-24",
    modelId: "gemini-4-argon",
    field: "not added",
    from: "–",
    to: "deprecated; requests route to Gemini Carbon since 15 Dec",
    sourceUrl: GEMINI_ARGON,
  },
  {
    date: "2026-12-21",
    modelId: "(all)",
    field: "first check",
    from: "–",
    to: "23 models from 7 providers, each from its provider's own pricing page",
    sourceUrl: "/methodology",
  },
];
