import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { DEFAULT_CATALOG, makeCatalog } from "@/engine/catalog";
import { cacheHitRate, currentCostMicros } from "@/engine/cost";
import { assumedHitRate, buildPlan, NO_CHANGES, planLine } from "@/engine/plan";
import { WorkloadLineSchema } from "@/engine/schema";
import type { WorkloadLine } from "@/engine/types";
import { buildReport, toPublicReport } from "@/server/reports";
import { BIG } from "../fixtures/catalog";

const catalog = makeCatalog([BIG], () => 1, "test");
const line: WorkloadLine = {
  id: "x",
  label: "Docs",
  modelId: "big",
  requestsPerMonth: 10_000,
  avgInputTokens: 4000,
  avgOutputTokens: 100,
  taskType: "chat",
  quality: "good_enough",
  prefixPct: 50,
  batchPct: 0,
};
const on = { ...NO_CHANGES, prefixCache: true };
const saving = (l: WorkloadLine) => planLine(l, on, undefined, catalog).savings.prefixCache;

describe("a measured cache hit rate", () => {
  it("replaces the estimate in the prefix-cache saving", () => {
    // 2,000 of 4,000 input tokens repeat. Uncached they cost 2,000 × $10/M = $0.02 a request.
    // At 50% hits: 2,000 × (0.5 × $1 + 0.5 × $12.50)/M = $0.0135. Saving $0.0065 × 10,000 = $65.
    expect(saving({ ...line, cacheHitPct: 50 }) / 1e6).toBe(65);
    expect(saving(line)).not.toBe(saving({ ...line, cacheHitPct: 50 }));
  });

  it("is ignored when left out: same numbers as before the field existed", () => {
    expect(cacheHitRate(BIG, 10_000, undefined)).toBe(cacheHitRate(BIG, 10_000));
    const strip = HERO_WORKLOAD.map((l) => ({ ...l, cacheHitPct: undefined }));
    const run = (lines: WorkloadLine[]) =>
      buildPlan(
        lines.map((l) => ({ line: l, levers: { ...on, batch: true, model: { kind: "lowRisk" } } })),
      );
    expect(run(strip).stages).toEqual(run(HERO_WORKLOAD).stages);
    expect((run(strip).currentMicros / 1e6).toFixed(2)).toBe("1057.68");
    expect((run(strip).plannedMicros / 1e6).toFixed(2)).toBe("400.56");
  });

  it("is held to the 90% ceiling", () => {
    expect(cacheHitRate(BIG, 10, 95)).toBe(0.9);
    expect(saving({ ...line, cacheHitPct: 95 })).toBe(saving({ ...line, cacheHitPct: 90 }));
  });

  it("claims nothing when the measured rate is too low to pay for the writes", () => {
    expect(saving({ ...line, cacheHitPct: 0 })).toBe(0);
  });

  it("changes today's bill where the provider already caches", () => {
    const auto = makeCatalog([{ ...BIG, caching: "automatic" }], () => 1, "test");
    const cost = (cacheHitPct?: number) => currentCostMicros(auto, { ...line, cacheHitPct });
    expect(cost(80)).toBeLessThan(cost(20));
    expect(assumedHitRate({ ...line, cacheHitPct: 20 }, auto)).toBe(0.2);
  });

  it("is validated, and survives into a shared report the server recomputes", () => {
    const ok = (cacheHitPct: number) =>
      WorkloadLineSchema.safeParse({ ...HERO_WORKLOAD[0], cacheHitPct }).success;
    expect([0, 95, 96, -1].map(ok)).toEqual([true, true, false, false]);
    const own = { ...HERO_WORKLOAD[0], cacheHitPct: 10 };
    const report = toPublicReport(buildReport([own]));
    expect(report.lines[0].cacheHitPct).toBe(10);
    expect(report.result.totals.currentMicros).toBe(currentCostMicros(DEFAULT_CATALOG, own));
    expect(report.result.totals.buckets.safe.monthlyMicros).not.toBe(
      toPublicReport(buildReport([HERO_WORKLOAD[0]])).result.totals.buckets.safe.monthlyMicros,
    );
  });
});
