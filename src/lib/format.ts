/** One date format everywhere on the site: "21 Dec 2026". */
export function formatDate(iso: string): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Per-token prices with at least two decimals so table columns line up: $0.10, $2.50, $40.00. */
export function formatPrice(usd: number): string {
  const decimals = Math.max(2, (String(usd).split(".")[1] ?? "").length);
  return `$${usd.toFixed(decimals)}`;
}
