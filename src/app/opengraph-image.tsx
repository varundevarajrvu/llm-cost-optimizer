import { heroExample } from "@/content/examples";
import { formatUsd } from "@/engine/money";
import { OG_SIZE, renderOgCard } from "@/server/og";

export const alt = "Tokenfloor: see what your LLM bill should actually be";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Site-wide preview: the example report's real savings figure. */
export default async function Image() {
  const { totals } = heroExample();
  return renderOgCard({
    kicker: "Example: support bot + nightly tagging could save",
    headline: `${formatUsd(totals.monthlySavingsMicros, { cents: false })}/mo`,
    detail: "See what your LLM bill should actually be. Free, no login.",
  });
}
