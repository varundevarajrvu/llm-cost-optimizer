import {
  COMMITTED_DISCOUNT,
  HIGH_SAVINGS_USD,
  HONEST_THRESHOLD_USD,
  MAX_INDEX_DROP,
  MIN_MODEL_CHANGE_SAVING,
  REALTIME_TASKS,
  routingShare,
  TOP_OPTIONS,
} from "@/data/assumptions";
import { type Catalog, DEFAULT_CATALOG, findModel } from "./catalog";
import {
  cacheEligibility,
  currentCostMicros,
  keepStrategy,
  prefixTokens,
  priceSetFor,
  strategyCostMicros,
} from "./cost";
import { formatUsd, usdToMicros } from "./money";
import {
  autoPickable,
  bestRoute,
  chooseStrategy,
  MAX_TIER,
  rankOptions,
  type PricedStrategy,
} from "./recommend";
import { lineBuckets, recommendationBucket } from "./buckets";
import type {
  LeverKey,
  LeverOutcome,
  LineResult,
  ModelOption,
  ModelPricing,
  TaskType,
  WorkloadLine,
  WorkloadResult,
} from "./types";

const TASK_LABEL: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG Q&A",
  agentic_multistep: "Agentic work",
};

const pctText = (share: number) => `${Math.round(share * 100)}%`;
const countText = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n));

/**
 * Lever order (and why):
 *   1. model strategy (switch / route / keep) — it sets the base price everything else scales
 *   2. prompt caching — priced on the chosen model(s), only on the repeated prefix
 *   3. batch — on the deferrable share of the already-cached cost
 *   4. Meterline committed capacity — 20% off what's left, reported separately
 * Each lever's saving is the drop from the previous stage, so the levers add up exactly to
 * current − optimised and nothing is counted twice.
 */
export function analyzeLine(line: WorkloadLine, catalog: Catalog = DEFAULT_CATALOG): LineResult {
  const current = currentCostMicros(catalog, line);
  const list = strategyCostMicros(catalog, line, keepStrategy(line), {
    optInCaching: false,
    batch: false,
    noCaching: true,
  });
  const chosen = chooseStrategy(catalog, line);
  const { strategy } = chosen;

  const afterModel = chosen.modelOnlyMicros;
  const afterCaching = strategyCostMicros(catalog, line, strategy, {
    optInCaching: chosen.optInCaching,
    batch: false,
  });
  const afterBatch = chosen.bestMicros;

  const levers: LeverOutcome[] = [
    modelLever("switch", line, chosen, current - afterModel, catalog),
    modelLever("route", line, chosen, current - afterModel, catalog),
    cachingLever(line, chosen, afterModel - afterCaching, catalog),
    batchLever(line, chosen, afterCaching - afterBatch, catalog),
  ];

  const options = rankOptions(catalog, line)
    .slice(0, TOP_OPTIONS)
    .map((o) => toOption(o, line, current, catalog));

  return {
    lineId: line.id,
    label: line.label,
    taskType: line.taskType,
    currentModelId: line.modelId,
    strategy,
    stages: { list, current, afterModel, afterCaching, afterBatch },
    levers,
    committedSavingsMicros: Math.round(afterBatch * COMMITTED_DISCOUNT),
    options,
    buckets: lineBuckets(catalog, line, chosen, current),
    recommendation: recommendationBucket(catalog, line, chosen),
    reason: reasonFor(line, chosen, current, catalog),
    warnings: warningsFor(line, chosen, catalog),
  };
}

export function analyzeWorkload(
  lines: WorkloadLine[],
  catalog: Catalog = DEFAULT_CATALOG,
): WorkloadResult {
  const results = lines.map((l) => analyzeLine(l, catalog));
  const byLever: Record<LeverKey, number> = { switch: 0, route: 0, caching: 0, batch: 0 };
  let currentMicros = 0;
  let optimisedMicros = 0;
  let committedSavingsMicros = 0;

  for (const r of results) {
    currentMicros += r.stages.current;
    optimisedMicros += r.stages.afterBatch;
    committedSavingsMicros += r.committedSavingsMicros;
    for (const lever of r.levers) byLever[lever.key] += lever.savingsMicros;
  }

  const monthlySavingsMicros = currentMicros - optimisedMicros;

  // Bucket totals: each line counts at its own option, or at the next safer one if it has none.
  const bucketTotal = (pick: (r: LineResult) => { monthlyMicros: number } | null) => {
    let monthly = 0;
    let lines = 0;
    for (const r of results) {
      const own = pick(r);
      if (own) lines += 1;
      monthly += (own ?? r.buckets.lowRisk ?? r.buckets.safe).monthlyMicros;
    }
    return { monthlyMicros: monthly, savingsMicros: currentMicros - monthly, lines };
  };
  const buckets = {
    safe: bucketTotal((r) => r.buckets.safe),
    lowRisk: bucketTotal((r) => r.buckets.lowRisk),
    needsTesting: bucketTotal((r) => r.buckets.needsTesting),
  };
  return {
    pricingVersion: catalog.pricingVersion,
    lines: results,
    totals: {
      currentMicros,
      optimisedMicros,
      monthlySavingsMicros,
      annualSavingsMicros: monthlySavingsMicros * 12,
      committedSavingsMicros,
      withMeterlineMicros: optimisedMicros - committedSavingsMicros,
      byLever,
      buckets,
    },
    alreadyEfficient: monthlySavingsMicros < usdToMicros(HONEST_THRESHOLD_USD),
    highSavings: monthlySavingsMicros > usdToMicros(HIGH_SAVINGS_USD),
  };
}

// ── Levers ──────────────────────────────────────────────────────────────────────────────────

function modelLever(
  key: "switch" | "route",
  line: WorkloadLine,
  chosen: PricedStrategy,
  delta: number,
  catalog: Catalog,
): LeverOutcome {
  if (chosen.strategy.kind === key) {
    const target = findModel(catalog, chosen.strategy.slices.at(-1)!.modelId);
    const note =
      key === "switch"
        ? `Move this line to ${target.displayName}.`
        : `Send ${line.easySharePct === undefined ? "an estimated " : ""}${pctText(routingShare(line))} of easy requests to ${target.displayName}.`;
    return { key, status: "applied", savingsMicros: delta, note };
  }
  if (key === "route" && line.quality === "must_stay_frontier") {
    return {
      key,
      status: "not_chosen",
      savingsMicros: 0,
      note: "Off: you asked for top models only on every request.",
    };
  }
  return {
    key,
    status: "not_chosen",
    savingsMicros: 0,
    note:
      chosen.strategy.kind === "keep"
        ? "Keep the current model: nothing we’d pick for your quality bar is at least 5% cheaper."
        : chosen.strategy.kind === "switch"
          ? "Not used: moving the whole line saves more than splitting traffic."
          : "Not used: routing the easy share saves more than a full switch.",
  };
}

/** Main model of the chosen strategy: the one carrying the most traffic. */
function primaryModel(chosen: PricedStrategy, catalog: Catalog): ModelPricing {
  const main = [...chosen.strategy.slices].sort((a, b) => b.share - a.share)[0];
  return findModel(catalog, main.modelId);
}

function cachingLever(
  line: WorkloadLine,
  chosen: PricedStrategy,
  delta: number,
  catalog: Catalog,
): LeverOutcome {
  const model = primaryModel(chosen, catalog);
  const prefix = prefixTokens(line);
  if (delta > 0) {
    return {
      key: "caching",
      status: "applied",
      savingsMicros: delta,
      note: `Cache the ${countText(prefix)}-token repeated prefix on ${model.displayName}.`,
    };
  }
  const eligibility = cacheEligibility(model, prefix);
  const base = { key: "caching" as const, savingsMicros: 0 };
  switch (eligibility) {
    case "not_available":
      return {
        ...base,
        status: "not_available",
        note: `${model.displayName} has no prompt caching.`,
      };
    case "no_prefix":
      return { ...base, status: "no_prefix", note: "No repeated prefix to cache." };
    case "below_min_cache":
      return {
        ...base,
        status: "below_min_cache",
        note: `Prefix of ${countText(prefix)} tokens is under ${model.displayName}'s ${countText(model.minCacheTokens!)}-token minimum.`,
      };
    case "ok":
      return model.caching === "automatic"
        ? {
            ...base,
            status: "already_included",
            note: `${model.displayName} caches repeated prefixes automatically; that’s already in the cost.`,
          }
        : {
            ...base,
            status: "not_worth_it",
            note: "Too few requests per cache lifetime: cache writes would cost more than reads save.",
          };
  }
}

function batchLever(
  line: WorkloadLine,
  chosen: PricedStrategy,
  delta: number,
  catalog: Catalog,
): LeverOutcome {
  const model = primaryModel(chosen, catalog);
  const base = { key: "batch" as const, savingsMicros: 0 };
  if (delta > 0) {
    const offPeak = model.batchDiscount === undefined && model.offPeakDiscount !== undefined;
    return {
      key: "batch",
      status: "applied",
      savingsMicros: delta,
      note: offPeak
        ? `Run the ${line.batchPct}% of requests that can wait in ${model.displayName}'s off-peak hours (${Math.round(model.offPeakDiscount! * 100)}% off; peak is 01:00–04:00 and 06:00–10:00 UTC on weekdays).`
        : `Run the ${line.batchPct}% of requests that can wait through ${model.displayName}'s batch API.`,
    };
  }
  if (line.batchPct === 0) {
    return { ...base, status: "no_batchable_share", note: "No requests marked as able to wait." };
  }
  if (model.batchDiscount === undefined && model.offPeakDiscount === undefined) {
    return {
      ...base,
      status: "not_available",
      note: `${model.displayName} has no discounted batch API.`,
    };
  }
  return {
    ...base,
    status: "not_worth_it",
    note: "Batch pricing doesn’t stack with caching here, and caching is already cheaper.",
  };
}

// ── Text ────────────────────────────────────────────────────────────────────────────────────

function percentLess(from: number, to: number): number {
  return from > 0 ? Math.round(((from - to) / from) * 100) : 0;
}

function reasonFor(
  line: WorkloadLine,
  chosen: PricedStrategy,
  current: number,
  catalog: Catalog,
): string {
  const task = TASK_LABEL[line.taskType];
  const cur = findModel(catalog, line.modelId);
  const curTier = catalog.tierOf(cur.modelId, line.taskType);
  const less = percentLess(current, chosen.bestMicros);

  if (chosen.strategy.kind === "switch") {
    const target = findModel(catalog, chosen.strategy.slices[0].modelId);
    const tier = catalog.tierOf(target.modelId, line.taskType);
    const volume = `${task} at ${countText(line.requestsPerMonth)} requests/month`;
    if (tier < curTier) {
      return `${volume}: ${target.displayName} is rated a higher tier (${tier} vs ${curTier}) for ${task.toLowerCase()} and still costs ${less}% less with these settings.`;
    }
    const tierText =
      tier === curTier
        ? `is rated the same tier (${tier}) for ${task.toLowerCase()}`
        : `is rated tier ${tier} for ${task.toLowerCase()} (yours: tier ${curTier}), which meets your bar`;
    return `${volume} doesn’t need ${cur.displayName}: ${target.displayName} ${tierText} and costs ${less}% less with these settings.`;
  }
  if (chosen.strategy.kind === "route") {
    const target = findModel(catalog, chosen.strategy.slices[1].modelId);
    const share = `${line.easySharePct === undefined ? "an estimated " : "your "}${pctText(chosen.strategy.slices[1].share)}`;
    return `Keep ${cur.displayName} for hard requests and route ${share} of easy ${task.toLowerCase()} requests to ${target.displayName}; no full switch we’d pick costs less.`;
  }
  // Keeping the current model: only call it the cheapest when nothing cheaper exists.
  const cheaper = cheaperThanKeep(catalog, line, chosen);
  if (cheaper) {
    const target = findModel(catalog, cheaper.strategy.slices.at(-1)!.modelId);
    const name = target.displayName;
    const where = cheaper.strategy.kind === "route" ? `routing easy requests to ${name}` : name;
    const price = `${formatUsd(cheaper.bestMicros, { cents: true })}/mo`;
    const calls = less > 0 ? " The savings come from how you call it." : "";
    if (target.status === "preview") {
      return `${name} would cost less (${price}) but is still in preview, so we don’t pick it for you; it’s listed under the options.${calls}`;
    }
    const model = findModel(catalog, target.modelId);
    if (!autoPickable(catalog, model, line)) {
      return `${where} would cost less (${price}), but ${name} has no benchmark score to check against your quality bar, so we don’t pick it for you.${calls}`;
    }
    if (chosen.bestMicros - cheaper.bestMicros < chosen.bestMicros * MIN_MODEL_CHANGE_SAVING) {
      return `Within 5% of the cheapest option (${price} on ${where}), so not worth a switch.${calls}`;
    }
    return `${where} would come to ${price}, but only with caching or batch, which work on ${cur.displayName} too; on price alone it costs more.${calls}`;
  }
  if (less > 0) {
    return `${cur.displayName} is already the cheapest model that meets your bar for ${task.toLowerCase()}; the savings come from how you call it.`;
  }
  return `${cur.displayName} is already the cheapest way to run this line at your quality bar.`;
}

/** When the line keeps its model: the cheapest switch or route that would cost less, if any. */
function cheaperThanKeep(
  catalog: Catalog,
  line: WorkloadLine,
  keep: PricedStrategy,
): PricedStrategy | undefined {
  const others = rankOptions(catalog, line).filter(
    (o) => o.strategy.slices[0].modelId !== line.modelId,
  );
  const route = bestRoute(catalog, line);
  if (route) others.push(route);
  return others
    .filter((o) => o.bestMicros < keep.bestMicros)
    .sort((a, b) => a.bestMicros - b.bestMicros)[0];
}

const ctxText = (n: number) =>
  n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}k`;

function toOption(
  o: PricedStrategy,
  line: WorkloadLine,
  current: number,
  catalog: Catalog,
): ModelOption {
  const model = findModel(catalog, o.strategy.slices[0].modelId);
  const cur = findModel(catalog, line.modelId);
  const tier = catalog.tierOf(model.modelId, line.taskType);
  const curTier = catalog.tierOf(cur.modelId, line.taskType);
  const task = TASK_LABEL[line.taskType].toLowerCase();
  const tradeOffs: string[] = [];
  if (tier > curTier) {
    tradeOffs.push(
      `Rated ${tier - curTier === 1 ? "one tier" : `${tier - curTier} tiers`} lower for ${task}: test it on your hardest prompts`,
    );
  }
  if (model.provider !== cur.provider) {
    tradeOffs.push("New provider: new SDK and keys, and token counts can differ 10–30%");
    tradeOffs.push("Check where it processes your data before sending customer content");
  }
  // 1,000,000 against 1,048,576 is rounding between providers, not something you give up.
  if (model.contextWindow < cur.contextWindow * 0.9) {
    tradeOffs.push(
      `Smaller context window (${ctxText(model.contextWindow)} vs ${ctxText(cur.contextWindow)})`,
    );
  }
  if (model.thinkingByDefault) {
    tradeOffs.push("Reasons by default: slower replies, and we assume 1.5x output tokens");
  }
  if (line.prefixPct > 0 && model.caching === "opt_in") {
    tradeOffs.push("Caching needs code changes (cache breakpoints or a cache key)");
  }
  if (line.prefixPct > 0 && model.caching === "none") tradeOffs.push("No prompt caching");
  if (line.batchPct > 0 && model.batchDiscount === undefined) tradeOffs.push("No batch discount");
  const from = catalog.indexOf(cur.modelId);
  const to = catalog.indexOf(model.modelId);
  const scored = from !== undefined && to !== undefined;
  if (scored && from - to > MAX_INDEX_DROP) {
    tradeOffs.push(`Scores ${from - to} points lower on the benchmark: test before switching`);
  }
  if (tradeOffs.length === 0) tradeOffs.push("Same provider and features: the easiest switch");
  if (model.status === "preview")
    tradeOffs.unshift("Preview release: may change before it's final");
  return {
    modelId: model.modelId,
    displayName: model.displayName,
    provider: model.provider,
    qualityTier: tier,
    qualityScore: scored ? { from, to } : undefined,
    judgment: !scored,
    preview: model.status === "preview",
    monthlyMicros: o.bestMicros,
    savingPct: percentLess(current, o.bestMicros),
    tradeOffs,
  };
}

function warningsFor(line: WorkloadLine, chosen: PricedStrategy, catalog: Catalog): string[] {
  const warnings: string[] = [];
  const cur = findModel(catalog, line.modelId);
  if (REALTIME_TASKS.includes(line.taskType) && line.batchPct > 0) {
    warnings.push(
      `Batch results can take up to 24 hours, which rarely suits ${TASK_LABEL[line.taskType].toLowerCase()}. We counted ${line.batchPct}% as batchable because you said it can wait.`,
    );
  }
  if (cur.contextWindow < line.avgInputTokens + line.avgOutputTokens) {
    warnings.push(
      `${cur.displayName}'s ${countText(cur.contextWindow)}-token context window is smaller than your average request; check your token numbers.`,
    );
  }
  for (const slice of chosen.strategy.slices) {
    const m = findModel(catalog, slice.modelId);
    if (priceSetFor(m, line.avgInputTokens) !== m) {
      warnings.push(
        `Requests over ${countText(m.longContext!.aboveInputTokens)} input tokens pay ${m.displayName}'s long-context price; we’ve used it.`,
      );
    }
  }
  if (catalog.tierOf(line.modelId, line.taskType) > MAX_TIER[line.quality]) {
    warnings.push(
      `Your current model is rated below your stated quality bar for this task, so switching may raise quality as well as cut cost.`,
    );
  }
  return warnings;
}
