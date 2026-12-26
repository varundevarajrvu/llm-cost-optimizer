import { MODELS, PROVIDER_NAMES } from "./pricing";

/**
 * Open models on other hosts, for comparing prices on the Models page. They are not used in
 * recommendations: we haven't reviewed their quality tiers, cache rules or batch terms, and the
 * same model can behave differently between hosts. Prices are USD per 1M tokens, copied from
 * each host's own page on `checkedAt`. A missing value means the page didn't state it.
 */
export interface HostedEndpoint {
  host: "Groq" | "DeepInfra" | "Fireworks" | "Together AI" | "Hyperbolic";
  model: string;
  /** The same model in the plan catalog, for the rows compared host by host. */
  catalogId?: string;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M?: number;
  /** What a batch request pays: the host's published discount applied to its own price. */
  batchInputPer1M?: number;
  batchOutputPer1M?: number;
  batchSourceUrl?: string;
  contextWindow?: number;
  sourceUrl: string;
  checkedAt: string;
}

const CHECKED = "2026-12-25";
const SOURCE = {
  Groq: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
  DeepInfra: "https://deepinfra.com/pricing",
  Fireworks: "https://fireworks.ai/pricing",
  "Together AI": "https://www.together.ai/pricing",
  Hyperbolic: "https://www.hyperbolic.ai/inference",
} as const;

const row = (
  host: HostedEndpoint["host"],
  model: string,
  inputPer1M: number,
  cacheReadPer1M: number | undefined,
  outputPer1M: number,
  contextWindow?: number,
): HostedEndpoint => ({
  host,
  model,
  inputPer1M,
  cacheReadPer1M,
  outputPer1M,
  contextWindow,
  sourceUrl: SOURCE[host],
  checkedAt: CHECKED,
});

const MATRIX_CHECKED = "2026-12-26";
const GPT_OSS = { model: "GPT-OSS 120B", catalogId: "openai/gpt-oss-120b" };
const GLM = { model: "GLM 5.3", catalogId: "zai-org/GLM-5.3" };
const price = (
  inputPer1M: number,
  cacheReadPer1M: number,
  outputPer1M: number,
  batchInputPer1M?: number,
  batchOutputPer1M?: number,
) => ({ inputPer1M, cacheReadPer1M, outputPer1M, batchInputPer1M, batchOutputPer1M });

/**
 * Two open models compared host by host. Groq's pricing page has no prices on it any more, so
 * Groq is read from its model page. Together AI and Hyperbolic don't list GPT-OSS 120B on their
 * price pages, and Groq doesn't list GLM 5.3, so those rows are left out.
 *
 * Batch, in each host's words: Groq "50% lower cost", DeepInfra "20% less than the corresponding
 * real-time price", Fireworks "50% off Serverless per-token prices". Together AI discounts two
 * audio models only and says "models not listed run at standard rates". Hyperbolic's pages don't
 * mention batch.
 */
const COMPARED: HostedEndpoint[] = [
  {
    host: "Groq" as const,
    ...GPT_OSS,
    // The model page rounds cached input to $0.17. Groq's caching page says 50% off input.
    ...price(0.33, 0.165, 0.71, 0.165, 0.355),
    batchSourceUrl: "https://console.groq.com/docs/batch",
  },
  {
    host: "DeepInfra" as const,
    ...GPT_OSS,
    ...price(0.037, 0.019, 0.17, 0.0296, 0.136),
    contextWindow: 131_072,
    sourceUrl: "https://deepinfra.com/openai/gpt-oss-120b",
    batchSourceUrl: "https://docs.deepinfra.com/batch",
  },
  {
    host: "Fireworks" as const,
    ...GPT_OSS,
    ...price(0.15, 0.015, 0.6, 0.075, 0.3),
    batchSourceUrl: "https://docs.fireworks.ai/guides/batch-inference",
  },
  {
    host: "DeepInfra" as const,
    ...GLM,
    ...price(0.5625, 0.125, 2.5, 0.45, 2),
    batchSourceUrl: "https://docs.deepinfra.com/batch",
  },
  {
    host: "Fireworks" as const,
    ...GLM,
    ...price(1.4, 0.26, 4.4, 0.7, 2.2),
    batchSourceUrl: "https://docs.fireworks.ai/guides/batch-inference",
  },
  {
    host: "Together AI" as const,
    ...GLM,
    ...price(1.26, 0.234, 3.96, 1.26, 3.96),
    batchSourceUrl: "https://docs.together.ai/docs/batch-inference",
  },
  { host: "Hyperbolic" as const, ...GLM, ...price(1.4, 0.26, 4.4) },
].map((e) => ({ sourceUrl: SOURCE[e.host], checkedAt: MATRIX_CHECKED, ...e }));

export const ENDPOINTS: HostedEndpoint[] = [
  ...COMPARED,
  row("DeepInfra", "DeepSeek V4.1 Flash 1214", 0.098, 0.0029, 0.294, 1_024_000),
  row("DeepInfra", "DeepSeek V4 Pro 0813", 1.3, 0.1, 2.6),
  row("DeepInfra", "DeepSeek V4 Flash 0731", 0.06, 0.015, 0.18),
  row("DeepInfra", "GLM 5.4", 1.19, 0.221, 3.74, 976_000),
  row("DeepInfra", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("DeepInfra", "Kimi K3", 2.85, 0.285, 14.25),
  row("DeepInfra", "Qwen3.8 Flash", 0.113, 0.0141, 0.382),
  row("DeepInfra", "Qwen3.5 9B", 0.1, undefined, 0.15, 256_000),
  row("Fireworks", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("Fireworks", "DeepSeek V4.1 Flash 1214", 0.15, 0.003, 0.6),
  row("Fireworks", "Kimi K3.1 Pro", 2.0, 0.2, 10.0),
  row("Together AI", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("Together AI", "DeepSeek V4.1 Flash 1214", 0.24, 0.0048, 0.96),
  row("Hyperbolic", "GLM 5.3 Flash", 0.12, 0.024, 0.4),
  row("Hyperbolic", "Kimi K3", 3.0, 0.3, 15.0),
  row("Hyperbolic", "MiMo V2.6 Flash", 0.14, 0.0028, 0.28),
  row("Hyperbolic", "Nemotron 3 Ultra", 0.5, 0.1, 2.2, 262_000),
  row("Hyperbolic", "DeepSeek V4 Flash 0731", 0.06, 0.015, 0.18),
  row("Hyperbolic", "MiniMax M3", 0.3, 0.06, 1.2),
];

/** Endpoints that aren't already in the plan catalog, so no price is listed or counted twice. */
export const OTHER_ENDPOINTS = ENDPOINTS.filter(
  (e) => !MODELS.some((m) => m.modelId === e.catalogId && PROVIDER_NAMES[m.provider] === e.host),
);
