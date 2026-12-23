import { MIN_MODEL_CHANGE_SAVING } from "@/data/assumptions";
import { type Catalog, findModel } from "./catalog";
import { keepStrategy, strategyCostMicros } from "./cost";
import { eligibleModels, MAX_TIER, type PricedStrategy, priceStrategy } from "./recommend";
import type { Bucket, BucketKey, LineBuckets, WorkloadLine } from "./types";

/**
 * Three answers per line, from no risk to most risk, so the zero-risk saving is never hidden
 * behind a model switch:
 *   safe          same model; opt-in caching and batch where they help
 *   lowRisk       a cheaper, benchmark-scored model from the same provider that passes the
 *                 quality rules
 *   needsTesting  the best option overall when it means a new provider, routing, or a model
 *                 with no benchmark score
 * Each bucket is costed on its own model with its own caching and batch, and attributed in the
 * engine's lever order (model, caching, batch), so its levers add up to its saving exactly.
 */

/** Cost a strategy stage by stage, so the bucket's saving splits exactly into its levers. */
function toBucket(
  key: BucketKey,
  catalog: Catalog,
  line: WorkloadLine,
  priced: PricedStrategy,
  current: number,
): Bucket {
  const afterModel = priced.modelOnlyMicros;
  const afterCaching = strategyCostMicros(catalog, line, priced.strategy, {
    optInCaching: priced.optInCaching,
    batch: false,
  });
  const afterBatch = priced.bestMicros;
  return {
    key,
    strategy: priced.strategy,
    monthlyMicros: afterBatch,
    savingsMicros: current - afterBatch,
    byLever: {
      model: current - afterModel,
      caching: afterModel - afterCaching,
      batch: afterCaching - afterBatch,
    },
  };
}

/** Worth switching only if it beats the safer answer by the usual minimum. */
const worthIt = (option: number, safer: number) =>
  safer - option >= safer * MIN_MODEL_CHANGE_SAVING;

export function lineBuckets(
  catalog: Catalog,
  line: WorkloadLine,
  chosen: PricedStrategy,
  current: number,
): LineBuckets {
  const safe = toBucket(
    "safe",
    catalog,
    line,
    priceStrategy(catalog, line, keepStrategy(line)),
    current,
  );
  const cur = findModel(catalog, line.modelId);

  // Same provider, passes the tier and score rules, not a preview, cheaper on its own, and
  // benchmark-scored: a model with no score is a judgment call, so it's always "needs testing".
  const sameProvider = eligibleModels(catalog, line, MAX_TIER[line.quality])
    .filter(
      (m) =>
        m.provider === cur.provider &&
        m.status !== "preview" &&
        catalog.indexOf(m.modelId) !== undefined,
    )
    .map((m) =>
      priceStrategy(catalog, line, { kind: "switch", slices: [{ modelId: m.modelId, share: 1 }] }),
    )
    .filter((p) => p.modelOnlyMicros <= current)
    .sort((a, b) => a.bestMicros - b.bestMicros)[0];
  const lowRisk =
    sameProvider && worthIt(sameProvider.bestMicros, safe.monthlyMicros)
      ? toBucket("lowRisk", catalog, line, sameProvider, current)
      : null;

  // Today's recommendation, when it's a step beyond the low-risk answer.
  const chosenModel = findModel(catalog, chosen.strategy.slices.at(-1)!.modelId);
  const riskier =
    chosen.strategy.kind === "route" ||
    (chosen.strategy.kind === "switch" &&
      (chosenModel.provider !== cur.provider ||
        catalog.indexOf(chosenModel.modelId) === undefined));
  const needsTesting = riskier ? toBucket("needsTesting", catalog, line, chosen, current) : null;

  return { safe, lowRisk, needsTesting };
}

/** Which bucket the line's own recommendation falls in. */
export function recommendationBucket(
  catalog: Catalog,
  line: WorkloadLine,
  chosen: PricedStrategy,
): BucketKey {
  if (chosen.strategy.kind === "keep") return "safe";
  if (chosen.strategy.kind === "route") return "needsTesting";
  const target = findModel(catalog, chosen.strategy.slices[0].modelId);
  const sameProvider = target.provider === findModel(catalog, line.modelId).provider;
  // No benchmark score means the quality call is ours, not measured: always "needs testing".
  return sameProvider && catalog.indexOf(target.modelId) !== undefined ? "lowRisk" : "needsTesting";
}
