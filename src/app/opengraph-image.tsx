import { heroExample } from "@/content/examples";
import { formatUsd } from "@/engine/money";
import { OG_SIZE, renderOgCard } from "@/server/og";

export const alt = "Tokenfloor: run AI for less, without guessing";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Site-wide preview, with the example's figures from the engine. */
export default async function Image() {
  const { currentMicros, buckets } = heroExample().totals;
  const usd = (n: number) => formatUsd(n, { cents: false });
  return renderOgCard({
    kicker: "Free LLM cost optimizer",
    headline: "Run AI for less, without guessing.",
    detail: `Example: ${usd(currentMicros)} to ${usd(buckets.lowRisk.monthlyMicros)} a month with the same providers`,
  });
}
