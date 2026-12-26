/**
 * Serverless tokens against a rented GPU. Everything here is the user's own number except the
 * serverless bill; throughput in particular must be measured on their model and prompt shape.
 */
export interface GpuInputs {
  gpuUsdPerHour: number;
  gpuCount: number;
  /** Combined input + output tokens per second the whole setup sustains. */
  tokensPerSecond: number;
  /** Share of the month the setup is really busy, 1–100. */
  utilisationPct: number;
  /** Engineering and monitoring, USD a month. */
  opsUsdPerMonth: number;
}

export interface GpuResult {
  monthlyUsd: number;
  /** Tokens a month the setup can serve at that utilisation. */
  capacityTokens: number;
  fits: boolean;
  /** Monthly tokens at which serverless costs the same, at the workload's blended price. */
  breakEvenTokens: number | null;
}

const HOURS = 24 * 30;

export function gpuBreakEven(
  g: GpuInputs,
  serverlessUsd: number,
  tokensPerMonth: number,
): GpuResult {
  const monthlyUsd = g.gpuUsdPerHour * g.gpuCount * HOURS + g.opsUsdPerMonth;
  const capacityTokens = g.tokensPerSecond * 3600 * HOURS * (g.utilisationPct / 100);
  const blended = tokensPerMonth > 0 ? serverlessUsd / tokensPerMonth : 0;
  const breakEven = blended > 0 ? monthlyUsd / blended : null;
  return {
    monthlyUsd,
    capacityTokens,
    fits: capacityTokens >= tokensPerMonth,
    // Past capacity you would need more GPUs, so there is no break-even on this setup.
    breakEvenTokens: breakEven !== null && breakEven <= capacityTokens ? breakEven : null,
  };
}
