import { PRESETS } from "@/content/presets";
import { PRICING_VERSION } from "@/data/pricing";
import { analyzeWorkload } from "@/engine/analyze";
import type { PublicReport } from "./reports";

/** /r/demo: an example report anyone can open, e.g. from the README or the hero. */
export const DEMO_REPORT_ID = "demo";

/**
 * Built from the "example" preset with the live engine on every request, so it needs no database
 * row and always shows today's prices. Dated to the price check, so it never renders a clock.
 */
export function demoReport(): PublicReport {
  const lines = PRESETS.find((p) => p.id === "example")!.lines;
  const result = analyzeWorkload(lines);
  return {
    id: DEMO_REPORT_ID,
    createdAt: `${PRICING_VERSION}T00:00:00.000Z`,
    pricingVersion: result.pricingVersion,
    lines,
    result,
  };
}
