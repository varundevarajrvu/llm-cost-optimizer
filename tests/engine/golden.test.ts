import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { PRESETS } from "@/content/presets";
import { analyzeLine, analyzeWorkload } from "@/engine/analyze";
import { BIG, fixtureCatalog, line, SMALL } from "../fixtures/catalog";

describe("golden: the numbers the site advertises", () => {
  // The hero card, the films and the share image all quote these figures. If prices or the
  // engine change, this test fails and the marketing has to be updated with it.
  // 24 Dec: Mistral 5 Flash is Public Preview (never the default pick), so the support bot moves
  // to DeepSeek V4.1 Flash. Was $1,058 → $29 a month and $12,342 a year (the films still show that).
  it("the hero example is $1,058 → $47 a month and $12,125 a year", () => {
    const { totals } = analyzeWorkload(HERO_WORKLOAD);
    expect(Math.round(totals.currentMicros / 1e6)).toBe(1058);
    expect(Math.round(totals.optimisedMicros / 1e6)).toBe(47);
    expect(Math.round(totals.annualSavingsMicros / 1e6)).toBe(12125);
  });

  it("the calculator's default preset is exactly the hero example", () => {
    expect(PRESETS[0].lines).toEqual(HERO_WORKLOAD);
  });

  it("the lean preset produces the honest 'already efficient' result", () => {
    const result = analyzeWorkload(PRESETS.find((p) => p.id === "lean")!.lines);
    expect(result.alreadyEfficient).toBe(true);
    expect(result.totals.monthlySavingsMicros).toBeLessThan(50_000_000);
  });
});

describe("model changes must be worth the migration", () => {
  it("does not recommend a switch that saves less than 5% of the line", () => {
    // Twin is 2% cheaper than Small; not worth changing SDK and re-testing prompts.
    const twin = {
      ...SMALL,
      modelId: "twin",
      displayName: "Twin",
      inputPer1M: 0.49,
      outputPer1M: 1.47,
    };
    const catalog = fixtureCatalog([BIG, SMALL, twin]);
    const tiers = catalog.tierOf;
    catalog.tierOf = (id, task) => tiers(id === "twin" ? "small" : id, task);
    const l = line({
      modelId: "small",
      taskType: "classification_extraction",
      quality: "good_enough",
    });
    expect(analyzeLine(l, catalog).strategy.kind).toBe("keep");
  });
});

describe("explaining today's bill", () => {
  it("reports list price separately from automatic caching already in the bill", () => {
    const l = line({
      modelId: "small",
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
      requestsPerMonth: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 100,
      prefixPct: 60,
    });
    const { stages } = analyzeLine(l, fixtureCatalog());
    // List: 100,000 × (2,000 × $0.50 + 100 × $1.50) per 1M = $115; with automatic caching $88.
    expect(stages.list).toBe(115_000_000);
    expect(stages.current).toBe(88_000_000);
  });
});
