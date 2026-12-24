import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { analyzeWorkload } from "@/engine/analyze";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { MODELS } from "@/data/pricing";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/engine/types";
import { explainWorkload, type WalkRow } from "@/engine/explain";
import { BIG, fixtureCatalog, line, MID, SMALL } from "../fixtures/catalog";

/** The maths a row shows must land exactly on the engine's own number. */
function checkCost(row: WalkRow) {
  if (row.kind !== "today" && row.kind !== "model") return;
  const { terms, listMicros, autoCachingMicros, totalMicros } = row.cost;
  for (const t of terms) {
    const out = t.outputTokens * (t.reasoningMultiplier ?? 1);
    expect(t.perRequestMicros).toBeCloseTo(t.inputTokens * t.inputPer1M + out * t.outputPer1M);
    expect(t.totalMicros).toBe(Math.round(t.requests * t.perRequestMicros));
  }
  expect(terms.reduce((s, t) => s + t.totalMicros, 0)).toBe(listMicros);
  expect(listMicros - autoCachingMicros).toBe(totalMicros);
  expect(autoCachingMicros).toBeGreaterThanOrEqual(0);
}

describe("explainWorkload", () => {
  it("walks the hero example from today's cost to the optimised cost, step by step", () => {
    const result = analyzeWorkload(HERO_WORKLOAD);
    const walk = explainWorkload(HERO_WORKLOAD, result)!;
    expect(walk).not.toBeNull();
    expect(walk.steps.map((s) => s.key)).toEqual(["today", "model", "caching", "batch"]);
    expect(walk.currentMicros).toBe(result.totals.currentMicros);
    expect(walk.optimisedMicros).toBe(result.totals.optimisedMicros);
    expect(walk.steps.at(-1)!.afterMicros).toBe(result.totals.optimisedMicros);

    // Each step's drop is the previous total minus this one, and the drops add up to the saving.
    let level = walk.currentMicros;
    for (const step of walk.steps.slice(1)) {
      expect(step.savingMicros).toBe(level - step.afterMicros);
      level = step.afterMicros;
    }
    const drops = walk.steps.reduce((s, x) => s + x.savingMicros, 0);
    expect(drops).toBe(result.totals.monthlySavingsMicros);

    // Same split as the lever chart.
    const { byLever } = result.totals;
    expect(walk.steps[1].savingMicros).toBe(byLever.switch + byLever.route);
    expect(walk.steps[2].savingMicros).toBe(byLever.caching);
    expect(walk.steps[3].savingMicros).toBe(byLever.batch);

    for (const step of walk.steps) step.rows.forEach(checkCost);
  });

  it("row savings in each step add up to the step's drop", () => {
    const result = analyzeWorkload(HERO_WORKLOAD);
    const walk = explainWorkload(HERO_WORKLOAD, result)!;
    for (const step of walk.steps.slice(1)) {
      const rows = step.rows.reduce((s, r) => s + ("savingMicros" in r ? r.savingMicros : 0), 0);
      expect(rows).toBe(step.savingMicros);
    }
  });

  it("shows caching and batch maths with the user's own numbers", () => {
    const catalog = fixtureCatalog([BIG, MID, SMALL]);
    // 100k requests on Big, 2,000 of 2,500 input tokens repeated, 40% can wait.
    const input = [
      line({
        requestsPerMonth: 100_000,
        avgInputTokens: 2500,
        avgOutputTokens: 200,
        prefixPct: 80,
        batchPct: 40,
      }),
    ];
    const result = analyzeWorkload(input, catalog);
    const walk = explainWorkload(input, result, catalog)!;

    const today = walk.steps[0].rows[0];
    expect(today.kind).toBe("today");
    if (today.kind === "today") {
      // 2,500 × $10/M + 200 × $30/M = 31,000 µ$ = $0.031 a request, × 100k = $3,100.
      expect(today.cost.terms[0].perRequestMicros).toBe(31_000);
      expect(today.cost.totalMicros).toBe(3_100_000_000);
    }

    const caching = walk.steps[2].rows[0];
    expect(caching.kind).toBe("caching");
    if (caching.kind === "caching") {
      expect(caching.math.prefixTokens).toBe(2000);
      expect(caching.math.readPer1M).toBe(1);
      expect(caching.math.writePer1M).toBe(12.5);
      expect(caching.math.hitPct).toBeGreaterThan(80);
    }

    const batch = walk.steps[3].rows[0];
    expect(batch.kind).toBe("batch");
    if (batch.kind === "batch") {
      expect(batch.math).toMatchObject({ batchPct: 40, requests: 40_000, discountPct: 50 });
    }
  });

  it("marks steps that didn't apply, with the engine's reason", () => {
    const catalog = fixtureCatalog([BIG, MID, SMALL]);
    const input = [line({ prefixPct: 0, batchPct: 0 })];
    const walk = explainWorkload(input, analyzeWorkload(input, catalog), catalog)!;
    expect(walk.steps[2].rows[0]).toMatchObject({
      kind: "skipped",
      note: "No repeated prefix to cache.",
    });
    expect(walk.steps[3].rows[0]).toMatchObject({
      kind: "skipped",
      note: "No requests marked as able to wait.",
    });
    expect(walk.steps[2].savingMicros).toBe(0);
  });

  it("refuses to explain a report calculated with different prices", () => {
    const result = { ...analyzeWorkload(HERO_WORKLOAD), pricingVersion: "2026-12-01" };
    expect(explainWorkload(HERO_WORKLOAD, result, DEFAULT_CATALOG)).toBeNull();
  });

  it("refuses to explain when the inputs don't reproduce the result", () => {
    const result = analyzeWorkload(HERO_WORKLOAD);
    const edited = HERO_WORKLOAD.map((l, i) =>
      i === 0 ? { ...l, requestsPerMonth: l.requestsPerMonth * 2 } : l,
    );
    expect(explainWorkload(edited, result)).toBeNull();
    expect(explainWorkload(HERO_WORKLOAD.slice(1), result)).toBeNull();
  });

  it("adds up exactly for every catalog model, task type and quality bar", () => {
    const kinds = new Set<string>();
    for (const model of MODELS) {
      for (const taskType of TASK_TYPES) {
        for (const quality of QUALITY_REQUIREMENTS) {
          const input = [
            {
              id: "a",
              label: "A",
              modelId: model.modelId,
              requestsPerMonth: 120_000,
              avgInputTokens: 4000,
              avgOutputTokens: 400,
              taskType,
              quality,
              prefixPct: 60,
              batchPct: 30,
            },
          ];
          const result = analyzeWorkload(input);
          const walk = explainWorkload(input, result)!;
          expect(walk.optimisedMicros).toBe(result.totals.optimisedMicros);
          for (const step of walk.steps) {
            step.rows.forEach(checkCost);
            step.rows.forEach((r) => kinds.add(r.kind === "model" ? r.strategy : r.kind));
            const rows = step.rows.reduce(
              (t, r) => t + ("savingMicros" in r ? r.savingMicros : 0),
              0,
            );
            if (step.key !== "today") expect(rows).toBe(step.savingMicros);
          }
        }
      }
    }
    // The sweep reaches every kind of row, routing included.
    expect([...kinds].sort()).toEqual(["batch", "caching", "route", "skipped", "switch", "today"]);
  });
});
