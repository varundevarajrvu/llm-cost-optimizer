import { describe, expect, it } from "vitest";
import {
  afterFailedIntake,
  blockingSummary,
  defaultLine,
  deserializeDrafts,
  serializeDrafts,
  validateDraft,
} from "@/lib/workload-draft";

describe("saved drafts", () => {
  it("keep a user's own routing share across a reload, and leave it unset otherwise", () => {
    const own = defaultLine({ id: "a", easySharePct: 65 });
    const estimate = defaultLine({ id: "b" });
    const restored = deserializeDrafts(serializeDrafts([own, estimate]));
    expect(restored?.[0].easySharePct).toBe(65);
    expect(restored?.[1].easySharePct).toBeUndefined();
  });

  it("keep a measured cache hit rate, and still load saves made before the field existed", () => {
    const own = defaultLine({ id: "a", cacheHitPct: 40, exportCachedPct: 30 });
    const restored = deserializeDrafts(serializeDrafts([own, defaultLine({ id: "b" })]));
    expect(restored?.map((l) => l.cacheHitPct)).toEqual([40, undefined]);
    expect(restored?.[0].exportCachedPct).toBe(30);
    const v = validateDraft(own);
    expect(v.ok && v.line).toMatchObject({ cacheHitPct: 40 });
    expect(v.ok && "exportCachedPct" in v.line).toBe(false);
  });

  it("keep empty number fields empty instead of turning them into zero", () => {
    const restored = deserializeDrafts(
      serializeDrafts([defaultLine({ id: "a", requestsPerMonth: NaN })]),
    );
    expect(Number.isNaN(restored?.[0].requestsPerMonth)).toBe(true);
  });
});

describe("calculate is blocked until every line is complete", () => {
  it("treats a line with no model as invalid, with a message on the model field", () => {
    const v = validateDraft(defaultLine({ id: "a", modelId: "" }));
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors.modelId).toBe("Pick the model this workload uses today.");
  });

  it("treats missing or zero numbers as invalid and a complete line as valid", () => {
    expect(validateDraft(defaultLine({ id: "a", requestsPerMonth: NaN })).ok).toBe(false);
    expect(validateDraft(defaultLine({ id: "a", avgInputTokens: 0 })).ok).toBe(false);
    expect(validateDraft(defaultLine({ id: "a" })).ok).toBe(true);
  });

  it("summarises what's blocking for the live region, and clears once fixed", () => {
    const noModel = { modelId: "Pick the model this workload uses today." };
    expect(blockingSummary([noModel, {}])).toBe("1 line needs a model before we can calculate.");
    expect(blockingSummary([noModel, noModel])).toBe(
      "2 lines need a model before we can calculate.",
    );
    expect(blockingSummary([{ ...noModel, requestsPerMonth: "Enter requests" }])).toBe(
      "1 line needs fixing before we can calculate.",
    );
    expect(blockingSummary([{}, {}])).toBeNull();
  });
});

describe("a failed plain-English parse never leaves lines that look like they came from it", () => {
  const parsed = [defaultLine({ id: "a", label: "Support bot" }), defaultLine({ id: "b" })];

  it("clears untouched lines to one blank line", () => {
    const next = afterFailedIntake(parsed, false);
    expect(next.keptPrevious).toBe(false);
    expect(next.lines).toHaveLength(1);
    expect(next.lines[0]).toMatchObject({ label: "", modelId: "" });
    expect(Number.isNaN(next.lines[0].requestsPerMonth)).toBe(true);
  });

  it("keeps lines the user edited, and flags them so the notice can say so", () => {
    const next = afterFailedIntake(parsed, true);
    expect(next.keptPrevious).toBe(true);
    expect(next.lines).toBe(parsed);
  });
});
