import { describe, expect, it } from "vitest";
import { PRESETS } from "@/content/presets";
import { DEFAULT_CATALOG, makeCatalog } from "@/engine/catalog";
import { buildPlan, type LineLevers, NO_CHANGES } from "@/engine/plan";
import { autoPickable } from "@/engine/recommend";
import type { ModelPricing, WorkloadLine } from "@/engine/types";
import { planHeadline } from "@/lib/plan-headline";
import { BIG } from "../fixtures/catalog";

const lines = PRESETS[0].lines as WorkloadLine[];
const plan = (levers: Partial<LineLevers>) =>
  buildPlan(lines.map((line) => ({ line, levers: { ...NO_CHANGES, ...levers } })));
const everything = plan({ model: { kind: "needsTesting" }, prefixCache: true, batch: true });

describe("plan headline", () => {
  it("leads with the best scenario when nothing is switched on", () => {
    const off = plan({});
    expect(off.savedMicros).toBe(0);
    const best = everything.savedMicros;
    const h = planHeadline(off, best);
    const year = Math.round((best * 12) / 1e6).toLocaleString("en-US");
    expect(h.title).toMatch(/^You could save \$[\d.,]+ a month, /);
    expect(h.title).toContain(`$${year} a year`);
    expect(h.note).toContain("Switch on the changes below.");
  });

  it("shows what you pay once some changes are on, and moves with the switches", () => {
    const batchOnly = planHeadline(plan({ batch: true }), everything.savedMicros);
    const all = planHeadline(everything, everything.savedMicros);
    expect(batchOnly.title).toMatch(/^Pay \$[\d,.]+ instead of \$1,05[78]/);
    expect(all.title).toMatch(/^Pay \$[\d,.]+ instead of \$1,05[78]/);
    expect(all.title).not.toBe(batchOnly.title);
    expect(all.note).toBe("");
  });

  it("says the setup is lean when no scenario saves $50", () => {
    const today = { currentMicros: 120e6, plannedMicros: 120e6, savedMicros: 0 };
    const none = planHeadline(today, 0);
    expect(none.title).toBe("Stay at $120.00 a month");
    expect(none.note).toContain("already lean");
    expect(planHeadline(today, 49.99e6).title).toBe("Stay at $120.00 a month");
    expect(planHeadline(today, 50e6).title).toBe("You could save $50.00 a month, $600 a year");
  });

  it("does not call a plan that costs more a saving", () => {
    const worse = { currentMicros: 120e6, plannedMicros: 150e6, savedMicros: -30e6 };
    expect(planHeadline(worse, 60e6)).toEqual({
      title: "This plan costs $30.00 more than today",
      note: "Another scenario below saves $60.00 a month.",
    });
  });
});

describe("what the top-three note says about picking", () => {
  const unscored = { ...BIG, modelId: "u" } as ModelPricing;
  const catalog = makeCatalog(
    [unscored],
    () => 1,
    "test",
    () => undefined,
  );
  const at = (quality: WorkloadLine["quality"]) => ({ ...lines[0], quality });

  it("previews are never picked, unscored models only under cheapest that works", () => {
    const preview = DEFAULT_CATALOG.models.find((m) => m.status === "preview")!;
    for (const q of ["must_stay_frontier", "good_enough", "cheapest_that_works"] as const) {
      expect(autoPickable(DEFAULT_CATALOG, preview, at(q))).toBe(false);
      expect(autoPickable(catalog, unscored, at(q))).toBe(q === "cheapest_that_works");
    }
  });
});
