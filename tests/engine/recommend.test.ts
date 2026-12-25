import { describe, expect, it } from "vitest";
import { analyzeLine, analyzeWorkload } from "@/engine/analyze";
import { exclusionReason } from "@/engine/recommend";
import { makeCatalog } from "@/engine/catalog";
import { BIG, fixtureCatalog, line, MID, SMALL } from "../fixtures/catalog";

describe("model switch", () => {
  it("picks the cheapest model whose tier for this task meets the requirement", () => {
    const l = line({ taskType: "classification_extraction", quality: "good_enough" });
    const result = analyzeLine(l, fixtureCatalog());
    expect(result.strategy).toEqual({ kind: "switch", slices: [{ modelId: "small", share: 1 }] });
  });

  it("never moves a must_stay_frontier line to a lower tier", () => {
    const result = analyzeLine(line({ quality: "must_stay_frontier" }), fixtureCatalog());
    expect(result.strategy.kind).toBe("keep");
    expect(result.options).toEqual([]);
  });

  it("excludes models whose context window is smaller than the request", () => {
    const l = line({
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
      avgInputTokens: 50_000,
      avgOutputTokens: 100,
    });
    const result = analyzeLine(l, fixtureCatalog());
    expect(result.strategy.slices[0].modelId).toBe("mid");
    expect(result.options.map((o) => o.modelId)).not.toContain("small");
  });

  it("excludes models missing a capability the task needs", () => {
    const noJson = { ...SMALL, capabilities: [] };
    const l = line({ taskType: "classification_extraction", quality: "cheapest_that_works" });
    expect(exclusionReason(fixtureCatalog(), noJson, l, 3)).toBe("capability");
    expect(exclusionReason(fixtureCatalog(), SMALL, l, 3)).toBeNull();
  });
});

describe("routing", () => {
  const catalog = fixtureCatalog([BIG, SMALL]);
  const chat = line({ taskType: "chat", quality: "good_enough" });

  it("keeps the current model for hard requests and sends the stated easy share to a small one", () => {
    const result = analyzeLine(chat, catalog);
    expect(result.strategy).toEqual({
      kind: "route",
      slices: [
        { modelId: "big", share: 0.6 },
        { modelId: "small", share: 0.4 },
      ],
    });
    // 600 × 25,000 µ$ on Big + 400 × (1,000 × 0.5 + 500 × 1.5) µ$ on Small
    expect(result.stages.afterModel).toBe(15_500_000);
  });

  it("is mutually exclusive with a switch", () => {
    for (const l of [
      chat,
      line({ taskType: "classification_extraction", quality: "good_enough" }),
    ]) {
      const applied = analyzeLine(l, fixtureCatalog())
        .levers.filter((x) => x.key === "switch" || x.key === "route")
        .filter((x) => x.status === "applied");
      expect(applied.length).toBeLessThanOrEqual(1);
    }
  });

  it("never keeps hard requests on a current model that fails the quality bar", () => {
    // Small is tier 4 for agentic work, so it can't be the "hard requests" half of a route.
    const l = line({ modelId: "small", taskType: "agentic_multistep", quality: "good_enough" });
    const result = analyzeLine(l, fixtureCatalog([BIG, MID, SMALL]));
    expect(result.strategy.kind).not.toBe("route");
    expect(result.warnings.some((w) => w.includes("below your stated quality bar"))).toBe(true);
  });

  it("is off for must_stay_frontier", () => {
    const result = analyzeLine({ ...chat, quality: "must_stay_frontier" }, catalog);
    expect(result.strategy.kind).toBe("keep");
  });

  it("uses the user's own easy share instead of our estimate when given", () => {
    const result = analyzeLine({ ...chat, easySharePct: 70 }, catalog);
    expect(result.strategy.slices).toEqual([
      { modelId: "big", share: 0.3 },
      { modelId: "small", share: 0.7 },
    ]);
    expect(result.reason).toContain("your 70%");
    // 300 × 25,000 µ$ on Big + 700 × (1,000 × 0.5 + 500 × 1.5) µ$ on Small
    expect(result.stages.afterModel).toBe(8_375_000);
  });

  it("treats an easy share of 0 as 'don't route this line'", () => {
    const result = analyzeLine({ ...chat, easySharePct: 0 }, catalog);
    expect(result.strategy.kind).not.toBe("route");
  });
});

describe("lever attribution", () => {
  // Switch Big → Mid, then cache on Mid, then batch.
  const catalog = fixtureCatalog([BIG, MID]);
  const l = line({
    taskType: "classification_extraction",
    quality: "good_enough",
    requestsPerMonth: 100_000,
    avgInputTokens: 2000,
    avgOutputTokens: 100,
    prefixPct: 60,
    batchPct: 50,
  });

  it("prices caching on the new model, not the one being replaced", () => {
    const result = analyzeLine(l, catalog);
    const caching = result.levers.find((x) => x.key === "caching")!;
    // On Mid: 1,200 × ($2 − (0.9 × $0.20 + 0.1 × $2.50)) × 100,000 = $188.40
    // (on Big it would have been $942 — counting that would be double counting)
    expect(caching.savingsMicros).toBe(188_400_000);
  });

  it("adds up exactly to current − optimised (no double counting)", () => {
    const result = analyzeWorkload([l, line({ id: "l2", batchPct: 20 })], catalog);
    const sum = Object.values(result.totals.byLever).reduce((a, b) => a + b, 0);
    expect(sum).toBe(result.totals.currentMicros - result.totals.optimisedMicros);
    expect(result.totals.monthlySavingsMicros).toBe(sum);
    for (const r of result.lines) {
      expect(r.levers.every((x) => x.savingsMicros >= 0)).toBe(true);
    }
  });

  it("applies Meterline's 20% last and keeps it out of the free-savings headline", () => {
    const result = analyzeWorkload([l], catalog);
    const { totals } = result;
    expect(totals.committedSavingsMicros).toBe(Math.round(totals.optimisedMicros * 0.2));
    expect(totals.withMeterlineMicros).toBe(totals.optimisedMicros - totals.committedSavingsMicros);
    expect(totals.monthlySavingsMicros).toBe(totals.currentMicros - totals.optimisedMicros);
    expect(totals.annualSavingsMicros).toBe(totals.monthlySavingsMicros * 12);
    expect(result.highSavings).toBe(true);
  });
});

describe("honest results", () => {
  it("flags tiny or already-efficient workloads instead of inventing savings", () => {
    const result = analyzeWorkload([line({ requestsPerMonth: 100 })], fixtureCatalog());
    expect(result.totals.monthlySavingsMicros).toBe(0);
    expect(result.alreadyEfficient).toBe(true);
    expect(result.highSavings).toBe(false);
    expect(result.lines[0].reason).toContain("already");
  });

  it("keeps a line that is already on the cheapest acceptable model", () => {
    const l = line({
      modelId: "small",
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
    });
    const result = analyzeLine(l, fixtureCatalog());
    expect(result.strategy.kind).toBe("keep");
    expect(result.stages.afterBatch).toBe(result.stages.current);
  });
});

describe("quality gap: benchmark scores back up the tiers", () => {
  const options = (r: ReturnType<typeof analyzeLine>) => r.options.map((o) => o.modelId);
  const picked = (r: ReturnType<typeof analyzeLine>) => r.strategy.slices.map((s) => s.modelId);
  const realLine = (over: Parameters<typeof line>[0]) =>
    line({ requestsPerMonth: 50_000, avgInputTokens: 6_000, avgOutputTokens: 1_500, ...over });

  it("never moves a Sonnet 5.5 coding line (52) to Mistral 5 Flash (37) or Nano (33)", () => {
    const r = analyzeLine(
      realLine({
        modelId: "claude-sonnet-5-5",
        taskType: "code_generation",
        quality: "good_enough",
      }),
    );
    for (const m of ["mistral-5-flash", "mistral-5-nano"]) {
      expect(picked(r)).not.toContain(m);
      expect(options(r)).not.toContain(m);
    }
  });

  it("never offers Gemini Hydrogen (50) under top-models-only, e.g. for a GPT-6.2 Sol summariser", () => {
    const r = analyzeLine(
      realLine({
        modelId: "gpt-6.2-sol",
        taskType: "summarisation",
        quality: "must_stay_frontier",
      }),
    );
    expect(picked(r)).not.toContain("gemini-4-hydrogen");
    expect(options(r)).not.toContain("gemini-4-hydrogen");
    for (const o of r.options) expect(o.qualityScore?.to ?? 0).toBeGreaterThanOrEqual(55);
  });

  it("doesn't apply the gap rule to 'cheapest that works'", () => {
    const r = analyzeLine(
      realLine({
        modelId: "claude-opus-5-5",
        taskType: "classification_extraction",
        quality: "cheapest_that_works",
      }),
    );
    // Opus 5.5 scores 55. The pick (Mistral 5 Nano, 33, or GPT-6 Luna, 24) is well over 8 points
    // lower: allowed, because the user asked for the cheapest model that works.
    const to = r.options.find((o) => o.modelId === picked(r)[0])?.qualityScore?.to;
    expect(picked(r)[0]).not.toBe("claude-opus-5-5");
    expect(55 - (to ?? 55)).toBeGreaterThan(8);
  });

  it("never picks a preview model, though it may list one as a badged option", () => {
    const preview = { ...SMALL, status: "preview" as const };
    const cat = fixtureCatalog([BIG, MID, preview]);
    for (const quality of ["must_stay_frontier", "good_enough", "cheapest_that_works"] as const) {
      const r = analyzeLine(line({ quality }), cat);
      expect(r.strategy.slices.map((s) => s.modelId)).not.toContain("small");
      const listed = r.options.find((o) => o.modelId === "small");
      if (listed) expect(listed.preview).toBe(true);
    }
  });

  it("labels options without a score as judgment calls", () => {
    const cat = makeCatalog([BIG, MID, SMALL], fixtureCatalog().tierOf, "test");
    const r = analyzeLine(line({ quality: "cheapest_that_works" }), cat);
    expect(r.options.every((o) => o.judgment && o.qualityScore === undefined)).toBe(true);
  });
});

describe("the reason when the current model stays", () => {
  it("says a cheaper model is within 5% instead of calling the current one the cheapest", () => {
    // Near costs 3% less than Big at the same tier: below the 5% bar for a switch.
    const near = {
      ...BIG,
      modelId: "near",
      displayName: "Near",
      inputPer1M: 9.7,
      outputPer1M: 29.1,
      cacheReadPer1M: 0.97,
      cacheWritePer1M: 12.125,
    };
    const tiers = fixtureCatalog().tierOf;
    const cat = makeCatalog(
      [BIG, near],
      (id, task) => tiers(id === "near" ? "big" : id, task),
      "test",
      () => 60,
    );
    const r = analyzeLine(line({ quality: "good_enough" }), cat);
    expect(r.strategy.kind).toBe("keep");
    expect(r.reason).toMatch(
      /^Within 5% of the cheapest option \(\$[\d,.]+\/mo on Near\), so not worth a switch\./,
    );
    expect(r.reason).not.toContain("already the cheapest");
  });

  it("names a cheaper preview model rather than calling the current one the cheapest", () => {
    const preview = { ...SMALL, status: "preview" as const };
    const r = analyzeLine(
      line({ modelId: "mid", quality: "cheapest_that_works" }),
      fixtureCatalog([BIG, MID, preview]),
    );
    expect(r.strategy.kind).toBe("keep");
    expect(r.reason).toMatch(/^Small would cost less .* but is still in preview/);
  });

  it("calls the current model the cheapest only when nothing cheaper exists", () => {
    const r = analyzeLine(
      line({ modelId: "small", quality: "cheapest_that_works" }),
      fixtureCatalog(),
    );
    expect(r.strategy.kind).toBe("keep");
    expect(r.reason).toContain("Small is already the cheapest");
  });
});
