import { DEFAULT_CATALOG } from "@/engine/catalog";
import { formatUsd } from "@/engine/money";
import type { LineResult } from "@/engine/types";
import { nameOf } from "@/lib/report-levels";

const RATING = { 1: "Frontier", 2: "Solid", 3: "Adequate", 4: "Not suitable" } as const;

/** Prices per million tokens in today's catalog. A saved report can name a model since removed. */
function listPrice(modelId: string): string | null {
  const m = DEFAULT_CATALOG.models.find((x) => x.modelId === modelId);
  const usd = (n: number) => `$${n.toFixed(2).length < String(n).length ? n : n.toFixed(2)}`;
  return m ? `${usd(m.inputPer1M)} in, ${usd(m.outputPer1M)} out per 1M tokens` : null;
}

/**
 * The engine only lists models the quality bar allows (`eligibleModels`), so "one tier lower" is
 * always lower than today's model, never below the bar. The second paragraph is `autoPickable`.
 */
export function TopModelsIntro() {
  return (
    <div className="mt-1 mb-5 flex max-w-[75ch] flex-col gap-2 text-[15px] text-muted">
      <p>
        The three cheapest models this quality bar allows. Some are rated lower than the model in
        use today, and say so. Costs are for the whole workload, with caching and batch where they
        help. None has been tested on real prompts.
      </p>
      <p>
        The cheapest one is not always in the plan. Models still in preview are listed here but
        never picked automatically. Models without a public benchmark score are only picked when the
        bar is “Cheapest that works”.
      </p>
    </div>
  );
}

/** The three cheapest models that meet each workload's quality bar, with what each one costs you. */
export function TopModels({ lines }: { lines: LineResult[] }) {
  return (
    <div className="flex flex-col gap-8">
      {lines.map((l) => (
        <div key={l.lineId}>
          <h3 className="font-medium">
            {l.label}
            <span className="font-normal text-muted">
              , on {nameOf(l.currentModelId)} today at {formatUsd(l.stages.current)} a month
            </span>
          </h3>
          {l.options.length === 0 ? (
            <p className="mt-2 text-muted">No model in our catalog meets this quality bar.</p>
          ) : (
            <ol
              aria-label={`Three cheapest models for ${l.label}`}
              className="num mt-2 text-[15px]"
            >
              {l.options.map((o) => (
                <li
                  key={o.modelId}
                  className="grid gap-x-8 gap-y-2 border-t border-line/70 py-4 md:grid-cols-[1.1fr_0.6fr_0.8fr_1.7fr]"
                >
                  <div>
                    <p className="font-medium">
                      {o.displayName}
                      {o.modelId === l.currentModelId && " (today’s model)"}
                    </p>
                    <p className="text-sm text-muted">{listPrice(o.modelId)}</p>
                  </div>
                  <p>{formatUsd(o.monthlyMicros, { cents: true })} a month</p>
                  <div>
                    <p>
                      Quality tier {o.qualityTier}, {RATING[o.qualityTier].toLowerCase()}
                    </p>
                    <p className="text-sm text-muted">
                      {o.qualityScore
                        ? `Index ${o.qualityScore.to}, today’s ${o.qualityScore.from}`
                        : "Our reading, not scored"}
                    </p>
                  </div>
                  <ul
                    aria-label="Trade-offs"
                    className="flex list-disc flex-col gap-1 pl-4 text-sm text-ink/80"
                  >
                    {o.tradeOffs.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}
