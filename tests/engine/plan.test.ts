import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { PRESETS } from "@/content/presets";
import { analyzeWorkload } from "@/engine/analyze";
import { makeCatalog } from "@/engine/catalog";
import { currentCostMicros, strategyCostMicros } from "@/engine/cost";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { gpuBreakEven } from "@/engine/gpu";
import {
  breakEvenHitPct,
  breakEvenRedoPct,
  buildPlan,
  type LineLevers,
  NO_CHANGES,
  PLAN_LEVERS,
  planLine,
  scaleLine,
  splitCost,
  trimLine,
} from "@/engine/plan";
import type { ModelPricing, WorkloadLine } from "@/engine/types";
import { BIG } from "../fixtures/catalog";

const plain = { ...BIG, caching: "none", batchDiscount: undefined } as ModelPricing;
const A: ModelPricing = { ...plain, modelId: "A", displayName: "A", inputPer1M: 2, outputPer1M: 8 };
const B: ModelPricing = { ...plain, modelId: "B", displayName: "B", inputPer1M: 1, outputPer1M: 4 };
const AB = makeCatalog(
  [A, B],
  () => 1,
  "test",
  () => 60,
);

const line: WorkloadLine = {
  id: "x",
  label: "Tasks",
  modelId: "A",
  requestsPerMonth: 100_000,
  avgInputTokens: 2000,
  avgOutputTokens: 500,
  taskType: "chat",
  quality: "good_enough",
  prefixPct: 0,
  batchPct: 0,
};
const golden: LineLevers = {
  ...NO_CHANGES,
  hitPct: 20,
  trimTokens: 500,
  model: { kind: "model", modelId: "B" },
};
const settings = { cacheFixedUsd: 10, lookupUsdPer1k: 0 };
const usd = (n: number) => n / 1e6;

describe("golden scenario from the reconstruction brief", () => {
  it("walks $800 → $650 → $570 → $290 with savings of 150, 80 and 280", () => {
    const p = buildPlan([{ line, levers: golden }], settings, AB);
    expect(p.stages.map(usd)).toEqual([800, 650, 570, 290, 290, 290]);
    expect(PLAN_LEVERS.map((k) => usd(p.savings[k]))).toEqual([150, 80, 280, 0, 0]);
    expect(usd(p.savedMicros)).toBe(510);
    expect(usd(p.savedMicros * 12)).toBe(6120);
    expect((p.savedMicros / p.currentMicros) * 100).toBeCloseTo(63.75);
  });

  it("rejects B at 92% when 95% is required, and keeps the same-model savings", () => {
    const quality = { requiredPct: 95, currentPct: 98, candidatePct: 92 };
    const p = buildPlan([{ line, levers: { ...golden, quality } }], settings, AB);
    expect(p.lines[0].rejected).toContain("B fails quality threshold");
    expect(p.lines[0].strategy.kind).toBe("keep");
    expect(usd(p.plannedMicros)).toBe(570);
    expect(p.lines[0].costPerSuccess!.today! / 1e6).toBeCloseTo(0.00816, 5);
  });

  it("accepts B once it clears the bar, and leaves cost per success unknown without data", () => {
    const quality = { requiredPct: 90, currentPct: 98, candidatePct: 92 };
    expect(planLine(line, { ...golden, quality }, settings, AB).rejected).toBeUndefined();
    expect(planLine(line, golden, settings, AB).costPerSuccess).toBeUndefined();
  });

  it("recomputes from scratch at a 0% hit rate: no cache, no cache cost", () => {
    const p = buildPlan([{ line, levers: { ...golden, hitPct: 0 } }], settings, AB);
    expect(p.savings.responseCache).toBe(0);
    expect(usd(p.stages[1])).toBe(800);
  });
});

describe("the plan agrees with the engine", () => {
  const cases = [...PRESETS.map((p) => p.lines), HERO_WORKLOAD];
  const all = { ...NO_CHANGES, prefixCache: true, batch: true };
  it.each(cases.map((c, i) => [i, c] as const))("bucket totals match for case %i", (_, lines) => {
    const totals = analyzeWorkload(lines).totals.buckets;
    const run = (kind: "keep" | "lowRisk" | "needsTesting") =>
      buildPlan(lines.map((l) => ({ line: l, levers: { ...all, model: { kind } } }))).plannedMicros;
    expect(run("keep")).toBe(totals.safe.monthlyMicros);
    expect(run("lowRisk")).toBe(totals.lowRisk.monthlyMicros);
    expect(run("needsTesting")).toBe(totals.needsTesting.monthlyMicros);
  });

  it("savings always sum to the total, whatever the settings", () => {
    for (const hitPct of [0, 1, 37, 95])
      for (const trimTokens of [0, 333, 2500])
        for (const kind of ["keep", "lowRisk", "needsTesting"] as const) {
          const p = buildPlan(
            HERO_WORKLOAD.map((l) => ({
              line: l,
              levers: { ...all, hitPct, trimTokens, model: { kind }, escalationPct: 15 },
            })),
            { cacheFixedUsd: 25, lookupUsdPer1k: 0.02 },
          );
          expect(PLAN_LEVERS.reduce((s, k) => s + p.savings[k], 0)).toBe(p.savedMicros);
          expect(p.stages.every(Number.isInteger)).toBe(true);
        }
  });

  it("with nothing switched on, the plan is today's bill", () => {
    const p = buildPlan(HERO_WORKLOAD.map((l) => ({ line: l, levers: NO_CHANGES })));
    expect(p.savedMicros).toBe(0);
  });
});

describe("honest edges", () => {
  it("shows a loss when a cache costs more than it avoids", () => {
    const p = buildPlan(
      [{ line, levers: { ...NO_CHANGES, hitPct: 1 } }],
      { cacheFixedUsd: 50, lookupUsdPer1k: 0 },
      AB,
    );
    expect(usd(p.savedMicros)).toBe(-42);
    expect(breakEvenHitPct(line, { cacheFixedUsd: 50, lookupUsdPer1k: 0 }, AB)).toBe(6.25);
    expect(breakEvenHitPct(line, { cacheFixedUsd: 5000, lookupUsdPer1k: 0 }, AB)).toBeNull();
  });

  it("trims the changing text before the cached prefix, and never below one token", () => {
    const l = { ...line, prefixPct: 60 };
    expect(trimLine(l, 500)).toMatchObject({ avgInputTokens: 1500, prefixPct: 80 });
    expect(trimLine(l, 1000)).toMatchObject({ avgInputTokens: 1000, prefixPct: 100 });
    expect(trimLine(l, 99_999).avgInputTokens).toBe(1);
  });

  it("drops the prefix discount when trimming takes the prefix under the minimum", () => {
    const cached = { ...BIG, modelId: "A" };
    const cat = makeCatalog([cached], () => 1, "test");
    const l = { ...line, prefixPct: 60 };
    const on = { ...NO_CHANGES, prefixCache: true };
    expect(planLine(l, on, undefined, cat).savings.prefixCache).toBeGreaterThan(0);
    expect(planLine(l, { ...on, trimTokens: 1100 }, undefined, cat).savings.prefixCache).toBe(0);
  });

  it("charges routed requests that come back to today's model", () => {
    const route = HERO_WORKLOAD.map((l) => ({
      ...l,
      modelId: "deepseek-flash",
      avgOutputTokens: 800,
      taskType: "chat" as const,
      quality: "good_enough" as const,
      prefixPct: 0,
    }))[0];
    const base = { ...NO_CHANGES, model: { kind: "needsTesting" as const } };
    const clean = planLine(route, base);
    expect(clean.strategy.kind).toBe("route");
    const retried = planLine(route, { ...base, escalationPct: 50 });
    expect(retried.plannedMicros).toBeGreaterThan(clean.plannedMicros);
  });

  it("splits today's bill without losing a micro-dollar", () => {
    for (const l of HERO_WORKLOAD) {
      const s = splitCost(l);
      expect(s.freshInput + s.cachedInput + s.output).toBe(currentCostMicros(DEFAULT_CATALOG, l));
      expect(Math.min(s.freshInput, s.cachedInput, s.output)).toBeGreaterThanOrEqual(0);
    }
  });

  it("scales a workload and keeps whole tokens", () => {
    const s = scaleLine(line, { volumePct: 150, inputPct: 33, outputPct: 0 });
    expect([s.requestsPerMonth, s.avgInputTokens, s.avgOutputTokens]).toEqual([150_000, 660, 1]);
  });
});

describe("redone calls", () => {
  const toB: LineLevers = { ...NO_CHANGES, model: { kind: "model", modelId: "B" } };
  const auto = HERO_WORKLOAD[0];

  it("changes nothing at 0%", () => {
    for (const l of HERO_WORKLOAD)
      for (const kind of ["keep", "lowRisk", "needsTesting"] as const) {
        const on: LineLevers = { ...NO_CHANGES, batch: true, model: { kind } };
        expect(planLine(l, { ...on, escalationPct: 0 }).plannedMicros).toBe(
          strategyCostMicros(DEFAULT_CATALOG, l, planLine(l, on).strategy, {
            optInCaching: false,
            batch: true,
          }),
        );
      }
  });

  it("charges a switch today's price for the redone share", () => {
    // A costs $800, B $400. 10% redone on A adds $80: 400 + 80 = 480.
    const p = planLine(line, { ...toB, escalationPct: 10 }, undefined, AB);
    expect(usd(p.plannedMicros)).toBe(480);
    expect(usd(p.savings.model)).toBe(320);
  });

  it("charges a route only for the share it sends to the new model", () => {
    const route: WorkloadLine = {
      ...HERO_WORKLOAD[0],
      modelId: "deepseek-flash",
      avgOutputTokens: 800,
      taskType: "chat",
      quality: "good_enough",
      prefixPct: 0,
    };
    const on: LineLevers = { ...NO_CHANGES, model: { kind: "needsTesting" } };
    const clean = planLine(route, on);
    expect(clean.strategy.kind).toBe("route");
    const added = planLine(route, { ...on, escalationPct: 40 }).plannedMicros - clean.plannedMicros;
    const share = clean.strategy.slices[1].share;
    expect(Math.abs(added - clean.currentMicros * share * 0.4)).toBeLessThanOrEqual(1);
  });

  it("breaks even where the saving reaches zero, and shows the loss beyond it", () => {
    // B saves $400 of A's $800, so half the calls can be redone.
    expect(breakEvenRedoPct(line, toB, undefined, AB)).toBeCloseTo(50, 6);
    // The same with a real catalog, trimming and a response cache in the way.
    const real: LineLevers = {
      ...NO_CHANGES,
      hitPct: 15,
      trimTokens: 100,
      model: { kind: "lowRisk" },
    };
    for (const [l, levers, cat] of [
      [line, toB, AB],
      [auto, real, DEFAULT_CATALOG],
    ] as const) {
      const pct = breakEvenRedoPct(l, levers, undefined, cat)!;
      const at = (n: number) => planLine(l, { ...levers, escalationPct: n }, undefined, cat);
      expect(at(pct).strategy.kind).toBe("switch");
      expect(Math.abs(at(pct).savings.model)).toBeLessThanOrEqual(10_000); // one cent
      expect(at(pct - 1).savings.model).toBeGreaterThan(0);
      expect(at(pct + 1).savings.model).toBeLessThan(0);
    }
  });

  it("has no break-even when the model stays or the change saves nothing", () => {
    expect(breakEvenRedoPct(line, NO_CHANGES, undefined, AB)).toBeNull();
    const toA: LineLevers = { ...NO_CHANGES, model: { kind: "model", modelId: "A" } };
    expect(breakEvenRedoPct({ ...line, modelId: "B" }, toA, undefined, AB)).toBeNull();
  });

  it("savings still sum exactly", () => {
    for (const escalationPct of [1, 33, 100]) {
      const p = buildPlan(
        HERO_WORKLOAD.map((l) => ({
          line: l,
          levers: {
            ...NO_CHANGES,
            prefixCache: true,
            batch: true,
            model: { kind: "lowRisk" },
            escalationPct,
          },
        })),
      );
      expect(p.lines.some((l) => l.strategy.kind === "switch")).toBe(true);
      expect(PLAN_LEVERS.reduce((s, k) => s + p.savings[k], 0)).toBe(p.savedMicros);
    }
  });
});

describe("dedicated GPU break-even", () => {
  const g = {
    gpuUsdPerHour: 2,
    gpuCount: 1,
    tokensPerSecond: 1000,
    utilisationPct: 50,
    opsUsdPerMonth: 60,
  };
  it("compares a rented GPU with the serverless bill", () => {
    const r = gpuBreakEven(g, 1000, 500_000_000);
    expect(r.monthlyUsd).toBe(1500);
    expect(r.capacityTokens).toBe(1_296_000_000);
    expect(r.breakEvenTokens).toBeCloseTo(750_000_000);
  });
  it("says there is no break-even when the setup can't serve enough tokens", () => {
    expect(gpuBreakEven(g, 1000, 2_000_000_000)).toMatchObject({ fits: false });
    expect(gpuBreakEven({ ...g, tokensPerSecond: 10 }, 1, 1e9).breakEvenTokens).toBeNull();
  });
});
