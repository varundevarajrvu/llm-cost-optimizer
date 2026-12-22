import { describe, expect, it } from "vitest";
import { priceAge, STALE_AFTER_DAYS } from "@/lib/price-age";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("price age on a report", () => {
  it("is fresh within the window, and before the page knows today's date", () => {
    expect(priceAge("2026-12-21", day("2027-01-15"), "2026-12-21")).toEqual({ kind: "fresh" });
    expect(priceAge("2026-12-21", null, "2026-12-21")).toEqual({ kind: "fresh" });
  });

  it(`flags prices older than ${STALE_AFTER_DAYS} days`, () => {
    expect(priceAge("2026-12-21", day("2027-02-01"), "2026-12-21")).toEqual({
      kind: "old",
      days: 42,
    });
  });

  it("says so when the calculator has newer prices than the report, even before hydration", () => {
    expect(priceAge("2026-12-21", null, "2027-01-10")).toEqual({
      kind: "superseded",
      current: "2027-01-10",
    });
  });
});
