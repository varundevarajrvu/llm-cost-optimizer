import { describe, expect, it, vi } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { publicLines, ReportLinker } from "@/lib/report-link";

function fakeApi() {
  let n = 0;
  return vi.fn(async () => {
    n += 1;
    return { ok: true as const, id: `id${n}`.padEnd(12, "x"), url: `https://x.test/r/${n}` };
  });
}

describe("share links are created on demand, once per set of lines", () => {
  it("makes no report until asked, then exactly one for repeated asks", async () => {
    const create = fakeApi();
    const linker = new ReportLinker(create);
    expect(create).not.toHaveBeenCalled(); // calculating alone never creates a report

    const first = await linker.ensure(HERO_WORKLOAD, true);
    const second = await linker.ensure(HERO_WORKLOAD, true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
  });

  it("shares one request between two quick clicks", async () => {
    const create = fakeApi();
    const linker = new ReportLinker(create);
    await Promise.all([linker.ensure(HERO_WORKLOAD, true), linker.ensure(HERO_WORKLOAD, true)]);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("makes a new report when the lines or the name setting change", async () => {
    const create = fakeApi();
    const linker = new ReportLinker(create);
    await linker.ensure(HERO_WORKLOAD, true);
    await linker.ensure(HERO_WORKLOAD, false);
    await linker.ensure([{ ...HERO_WORKLOAD[0], requestsPerMonth: 1 }], true);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("reuses a link restored after a reload without creating one", async () => {
    const create = fakeApi();
    const linker = new ReportLinker(create);
    linker.seed(JSON.stringify({ hideNames: true, lines: HERO_WORKLOAD }), {
      id: "restoredxxxx",
      url: "https://x.test/r/restored",
    });
    const res = await linker.ensure(HERO_WORKLOAD, true);
    expect(create).not.toHaveBeenCalled();
    expect(res).toEqual({
      ok: true,
      ref: { id: "restoredxxxx", url: "https://x.test/r/restored" },
    });
  });

  it("hides line names on the public page unless asked to show them", () => {
    expect(publicLines(HERO_WORKLOAD, true).map((l) => l.label)).toEqual(["Line 1", "Line 2"]);
    expect(publicLines(HERO_WORKLOAD, false).map((l) => l.label)).toEqual(
      HERO_WORKLOAD.map((l) => l.label),
    );
  });
});
