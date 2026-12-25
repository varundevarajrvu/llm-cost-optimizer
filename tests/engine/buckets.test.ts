import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { MAX_INDEX_DROP } from "@/data/assumptions";
import { MODELS } from "@/data/pricing";
import { analyzeLine, analyzeWorkload } from "@/engine/analyze";
import { DEFAULT_CATALOG, makeCatalog } from "@/engine/catalog";
import { type Bucket, TASK_TYPES, type WorkloadLine } from "@/engine/types";
import { BIG, fixtureCatalog, line, MID, SMALL } from "../fixtures/catalog";

const FABLE_AGENT: WorkloadLine = {
  id: "f",
  label: "Agent",
  modelId: "claude-fable-5-2",
  requestsPerMonth: 50_000,
  avgInputTokens: 20_000,
  avgOutputTokens: 2_000,
  taskType: "agentic_multistep",
  quality: "good_enough",
  prefixPct: 80,
  batchPct: 0,
};

const sums = (b: Bucket) => b.byLever.model + b.byLever.caching + b.byLever.batch;

describe("three answers per line: safe, low risk, needs testing", () => {
  it("shows the no-switch saving: Fable with prompt caching alone", () => {
    const r = analyzeLine(FABLE_AGENT);
    expect(r.stages.current).toBe(12_000_000_000); // $12,000/mo today
    // By hand (Fable: $8 in, $40 out, cache read $0.20, write $10, 5-minute TTL, opt-in):
    //   repeated prefix 16,000 of 20,000 tokens; cache lifetimes/month = 30×24×60/5 = 8,640;
    //   hit rate = 1 − 8,640 / 50,000 = 0.8272
    //   cached prefix: 50,000 × 16,000 = 800M tokens → 661.76M reads × $0.20 = $132.352
    //                                                 + 138.24M writes × $10 = $1,382.40
    //   rest of input: 50,000 × 4,000 = 200M × $8 = $1,600; output 100M × $40 = $4,000
    //   total = $7,114.752
    expect(r.buckets.safe.monthlyMicros).toBe(7_114_752_000);
    expect(r.buckets.safe.strategy.slices).toEqual([{ modelId: "claude-fable-5-2", share: 1 }]);
    expect(r.buckets.safe.byLever).toEqual({ model: 0, caching: 4_885_248_000, batch: 0 });
  });

  it("adds up exactly in every bucket, on every line", () => {
    for (const r of [analyzeLine(FABLE_AGENT), ...analyzeWorkload(HERO_WORKLOAD).lines]) {
      for (const b of [r.buckets.safe, r.buckets.lowRisk, r.buckets.needsTesting]) {
        if (!b) continue;
        expect(sums(b)).toBe(b.savingsMicros);
        expect(r.stages.current - b.monthlyMicros).toBe(b.savingsMicros);
      }
    }
  });

  it("keeps the low-risk answer on the same provider, and the riskier one off it", () => {
    for (const r of analyzeWorkload(HERO_WORKLOAD).lines) {
      const low = r.buckets.lowRisk?.strategy.slices[0].modelId;
      if (low) expect(low.split("-")[0]).toBe(r.currentModelId.split("-")[0]);
    }
  });

  it("says there's no cheaper option rather than showing a zero saving", () => {
    // One model in the catalog: nothing to switch to, no caching, no batch.
    const r = analyzeLine(line({ prefixPct: 0, batchPct: 0 }), fixtureCatalog([BIG]));
    expect(r.buckets.lowRisk).toBeNull();
    expect(r.buckets.needsTesting).toBeNull();
    expect(r.recommendation).toBe("safe");
  });

  it("totals each bucket across lines, falling back to the safer answer where a line has none", () => {
    const { totals, lines } = analyzeWorkload(HERO_WORKLOAD);
    const safe = lines.reduce((s, l) => s + l.buckets.safe.monthlyMicros, 0);
    expect(totals.buckets.safe.monthlyMicros).toBe(safe);
    expect(totals.buckets.needsTesting.monthlyMicros).toBe(totals.optimisedMicros);
    expect(totals.buckets.safe.savingsMicros).toBeLessThanOrEqual(
      totals.buckets.lowRisk.savingsMicros,
    );
    expect(totals.buckets.lowRisk.savingsMicros).toBeLessThanOrEqual(
      totals.buckets.needsTesting.savingsMicros,
    );
  });
});

describe("models with no benchmark score", () => {
  // Fixture models share a provider. Score only the current model: the cheaper ones are unscored.
  const base = fixtureCatalog([BIG, MID, SMALL]);
  const cat = makeCatalog(base.models, base.tierOf, "test", (id) =>
    id === "big" ? 60 : undefined,
  );

  it("are listed but never picked when the 8-point rule applies", () => {
    const r = analyzeLine(line({ quality: "good_enough" }), cat);
    expect(r.strategy.kind).toBe("keep");
    expect(r.options.length).toBeGreaterThan(0);
    expect(r.reason).toContain("no benchmark score");
  });

  it("can be picked under 'cheapest that works', and are then 'needs testing'", () => {
    const r = analyzeLine(line({ quality: "cheapest_that_works" }), cat);
    expect(r.strategy.kind).not.toBe("keep");
    expect(r.recommendation).toBe("needsTesting");
    expect(r.buckets.lowRisk).toBeNull();
  });

  it("don't win the Fable agent's line any more (GLM-5.3 did)", () => {
    const r = analyzeLine(FABLE_AGENT);
    expect(r.strategy.slices[0].modelId).toBe("gpt-6.2-sol");
    expect(r.recommendation).toBe("needsTesting");
  });
});

/** Every catalog model on every task and quality bar, on a workload big enough to move. */
const EVERY_LINE: WorkloadLine[] = MODELS.flatMap((m) =>
  TASK_TYPES.flatMap((taskType) =>
    (["must_stay_frontier", "good_enough", "cheapest_that_works"] as const).map((quality) =>
      line({
        modelId: m.modelId,
        taskType,
        quality,
        requestsPerMonth: 200_000,
        avgInputTokens: 3_000,
        prefixPct: 50,
        batchPct: 50,
      }),
    ),
  ),
);
const score = (id: string) => DEFAULT_CATALOG.indexOf(id);

describe("the quality rules, across the real catalog", () => {
  it("never picks an unscored model unless the user asked for the cheapest that works", () => {
    for (const l of EVERY_LINE.filter((x) => x.quality !== "cheapest_that_works")) {
      for (const slice of analyzeLine(l).strategy.slices) {
        if (slice.modelId === l.modelId) continue;
        expect(score(slice.modelId), `${l.modelId} → ${slice.modelId}`).toBeDefined();
      }
    }
  });

  it("never calls a drop of more than 8 benchmark points 'low risk'", () => {
    for (const l of EVERY_LINE) {
      const to = analyzeLine(l).buckets.lowRisk?.strategy.slices[0].modelId;
      const from = score(l.modelId);
      if (to && from !== undefined) {
        expect(from - score(to)!, `${l.modelId} → ${to}`).toBeLessThanOrEqual(MAX_INDEX_DROP);
      }
    }
  });

  it("marks the example's Opus 5.5 → Haiku 5.5 switch as needing testing", () => {
    const [, tagging] = analyzeWorkload(HERO_WORKLOAD).lines;
    expect(tagging.strategy.slices[0].modelId).toBe("claude-haiku-5-5");
    expect(tagging.recommendation).toBe("needsTesting");
    expect(tagging.buckets.lowRisk?.strategy.slices[0].modelId).toBe("claude-sonnet-5-6");
  });
});
