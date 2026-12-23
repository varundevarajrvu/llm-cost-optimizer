/**
 * Request volume as the user said it ("200k a night") and the deterministic conversion to the
 * monthly figure the engine needs. The intake model only reports the number and its period;
 * multiplying is done here, because a model asked to do it gave different answers for the same
 * sentence (see PROMPTS.md, v1 → v2).
 */

export const VOLUME_UNITS = [
  "per_hour",
  "per_day",
  "per_night",
  "per_week",
  "per_month",
  "per_request_total",
  "unknown",
] as const;
export type VolumeUnit = (typeof VOLUME_UNITS)[number];

/** Runs per month for each period. A month is 30 days; a week is 30 / 7 ≈ 4.33 of them. */
const PER_MONTH: Record<VolumeUnit, number> = {
  per_hour: 24 * 30,
  per_day: 30,
  per_night: 30,
  per_week: 4.33,
  per_month: 1,
  // No period given: we read the number as a month's worth and say so, rather than guess.
  per_request_total: 1,
  unknown: 1,
};

export function monthlyRequests(value: number, unit: VolumeUnit): number {
  return Math.max(1, Math.round(value * PER_MONTH[unit]));
}

const PERIOD_TEXT: Record<VolumeUnit, string> = {
  per_hour: "per hour",
  per_day: "per day",
  per_night: "per night",
  per_week: "per week",
  per_month: "per month",
  per_request_total: "in total",
  unknown: "",
};

const count = (n: number) => n.toLocaleString("en-US");

/** True when the monthly figure isn't simply the number the user gave. */
export function volumeNeedsCheck(unit: VolumeUnit): boolean {
  return unit !== "per_month";
}

/** The sentence shown next to "Requests per month", e.g. We read "200,000 per night" as … */
export function volumeExplanation(value: number, unit: VolumeUnit): string {
  const monthly = count(monthlyRequests(value, unit));
  if (unit === "unknown" || unit === "per_request_total") {
    const stated = unit === "unknown" ? count(value) : `${count(value)} in total`;
    return `No period was given, so we read “${stated}” as ${monthly} a month.`;
  }
  return `We read “${count(value)} ${PERIOD_TEXT[unit]}” as ${monthly} a month.`;
}

/** The one-click correction offered with that sentence. */
export function volumeCorrection(
  value: number,
  unit: VolumeUnit,
): { label: string; requestsPerMonth: number } {
  if (unit === "unknown" || unit === "per_request_total") {
    const perDay = monthlyRequests(value, "per_day");
    return { label: `It’s per day (${count(perDay)} a month)`, requestsPerMonth: perDay };
  }
  return { label: `Actually it’s ${count(value)} per month`, requestsPerMonth: Math.round(value) };
}
