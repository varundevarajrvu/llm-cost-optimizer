import { analyzeLine } from "./analyze";
import { type Catalog, DEFAULT_CATALOG, findModel } from "./catalog";
import {
  billedOutputTokens,
  cacheHitRate,
  keepStrategy,
  prefixTokens,
  priceSetFor,
  strategyCostMicros,
} from "./cost";
import type { LineResult, Strategy, WorkloadLine, WorkloadResult } from "./types";

/**
 * The step-by-step maths behind a result, for the "watch it come down" walkthrough. Every
 * money figure here is one the engine already produced (LineResult.stages and lever deltas);
 * this module only adds the inputs that went into them, so the walkthrough can't disagree
 * with the rest of the report. Pure, like the rest of src/engine.
 */

/** One "requests × per-request price" product, exactly as sliceCostMicros computes it at list price. */
export interface CostTerm {
  modelName: string;
  requests: number;
  inputTokens: number;
  inputPer1M: number;
  /** Output tokens before the reasoning multiplier. */
  outputTokens: number;
  outputPer1M: number;
  /** Set when the target reasons by default and we bill extra hidden output tokens. */
  reasoningMultiplier?: number;
  /** The prompt is over the model's long-context threshold, so the higher rates apply. */
  longContext: boolean;
  /** Fractional µ$ per request: input × price + output × price. */
  perRequestMicros: number;
  /** requests × perRequestMicros, rounded to whole µ$ (the engine rounds each slice once). */
  totalMicros: number;
}

/** A model's cost: list-price terms, minus whatever caching the provider applies on its own. */
export interface ModelCost {
  terms: CostTerm[];
  listMicros: number;
  /** Automatic caching already in the price (OpenAI, Gemini, DeepSeek…). 0 when none. */
  autoCachingMicros: number;
  totalMicros: number;
}

export interface CachingMath {
  modelName: string;
  prefixTokens: number;
  inputTokens: number;
  /** Whole percent of prefix reads served from cache. */
  hitPct: number;
  inputPer1M: number;
  readPer1M: number;
  writePer1M: number;
}

export interface BatchMath {
  modelName: string;
  batchPct: number;
  requests: number;
  discountPct: number;
  offPeak: boolean;
}

export type WalkRow =
  | { kind: "today"; lineId: string; label: string; cost: ModelCost }
  | {
      kind: "model";
      lineId: string;
      label: string;
      strategy: Strategy["kind"];
      cost: ModelCost;
      savingMicros: number;
      note: string;
      /** The model change is "needs testing" (new provider, routing or no benchmark score). */
      needsTesting: boolean;
    }
  | {
      kind: "caching";
      lineId: string;
      label: string;
      math: CachingMath;
      savingMicros: number;
      note: string;
    }
  | {
      kind: "batch";
      lineId: string;
      label: string;
      math: BatchMath;
      savingMicros: number;
      note: string;
    }
  | { kind: "skipped"; lineId: string; label: string; note: string };

export type WalkStepKey = "today" | "model" | "caching" | "batch";

export interface WalkStep {
  key: WalkStepKey;
  /** Monthly cost after this step, summed over lines. */
  afterMicros: number;
  /** Drop from the previous step; 0 for "today". */
  savingMicros: number;
  rows: WalkRow[];
}

export interface Walkthrough {
  steps: WalkStep[];
  currentMicros: number;
  optimisedMicros: number;
}

/** Prices at list with no caching at all: the exact formula sliceCostMicros uses with noCaching. */
function listTerms(catalog: Catalog, line: WorkloadLine, strategy: Strategy): CostTerm[] {
  return strategy.slices.map((slice) => {
    const model = findModel(catalog, slice.modelId);
    const p = priceSetFor(model, line.avgInputTokens);
    const isCurrent = slice.modelId === line.modelId;
    const out = billedOutputTokens(model, line, isCurrent);
    const requests = line.requestsPerMonth * slice.share;
    const perRequestMicros = line.avgInputTokens * p.inputPer1M + out * p.outputPer1M;
    return {
      modelName: model.displayName,
      requests,
      inputTokens: line.avgInputTokens,
      inputPer1M: p.inputPer1M,
      outputTokens: line.avgOutputTokens,
      outputPer1M: p.outputPer1M,
      reasoningMultiplier: out !== line.avgOutputTokens ? out / line.avgOutputTokens : undefined,
      longContext: p !== model,
      perRequestMicros,
      totalMicros: requests > 0 ? Math.round(requests * perRequestMicros) : 0,
    };
  });
}

function modelCost(
  catalog: Catalog,
  line: WorkloadLine,
  strategy: Strategy,
  totalMicros: number,
): ModelCost {
  const terms = listTerms(catalog, line, strategy);
  const listMicros = strategyCostMicros(catalog, line, strategy, {
    optInCaching: false,
    batch: false,
    noCaching: true,
  });
  return { terms, listMicros, autoCachingMicros: listMicros - totalMicros, totalMicros };
}

function primaryModelId(strategy: Strategy): string {
  return [...strategy.slices].sort((a, b) => b.share - a.share)[0].modelId;
}

function lineRows(catalog: Catalog, line: WorkloadLine, r: LineResult) {
  const lever = (key: "switch" | "route" | "caching" | "batch") =>
    r.levers.find((l) => l.key === key)!;
  const base = { lineId: r.lineId, label: r.label };

  const today: WalkRow = {
    kind: "today",
    ...base,
    cost: modelCost(catalog, line, keepStrategy(line), r.stages.current),
  };

  const modelSaving = r.stages.current - r.stages.afterModel;
  const modelLever = r.strategy.kind === "route" ? lever("route") : lever("switch");
  const model: WalkRow =
    r.strategy.kind === "keep" || modelSaving <= 0
      ? { kind: "skipped", ...base, note: lever("switch").note }
      : {
          kind: "model",
          ...base,
          strategy: r.strategy.kind,
          cost: modelCost(catalog, line, r.strategy, r.stages.afterModel),
          savingMicros: modelSaving,
          note: modelLever.note,
          needsTesting: r.recommendation === "needsTesting",
        };

  const primary = findModel(catalog, primaryModelId(r.strategy));
  const p = priceSetFor(primary, line.avgInputTokens);
  const cachingSaving = r.stages.afterModel - r.stages.afterCaching;
  const primaryRequests =
    line.requestsPerMonth *
    r.strategy.slices.reduce((s, x) => (x.modelId === primary.modelId ? s + x.share : s), 0);
  const caching: WalkRow =
    cachingSaving > 0
      ? {
          kind: "caching",
          ...base,
          savingMicros: cachingSaving,
          note: lever("caching").note,
          math: {
            modelName: primary.displayName,
            prefixTokens: prefixTokens(line),
            inputTokens: line.avgInputTokens,
            hitPct: Math.round(cacheHitRate(primary, primaryRequests, line.cacheHitPct) * 100),
            inputPer1M: p.inputPer1M,
            readPer1M: p.cacheReadPer1M ?? p.inputPer1M,
            writePer1M: p.cacheWritePer1M ?? p.inputPer1M,
          },
        }
      : { kind: "skipped", ...base, note: lever("caching").note };

  const batchSaving = r.stages.afterCaching - r.stages.afterBatch;
  const offPeak = primary.batchDiscount === undefined && primary.offPeakDiscount !== undefined;
  const batch: WalkRow =
    batchSaving > 0
      ? {
          kind: "batch",
          ...base,
          savingMicros: batchSaving,
          note: lever("batch").note,
          math: {
            modelName: primary.displayName,
            batchPct: line.batchPct,
            requests: Math.round((line.requestsPerMonth * line.batchPct) / 100),
            discountPct: Math.round((primary.batchDiscount ?? primary.offPeakDiscount ?? 0) * 100),
            offPeak,
          },
        }
      : { kind: "skipped", ...base, note: lever("batch").note };

  return { today, model, caching, batch };
}

/**
 * Explain a result step by step, or null when the inputs don't reproduce it exactly (a shared
 * report calculated with older prices, or inputs that don't match). Showing maths that doesn't
 * add up to the numbers above it would be worse than showing none.
 */
export function explainWorkload(
  lines: WorkloadLine[],
  result: WorkloadResult,
  catalog: Catalog = DEFAULT_CATALOG,
): Walkthrough | null {
  if (result.pricingVersion !== catalog.pricingVersion) return null;
  if (lines.length !== result.lines.length || lines.length === 0) return null;

  const perLine: { r: LineResult; rows: ReturnType<typeof lineRows> }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const r = result.lines[i];
    if (line.id !== r.lineId) return null;
    const fresh = analyzeLine(line, catalog).stages;
    const s = r.stages;
    if (
      fresh.current !== s.current ||
      fresh.afterModel !== s.afterModel ||
      fresh.afterCaching !== s.afterCaching ||
      fresh.afterBatch !== s.afterBatch
    ) {
      return null;
    }
    perLine.push({ r, rows: lineRows(catalog, line, r) });
  }

  const sum = (pick: (r: LineResult) => number) => perLine.reduce((t, x) => t + pick(x.r), 0);
  const current = sum((r) => r.stages.current);
  const afterModel = sum((r) => r.stages.afterModel);
  const afterCaching = sum((r) => r.stages.afterCaching);
  const afterBatch = sum((r) => r.stages.afterBatch);

  return {
    currentMicros: current,
    optimisedMicros: afterBatch,
    steps: [
      {
        key: "today",
        afterMicros: current,
        savingMicros: 0,
        rows: perLine.map((x) => x.rows.today),
      },
      {
        key: "model",
        afterMicros: afterModel,
        savingMicros: current - afterModel,
        rows: perLine.map((x) => x.rows.model),
      },
      {
        key: "caching",
        afterMicros: afterCaching,
        savingMicros: afterModel - afterCaching,
        rows: perLine.map((x) => x.rows.caching),
      },
      {
        key: "batch",
        afterMicros: afterBatch,
        savingMicros: afterCaching - afterBatch,
        rows: perLine.map((x) => x.rows.batch),
      },
    ],
  };
}
