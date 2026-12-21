import { describe, expect, it } from "vitest";
import {
  billedOutputTokens,
  cacheHitRate,
  currentCostMicros,
  priceSetFor,
  sliceCostMicros,
} from "@/engine/cost";
import { analyzeLine } from "@/engine/analyze";
import { BIG, fixtureCatalog, line, SMALL } from "../fixtures/catalog";

const catalog = fixtureCatalog();

describe("current cost", () => {
  it("is requests × (input × in_price + output × out_price), in micro-dollars", () => {
    // 1,000 × (1,000 × $10 + 500 × $30) per 1M = $25.00
    expect(currentCostMicros(catalog, line())).toBe(25_000_000);
  });

  it("already includes automatic caching, so it is never claimed as a new saving", () => {
    const l = line({
      modelId: "small",
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
      requestsPerMonth: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 100,
      prefixPct: 60,
    });
    // hit rate 0.9: 800×0.5 + 1200×(0.9×0.25 + 0.1×0.5) + 100×1.5 = 880 µ$ per request
    expect(currentCostMicros(catalog, l)).toBe(88_000_000);
    const caching = analyzeLine(l, catalog).levers.find((x) => x.key === "caching")!;
    expect(caching.status).toBe("already_included");
    expect(caching.savingsMicros).toBe(0);
  });
});

describe("prompt caching", () => {
  const cachedLine = line({
    requestsPerMonth: 100_000,
    avgInputTokens: 2000,
    avgOutputTokens: 100,
    taskType: "code_generation",
    prefixPct: 60,
  });

  it("applies only to the prefix share and includes the write premium", () => {
    // prefix 1,200 tokens; per request: 1,200 × ($10 − (0.9 × $1 + 0.1 × $12.50)) = 9,420 µ$
    const result = analyzeLine(cachedLine, catalog);
    const caching = result.levers.find((x) => x.key === "caching")!;
    expect(result.strategy.kind).toBe("keep");
    expect(caching.status).toBe("applied");
    expect(caching.savingsMicros).toBe(942_000_000);
  });

  it("caps the hit rate below 100% and charges a write per TTL window", () => {
    expect(cacheHitRate(BIG, 100_000)).toBe(0.9);
    // 8,640 five-minute windows a month: 10,000 requests → 1 − 0.864
    expect(cacheHitRate(BIG, 10_000)).toBeCloseTo(0.136, 6);
    expect(cacheHitRate(BIG, 1_000)).toBe(0);
  });

  it("saves nothing when the prefix is below the provider minimum, and says why", () => {
    const result = analyzeLine({ ...cachedLine, prefixPct: 50 }, catalog); // 1,000 < 1,024
    const caching = result.levers.find((x) => x.key === "caching")!;
    expect(caching.status).toBe("below_min_cache");
    expect(caching.savingsMicros).toBe(0);
  });

  it("is not switched on when writes would cost more than reads save", () => {
    const result = analyzeLine({ ...cachedLine, requestsPerMonth: 1000 }, catalog);
    const caching = result.levers.find((x) => x.key === "caching")!;
    expect(caching.status).toBe("not_worth_it");
    expect(result.stages.afterCaching).toBe(result.stages.afterModel);
  });
});

describe("batch", () => {
  it("discounts only the deferrable share", () => {
    const result = analyzeLine(line({ taskType: "code_generation", batchPct: 40 }), catalog);
    // 400 of 1,000 requests × 25,000 µ$ × 50%
    expect(result.levers.find((x) => x.key === "batch")!.savingsMicros).toBe(5_000_000);
  });

  it("takes the cheaper of cache or batch when the provider says they don't stack", () => {
    const l = line({
      modelId: "small",
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
      requestsPerMonth: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 100,
      prefixPct: 60,
      batchPct: 50,
    });
    // batched request: min(cached 880, uncached 1,150 × 0.5 = 575) = 575
    expect(sliceCostMicros(SMALL, l, 100_000, { optInCaching: false, batch: true }, true)).toBe(
      72_750_000,
    );
  });

  it("warns when batch is set on a real-time task", () => {
    const result = analyzeLine(line({ taskType: "chat", batchPct: 30 }), catalog);
    expect(result.warnings.some((w) => w.includes("24 hours"))).toBe(true);
  });
});

describe("pricing details", () => {
  it("uses long-context prices once the prompt crosses the threshold", () => {
    const withLong = {
      ...BIG,
      longContext: { aboveInputTokens: 100_000, inputPer1M: 20, outputPer1M: 45 },
    };
    expect(priceSetFor(withLong, 100_000).inputPer1M).toBe(10);
    expect(priceSetFor(withLong, 150_000).inputPer1M).toBe(20);
  });

  it("adds reasoning overhead to candidate thinking models, not the model in use today", () => {
    const thinker = { ...SMALL, thinkingByDefault: true };
    expect(billedOutputTokens(thinker, line(), true)).toBe(500);
    expect(billedOutputTokens(thinker, line(), false)).toBe(750);
  });
});
