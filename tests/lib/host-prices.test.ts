import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { ENDPOINTS, OTHER_ENDPOINTS } from "@/data/endpoints";
import { getModel } from "@/data/pricing";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { strategyCostMicros } from "@/engine/cost";
import { cheapestAt, HOST_MODELS, hostMonthlyMicros } from "@/lib/host-prices";

describe("prices on other hosts", () => {
  it("every row has a source page and the date it was read", () => {
    for (const e of ENDPOINTS) {
      expect(e.sourceUrl, e.model).toMatch(/^https:\/\//);
      expect(e.checkedAt, e.model).toMatch(/^2026-12-\d{2}$/);
      expect(e.inputPer1M).toBeGreaterThan(0);
      expect(e.outputPer1M).toBeGreaterThan(0);
    }
  });

  it("cached and batch prices are numbers or left out, and batch never costs more", () => {
    for (const e of ENDPOINTS) {
      for (const v of [e.cacheReadPer1M, e.batchInputPer1M, e.batchOutputPer1M])
        if (v !== undefined) expect(v).toBeGreaterThan(0);
      expect(e.batchInputPer1M === undefined).toBe(e.batchOutputPer1M === undefined);
      if (e.batchInputPer1M !== undefined) {
        expect(e.batchSourceUrl).toMatch(/^https:\/\//);
        expect(e.batchInputPer1M).toBeLessThanOrEqual(e.inputPer1M);
        expect(e.batchOutputPer1M!).toBeLessThanOrEqual(e.outputPer1M);
      }
    }
  });

  it("compares each model on at least three hosts, one row per host", () => {
    for (const m of HOST_MODELS) {
      expect(m.hosts.length).toBeGreaterThanOrEqual(3);
      expect(new Set(m.hosts.map((h) => h.host)).size).toBe(m.hosts.length);
    }
  });

  it("agrees with the plan catalog where the catalog has the same host, and lists it once", () => {
    const shared = ENDPOINTS.filter((e) => !OTHER_ENDPOINTS.includes(e));
    expect(shared.map((e) => e.host).sort()).toEqual(["Groq", "Together AI"]);
    for (const e of shared) {
      const m = getModel(e.catalogId!);
      expect([e.inputPer1M, e.outputPer1M, e.cacheReadPer1M]).toEqual([
        m.inputPer1M,
        m.outputPer1M,
        m.cacheReadPer1M,
      ]);
      expect(e.batchInputPer1M).toBeCloseTo(m.inputPer1M * (1 - (m.batchDiscount ?? 0)), 6);
    }
  });

  it("the monthly figure is the engine's list price for the same workload", () => {
    const shared = ENDPOINTS.filter((e) => !OTHER_ENDPOINTS.includes(e));
    for (const e of shared) {
      const engine = HERO_WORKLOAD.reduce(
        (sum, l) =>
          sum +
          strategyCostMicros(
            DEFAULT_CATALOG,
            { ...l, modelId: e.catalogId! },
            { kind: "keep", slices: [{ modelId: e.catalogId!, share: 1 }] },
            { optInCaching: false, batch: false, noCaching: true },
          ),
        0,
      );
      expect(hostMonthlyMicros(e, HERO_WORKLOAD)).toBe(engine);
    }
    // By hand: 1,000 requests of 1,000 in and 500 out on DeepInfra is 1M in and 0.5M out.
    const line = {
      ...HERO_WORKLOAD[0],
      requestsPerMonth: 1000,
      avgInputTokens: 1000,
      avgOutputTokens: 500,
    };
    const di = ENDPOINTS.find((e) => e.host === "DeepInfra" && e.catalogId === "zai-org/GLM-5.3")!;
    expect(hostMonthlyMicros(di, [line])).toBe(562_500 + 1_250_000);
  });

  it("marks the lowest value, and none when all match or only one is known", () => {
    expect(cheapestAt([3, 1, undefined, 1])).toEqual([false, true, false, true]);
    expect(cheapestAt([2, 2])).toEqual([false, false]);
    expect(cheapestAt([undefined, 2])).toEqual([false, false]);
  });

  it("never reaches the engine: no engine file reads the host prices", () => {
    for (const f of readdirSync("src/engine"))
      expect(readFileSync(`src/engine/${f}`, "utf8"), f).not.toMatch(/endpoints|host-prices/);
  });
});
