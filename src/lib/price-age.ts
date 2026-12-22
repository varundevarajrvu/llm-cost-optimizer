import { PRICING_VERSION } from "@/data/pricing";

/** Providers change prices often; after this many days a report says its prices may be out of date. */
export const STALE_AFTER_DAYS = 30;

const DAY_MS = 86_400_000;

export type PriceAge =
  | { kind: "fresh" }
  /** The calculator has newer prices than the ones this report was calculated with. */
  | { kind: "superseded"; current: string }
  /** No newer prices exist here, but the ones used are old enough to double-check. */
  | { kind: "old"; days: number };

/**
 * How much to trust a report's prices today. `today` is null until the page has hydrated, so the
 * server and the first client render agree; only the date-based check waits for it.
 */
export function priceAge(
  pricingVersion: string,
  today: Date | null,
  current: string = PRICING_VERSION,
): PriceAge {
  // ISO dates compare correctly as strings.
  if (pricingVersion < current) return { kind: "superseded", current };
  if (!today) return { kind: "fresh" };
  const days = Math.floor((today.getTime() - Date.parse(`${pricingVersion}T00:00:00Z`)) / DAY_MS);
  return days > STALE_AFTER_DAYS ? { kind: "old", days } : { kind: "fresh" };
}
