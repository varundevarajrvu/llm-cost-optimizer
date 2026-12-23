import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import { analyzeWorkload } from "@/engine/analyze";
import { DEMO_REPORT_ID, demoReport } from "@/server/demo-report";
import { loadPublicReport } from "@/server/load-report";

/** Any key that could carry a person's details, anywhere in the object. */
function piiKeys(value: unknown, path = ""): string[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => [
    ...(/email|company|role|spend_?band|wants_?call/i.test(k) ? [`${path}${k}`] : []),
    ...piiKeys(v, `${path}${k}.`),
  ]);
}

describe("the /r/demo example report", () => {
  it("is the hero example, calculated live", async () => {
    const report = await loadPublicReport(DEMO_REPORT_ID);
    expect(report?.id).toBe("demo");
    expect(report?.result.totals).toEqual(analyzeWorkload(HERO_WORKLOAD).totals);
  });

  it("carries no email, company or other contact fields", () => {
    expect(piiKeys(demoReport())).toEqual([]);
  });
});
