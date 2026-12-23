/**
 * Prices are only true on the day they were checked. CI fails once any catalog row is older
 * than this, so a stale catalog can't deploy silently (scripts/check-docs.ts runs it).
 */
export const MAX_PRICE_AGE_DAYS = 30;

const DAY_MS = 86_400_000;

/** Rows whose `checkedAt` is more than `maxDays` before `today`, oldest first. */
export function staleRows<T extends { modelId: string; checkedAt: string }>(
  rows: T[],
  today: Date,
  maxDays = MAX_PRICE_AGE_DAYS,
): { modelId: string; checkedAt: string; days: number }[] {
  return rows
    .map((r) => ({
      modelId: r.modelId,
      checkedAt: r.checkedAt,
      days: Math.floor((today.getTime() - Date.parse(`${r.checkedAt}T00:00:00Z`)) / DAY_MS),
    }))
    .filter((r) => r.days > maxDays)
    .sort((a, b) => b.days - a.days);
}
