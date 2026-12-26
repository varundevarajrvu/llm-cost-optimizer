/**
 * Open models on other hosts, for comparing prices on the Models page. They are not used in
 * recommendations: we haven't reviewed their quality tiers, cache rules or batch terms, and the
 * same model can behave differently between hosts. Prices are USD per 1M tokens, copied from
 * each host's own page on `checkedAt`. A missing value means the page didn't state it.
 */
export interface HostedEndpoint {
  host: "DeepInfra" | "Fireworks" | "Together AI" | "Hyperbolic";
  model: string;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M?: number;
  contextWindow?: number;
  sourceUrl: string;
  checkedAt: string;
}

const CHECKED = "2026-12-25";
const SOURCE = {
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

export const ENDPOINTS: HostedEndpoint[] = [
  row("DeepInfra", "DeepSeek V4.1 Flash 1214", 0.098, 0.0029, 0.294, 1_024_000),
  row("DeepInfra", "DeepSeek V4 Pro 0813", 1.3, 0.1, 2.6),
  row("DeepInfra", "DeepSeek V4 Flash 0731", 0.06, 0.015, 0.18),
  row("DeepInfra", "GLM 5.4", 1.19, 0.221, 3.74, 976_000),
  row("DeepInfra", "GLM 5.3", 0.5625, 0.125, 2.5),
  row("DeepInfra", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("DeepInfra", "Kimi K3", 2.85, 0.285, 14.25),
  row("DeepInfra", "Qwen3.8 Flash", 0.113, 0.0141, 0.382),
  row("DeepInfra", "Qwen3.5 9B", 0.1, undefined, 0.15, 256_000),
  row("Fireworks", "GLM 5.3", 1.4, 0.26, 4.4),
  row("Fireworks", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("Fireworks", "DeepSeek V4.1 Flash 1214", 0.15, 0.003, 0.6),
  row("Fireworks", "Kimi K3.1 Pro", 2.0, 0.2, 10.0),
  row("Together AI", "GLM 5.3 Flash", 0.15, 0.03, 0.5),
  row("Together AI", "DeepSeek V4.1 Flash 1214", 0.24, 0.0048, 0.96),
  row("Hyperbolic", "GLM 5.3", 1.4, 0.26, 4.4),
  row("Hyperbolic", "GLM 5.3 Flash", 0.12, 0.024, 0.4),
  row("Hyperbolic", "Kimi K3", 3.0, 0.3, 15.0),
  row("Hyperbolic", "MiMo V2.6 Flash", 0.14, 0.0028, 0.28),
  row("Hyperbolic", "Nemotron 3 Ultra", 0.5, 0.1, 2.2, 262_000),
  row("Hyperbolic", "DeepSeek V4 Flash 0731", 0.06, 0.015, 0.18),
  row("Hyperbolic", "MiniMax M3", 0.3, 0.06, 1.2),
];
