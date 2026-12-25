import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD, heroExample } from "@/content/examples";
import { DEMO_REPORT_ID, demoReport } from "@/server/demo-report";
import { loadPublicReport } from "@/server/load-report";
import { buildReport, toPublicReport } from "@/server/reports";

/** Any key that could carry a person's details, anywhere in the object. */
function piiKeys(value: unknown, path = ""): string[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => [
    ...(/email|company|role|spend_?band|wants_?call/i.test(k) ? [`${path}${k}`] : []),
    ...piiKeys(v, `${path}${k}.`),
  ]);
}

describe("the /r/demo example report", () => {
  it("shows the same figures as the landing page example, total and line by line", async () => {
    const report = await loadPublicReport(DEMO_REPORT_ID);
    const landing = heroExample();
    const figures = (result: typeof landing) =>
      result.lines.map((l) => ({ label: l.label, stages: l.stages, strategy: l.strategy }));
    expect(report?.id).toBe("demo");
    expect(report!.result.totals).toEqual(landing.totals);
    expect(figures(report!.result)).toEqual(figures(landing));
  });

  it("carries no email, company or other contact fields", () => {
    expect(piiKeys(demoReport())).toEqual([]);
  });
});

describe("public report pages", () => {
  it("expose no contact details, even if a stored record ever carried them", () => {
    const stored = {
      ...buildReport(HERO_WORKLOAD),
      email: "someone@example.com",
      company: "Acme",
      role: "CTO",
      spendBand: "$1k–$5k",
      wantsCall: true,
    };
    expect(piiKeys(toPublicReport(stored))).toEqual([]);
  });
});

describe("reports saved before the three answers existed", () => {
  it("still open, with the answers recomputed from their lines", () => {
    const stored = buildReport(HERO_WORKLOAD);
    const { buckets: _b, ...oldTotals } = stored.result.totals;
    const old = {
      ...stored,
      result: {
        ...stored.result,
        totals: oldTotals,
        lines: stored.result.lines.map(({ buckets: _x, recommendation: _y, ...l }) => l),
      },
    } as unknown as typeof stored;
    const pub = toPublicReport(old);
    expect(pub.result.totals.buckets.safe.monthlyMicros).toBe(
      stored.result.totals.buckets.safe.monthlyMicros,
    );
    expect(pub.result.lines[0].buckets.safe).toBeDefined();
  });
});
