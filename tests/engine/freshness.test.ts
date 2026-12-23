import { describe, expect, it } from "vitest";
import { MAX_PRICE_AGE_DAYS, staleRows } from "@/data/freshness";
import { PRICE_CHANGES } from "@/data/price-changes";
import { MODELS } from "@/data/pricing";

const rows = [
  { modelId: "a", checkedAt: "2026-12-21" },
  { modelId: "b", checkedAt: "2026-12-24" },
];

describe("price freshness", () => {
  it(`flags rows checked more than ${MAX_PRICE_AGE_DAYS} days ago, with a fixed clock`, () => {
    expect(staleRows(rows, new Date("2027-01-20T12:00:00Z"))).toEqual([]); // 30 days: still fine
    expect(staleRows(rows, new Date("2027-01-21T12:00:00Z"))).toEqual([
      { modelId: "a", checkedAt: "2026-12-21", days: 31 },
    ]);
    expect(staleRows(rows, new Date("2027-02-01T00:00:00Z")).map((r) => r.modelId)).toEqual([
      "a",
      "b",
    ]);
  });

  it("logs every change with a date, a model, a field and a source", () => {
    for (const c of PRICE_CHANGES) {
      expect(c.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.sourceUrl).toMatch(/^(https:\/\/|\/)/);
      expect(c.field.length).toBeGreaterThan(0);
    }
  });

  it("has a change-log row for every model checked after the first check", () => {
    const logged = new Set(PRICE_CHANGES.map((c) => c.modelId));
    for (const m of MODELS.filter((m) => m.checkedAt > "2026-12-21")) {
      expect(logged.has(m.modelId), m.modelId).toBe(true);
    }
  });
});
