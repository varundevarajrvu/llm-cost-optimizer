/**
 * Money is integer micro-dollars (µ$). Prices are USD per 1M tokens, so
 * `tokens × pricePer1M` is already in µ$: 1,000,000 tokens at $8/1M = 8,000,000 µ$ = $8.
 * Each traffic slice is rounded to a whole µ$ once; every total and lever delta after that is
 * integer arithmetic, which is what makes "levers sum exactly to total savings" hold.
 */

export const MICROS_PER_USD = 1_000_000;

export function usdToMicros(usd: number): number {
  return Math.round(usd * MICROS_PER_USD);
}

export function microsToUsd(micros: number): number {
  return micros / MICROS_PER_USD;
}

/** Display only. Whole dollars by default; cents when the amount is small. */
export function formatUsd(micros: number, opts: { cents?: boolean } = {}): string {
  const usd = microsToUsd(micros);
  const cents = opts.cents ?? Math.abs(usd) < 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(usd);
}
