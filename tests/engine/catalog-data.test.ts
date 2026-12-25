import { describe, expect, it } from "vitest";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { bandForIndex, getTierPlacement, levelOf, TIERED_MODEL_IDS } from "@/data/tiers";
import { analyzeLine, analyzeWorkload } from "@/engine/analyze";
import { makeCatalog } from "@/engine/catalog";
import { BIG, fixtureCatalog, line as fixtureLine, MID } from "../fixtures/catalog";
import { WorkloadLineSchema } from "@/engine/schema";
import { PROVIDERS, TASK_TYPES } from "@/engine/types";

describe("real pricing catalog", () => {
  it("has a source URL and a checked date for every model", () => {
    for (const m of MODELS) {
      expect(m.sourceUrl, m.modelId).toMatch(/^https:\/\//);
      expect(m.checkedAt, m.modelId).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (m.caching !== "none") expect(m.cacheSourceUrl, m.modelId).toMatch(/^https:\/\//);
      if (m.batchDiscount !== undefined) expect(m.batchSourceUrl, m.modelId).toMatch(/^https:\/\//);
    }
  });

  it("has unique ids and sane prices", () => {
    expect(new Set(MODELS.map((m) => m.modelId)).size).toBe(MODELS.length);
    for (const m of MODELS) {
      expect(m.inputPer1M).toBeGreaterThan(0);
      expect(m.outputPer1M).toBeGreaterThan(0);
      if (m.cacheReadPer1M !== undefined) expect(m.cacheReadPer1M).toBeLessThan(m.inputPer1M);
    }
  });

  // Mistral 5 Flash and Nano are Public Preview, so "available" means current or preview.
  it("covers every provider with a flagship and a smallest available model", () => {
    for (const p of PROVIDERS) {
      const current = MODELS.filter((m) => m.provider === p && m.status !== "legacy");
      expect(
        current.some((m) => m.tier === "flagship"),
        PROVIDER_NAMES[p],
      ).toBe(true);
      expect(
        current.some((m) => m.tier === "small"),
        PROVIDER_NAMES[p],
      ).toBe(true);
    }
  });

  it("has a quality tier for every model and task", () => {
    expect([...TIERED_MODEL_IDS].sort()).toEqual(MODELS.map((m) => m.modelId).sort());
    for (const m of MODELS) {
      for (const t of TASK_TYPES) expect(getTierPlacement(m.modelId, t).sourceUrl).toBeTruthy();
    }
  });

  it("produces a consistent report for a realistic workload", () => {
    const lines = [
      {
        id: "a",
        label: "Support bot",
        modelId: "gpt-4o",
        requestsPerMonth: 40_000,
        avgInputTokens: 3000,
        avgOutputTokens: 300,
        taskType: "chat" as const,
        quality: "good_enough" as const,
        prefixPct: 70,
        batchPct: 0,
      },
      {
        id: "b",
        label: "Nightly ticket tagging",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 200_000,
        avgInputTokens: 800,
        avgOutputTokens: 20,
        taskType: "classification_extraction" as const,
        quality: "cheapest_that_works" as const,
        prefixPct: 50,
        batchPct: 100,
      },
    ].map((l) => WorkloadLineSchema.parse(l));
    const result = analyzeWorkload(lines);
    const sum = Object.values(result.totals.byLever).reduce((a, b) => a + b, 0);
    expect(sum).toBe(result.totals.monthlySavingsMicros);
    expect(result.totals.optimisedMicros).toBeLessThanOrEqual(result.totals.currentMicros);
    // Legacy models are never recommended.
    for (const r of result.lines) {
      for (const s of r.strategy.slices) {
        if (s.modelId !== r.currentModelId) {
          expect(MODELS.find((m) => m.modelId === s.modelId)!.status).toBe("current");
        }
      }
    }
  });
});

describe("24 Dec catalog changes", () => {
  const byId = (id: string) => MODELS.find((m) => m.modelId === id);

  it("adds the new Anthropic models with sources, dates and a valid status", () => {
    for (const id of [
      "claude-opus-5-6",
      "claude-sonnet-5-6",
      "claude-mythos-5-2",
      "claude-haiku-4-5",
    ]) {
      const m = byId(id);
      expect(m, id).toBeDefined();
      expect(m!.sourceUrl, id).toMatch(/^https:\/\//);
      expect(m!.checkedAt, id).toBe("2026-12-24");
    }
    for (const m of MODELS) expect(["current", "legacy", "preview"]).toContain(m.status);
  });

  it("marks Mistral 5 Flash and Nano and Claude Mythos 5.2 as preview", () => {
    for (const id of ["mistral-5-flash", "mistral-5-nano", "claude-mythos-5-2"]) {
      expect(byId(id)?.status, id).toBe("preview");
    }
  });

  it("runs a DeepSeek line's can-wait share off-peak at half price (no batch API)", () => {
    const line = {
      id: "d",
      label: "Nightly",
      modelId: "deepseek-flash",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "summarisation" as const,
      quality: "good_enough" as const,
      prefixPct: 0,
      batchPct: 100,
    };
    const r = analyzeWorkload([line]).lines[0];
    expect(r.buckets.safe.monthlyMicros * 2).toBe(r.stages.current);
    expect(r.buckets.safe.byLever.batch).toBe(r.stages.current / 2);
  });

  it("breaks a cost tie (within 1%) by benchmark score, then by catalog order", () => {
    // Two identically priced copies of the same model, scored differently.
    const older = { ...MID, modelId: "mid-old" };
    const newer = { ...MID, modelId: "mid-new" };
    const tiers = fixtureCatalog([BIG, MID]).tierOf;
    const tierOf: typeof tiers = (id, task) => tiers(id.startsWith("mid") ? "mid" : id, task);
    const scored = makeCatalog([BIG, older, newer], tierOf, "test", (id) =>
      id === "big" ? 60 : id === "mid-new" ? 58 : id === "mid-old" ? 55 : undefined,
    );
    const r = analyzeLine(fixtureLine({ quality: "good_enough" }), scored);
    expect(r.strategy.slices.at(-1)!.modelId).toBe("mid-new");
    // Equal scores: the one listed first (the catalog lists newer models first) wins.
    const level = makeCatalog([BIG, newer, older], tierOf, "test", () => 60);
    const r2 = analyzeLine(fixtureLine({ quality: "good_enough" }), level);
    expect(r2.strategy.slices.at(-1)!.modelId).toBe("mid-new");
  });
});

describe("quality tiers", () => {
  it("put every benchmark-scored model in the level its score's band says", () => {
    for (const id of TIERED_MODEL_IDS) {
      const p = getTierPlacement(id, "chat");
      if (p.intelligenceIndex === undefined) continue;
      expect(levelOf(id), id).toBe(bandForIndex(p.intelligenceIndex));
    }
  });

  it("link every placement to a benchmark page and the provider's docs, and flag unscored ones", () => {
    for (const id of TIERED_MODEL_IDS) {
      const p = getTierPlacement(id, "chat");
      // Scored models link their Artificial Analysis page; a model with no page links its docs.
      if (p.intelligenceIndex !== undefined) {
        expect(p.sourceUrl, id).toMatch(/^https:\/\/artificialanalysis\.ai\/models\//);
      }
      expect(p.docsUrl, id).toMatch(/^https:\/\//);
      expect(p.judgment, id).toBe(p.intelligenceIndex === undefined);
    }
  });
});

describe("workload schema", () => {
  it("accepts an optional easy share up to 90% and rejects more", () => {
    const base = {
      id: "l1",
      label: "Bot",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 1000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "chat",
      quality: "good_enough",
      prefixPct: 0,
      batchPct: 0,
    };
    expect(WorkloadLineSchema.safeParse(base).success).toBe(true);
    expect(WorkloadLineSchema.safeParse({ ...base, easySharePct: 90 }).success).toBe(true);
    expect(WorkloadLineSchema.safeParse({ ...base, easySharePct: 95 }).success).toBe(false);
  });

  const valid = {
    id: "a",
    label: "Support bot",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 40_000,
    avgInputTokens: 1500,
    avgOutputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    prefixPct: 50,
    batchPct: 0,
  };

  it("accepts a valid line", () => {
    expect(WorkloadLineSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects out-of-range numbers and unknown models", () => {
    for (const bad of [
      { requestsPerMonth: -5 },
      { requestsPerMonth: 1e15 },
      { avgInputTokens: 1.5 },
      { prefixPct: 120 },
      { batchPct: -1 },
      { modelId: "gpt-7-imaginary" },
      { taskType: "poetry" },
    ]) {
      expect(WorkloadLineSchema.safeParse({ ...valid, ...bad }).success, JSON.stringify(bad)).toBe(
        false,
      );
    }
  });
});
