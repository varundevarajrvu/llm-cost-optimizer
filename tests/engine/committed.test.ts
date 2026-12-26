import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { analyzeWorkload } from "@/engine/analyze";
import { buildPlan, type LineLevers, NO_CHANGES } from "@/engine/plan";
import { stagesAt } from "@/lib/report-levels";

const plan = (levers: Partial<LineLevers>, settings = { cacheFixedUsd: 0, lookupUsdPer1k: 0 }) =>
  buildPlan(
    HERO_WORKLOAD.map((line) => ({ line, levers: { ...NO_CHANGES, ...levers } })),
    settings,
  );

describe("Meterline committed capacity", () => {
  it("is a flat 20% off what the plan still pays, and never part of the saving", () => {
    const p = plan({ model: { kind: "lowRisk" }, batch: true, prefixCache: true });
    expect(p.plannedMicros).toBe(400_560_000);
    expect(p.committedSavingsMicros).toBe(80_112_000);
    expect(p.savedMicros).toBe(p.currentMicros - p.plannedMicros);
  });

  it("does not discount the running cost of a response cache", () => {
    const p = plan({ hitPct: 20 }, { cacheFixedUsd: 100, lookupUsdPer1k: 0.5 });
    const free = plan({ hitPct: 20 });
    expect(p.plannedMicros).toBeGreaterThan(free.plannedMicros);
    expect(p.committedSavingsMicros).toBe(free.committedSavingsMicros);
  });
});

describe("switching and routing are shown apart", () => {
  const routed = HERO_WORKLOAD.map((line) => ({
    line: { ...line, easySharePct: 50 },
    levers: { ...NO_CHANGES, model: { kind: "needsTesting" as const } },
  }));

  it("puts each line's model saving in the row that matches its strategy, summing exactly", () => {
    for (const p of [plan({ model: { kind: "lowRisk" } }), buildPlan(routed)]) {
      const by = (kind: string) =>
        p.lines
          .filter((l) => l.strategy.kind === kind)
          .reduce((sum, l) => sum + l.savings.model, 0);
      expect(p.modelSplit).toEqual({ switch: by("switch"), route: by("route") });
      expect(p.modelSplit.switch + p.modelSplit.route).toBe(p.savings.model);
    }
  });

  it("gives a routed line's saving to routing", () => {
    // Already on a cheap model, so moving only the easy requests beats a full switch.
    const line = { ...HERO_WORKLOAD[0], modelId: "mistral-5-flash", easySharePct: 80 };
    const p = buildPlan([{ line, levers: { ...NO_CHANGES, model: { kind: "needsTesting" } } }]);
    expect(p.lines[0].strategy.kind).toBe("route");
    expect(p.modelSplit).toEqual({ switch: 0, route: p.savings.model });
    expect(p.modelSplit.route).toBeGreaterThan(0);
  });

  it("gives the shared report the same split and discount as the plan", () => {
    const report = stagesAt(analyzeWorkload(HERO_WORKLOAD), "lowRisk");
    const p = plan({ model: { kind: "lowRisk" }, batch: true, prefixCache: true });
    expect(report.modelSplit).toEqual(p.modelSplit);
    expect(report.committedSavingsMicros).toBe(p.committedSavingsMicros);
    expect(report.stages).toEqual(p.stages);
  });
});
