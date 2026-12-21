import { afterEach, describe, expect, it } from "vitest";
import { clientIp, ipKey, spendCapReached, utcDay, withinLimits } from "@/server/guards";
import { buildReport, REPORT_ID_PATTERN, toPublicReport } from "@/server/reports";
import { MemoryStore } from "@/server/store";
import type { WorkloadLine } from "@/engine/types";

const LINE: WorkloadLine = {
  id: "a",
  label: "Support bot",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 40_000,
  avgInputTokens: 2000,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  prefixPct: 60,
  batchPct: 0,
};

describe("rate limiting", () => {
  it("blocks after N hits in a window and resets in the next window", async () => {
    let now = Date.UTC(2026, 11, 21, 10, 0, 0);
    const store = new MemoryStore(() => now);
    const limit = { name: "test", max: 5, windowSeconds: 60 };
    for (let i = 0; i < 5; i++) expect(await withinLimits(store, "1.2.3.4", [limit])).toBe(true);
    expect(await withinLimits(store, "1.2.3.4", [limit])).toBe(false);
    expect(await withinLimits(store, "5.6.7.8", [limit])).toBe(true); // other IPs unaffected
    now += 61_000;
    expect(await withinLimits(store, "1.2.3.4", [limit])).toBe(true);
  });

  it("reads the client IP from the first x-forwarded-for hop and never stores it raw", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(clientIp(headers)).toBe("203.0.113.7");
    expect(ipKey("203.0.113.7")).not.toContain("203.0.113.7");
    expect(ipKey("203.0.113.7")).toHaveLength(32);
  });
});

describe("daily LLM spend cap", () => {
  const original = process.env.LLM_DAILY_SPEND_CAP_USD;
  afterEach(() => {
    process.env.LLM_DAILY_SPEND_CAP_USD = original;
  });

  it("disables AI intake once today's spend reaches the cap", async () => {
    process.env.LLM_DAILY_SPEND_CAP_USD = "1";
    const store = new MemoryStore();
    const today = new Date("2026-12-21T12:00:00Z");
    expect(await spendCapReached(store, today)).toBe(false);
    await store.addLlmUsage(utcDay(today), 999_999);
    expect(await spendCapReached(store, today)).toBe(false);
    await store.addLlmUsage(utcDay(today), 1);
    expect(await spendCapReached(store, today)).toBe(true);
    // A new UTC day starts from zero.
    expect(await spendCapReached(store, new Date("2026-12-22T00:00:01Z"))).toBe(false);
  });
});

describe("reports", () => {
  it("get unguessable, non-sequential ids", () => {
    const ids = new Set(Array.from({ length: 200 }, () => buildReport([LINE]).id));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(REPORT_ID_PATTERN);
  });

  it("public version never contains email or company", () => {
    const report = buildReport([LINE]);
    const tainted = { ...report, email: "cto@acme.com", company: "Acme Corp" };
    const json = JSON.stringify(toPublicReport(tainted));
    expect(json).not.toContain("cto@acme.com");
    expect(json).not.toContain("Acme Corp");
    expect(json).toContain("Support bot");
  });

  it("are recomputed on the server from the workload, with the pricing version", () => {
    const report = buildReport([LINE]);
    expect(report.result.lines).toHaveLength(1);
    expect(report.pricingVersion).toBe(report.result.pricingVersion);
  });
});
