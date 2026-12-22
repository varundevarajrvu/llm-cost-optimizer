import { describe, expect, it } from "vitest";
import { defaultLine, deserializeDrafts, serializeDrafts } from "@/lib/workload-draft";

describe("saved drafts", () => {
  it("keep a user's own routing share across a reload, and leave it unset otherwise", () => {
    const own = defaultLine({ id: "a", easySharePct: 65 });
    const estimate = defaultLine({ id: "b" });
    const restored = deserializeDrafts(serializeDrafts([own, estimate]));
    expect(restored?.[0].easySharePct).toBe(65);
    expect(restored?.[1].easySharePct).toBeUndefined();
  });

  it("keep empty number fields empty instead of turning them into zero", () => {
    const restored = deserializeDrafts(
      serializeDrafts([defaultLine({ id: "a", requestsPerMonth: NaN })]),
    );
    expect(Number.isNaN(restored?.[0].requestsPerMonth)).toBe(true);
  });
});
