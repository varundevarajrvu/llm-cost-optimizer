import type { BrandIconName } from "@/content/brand-icons";
import { PROVIDER_NAMES } from "@/data/pricing";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { formatUsd } from "@/engine/money";
import type { LineResult, ProviderId } from "@/engine/types";
import { nameOf } from "@/lib/report-levels";
import { BrandIcon } from "../BrandIcon";
import { cx } from "../ui";

const RATING = { 1: "Frontier", 2: "Solid", 3: "Adequate", 4: "Not suitable" } as const;

/** Groq and Together AI aren't in Simple Icons, so they show an initial. */
const LOGO: Partial<Record<ProviderId, BrandIconName>> = {
  openai: "openai",
  anthropic: "anthropic",
  google: "googlegemini",
  mistral: "mistralai",
  deepseek: "deepseek",
};

function ProviderLogo({ provider }: { provider: ProviderId }) {
  const logo = LOGO[provider];
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-bg text-ink">
      {logo ? (
        <BrandIcon name={logo} />
      ) : (
        <span aria-hidden className="font-display text-lg">
          {PROVIDER_NAMES[provider][0]}
        </span>
      )}
      <span className="sr-only">{PROVIDER_NAMES[provider]}</span>
    </span>
  );
}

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
              className="num mt-3 grid gap-3 text-[15px] md:grid-cols-3"
            >
              {l.options.map((o) => (
                <li
                  key={o.modelId}
                  className="lift flex flex-col gap-3 rounded-control border border-line bg-surface p-4"
                >
                  <div className="flex items-center gap-3">
                    <ProviderLogo provider={o.provider} />
                    <p className="font-medium leading-snug">
                      {o.displayName}
                      {o.modelId === l.currentModelId && " (today’s model)"}
                    </p>
                  </div>
                  <p>
                    <span className="font-display text-2xl">
                      {formatUsd(o.monthlyMicros, { cents: true })}
                    </span>{" "}
                    <span className="text-muted">a month</span>
                  </p>
                  <p>
                    Quality tier {o.qualityTier}, {RATING[o.qualityTier].toLowerCase()}
                  </p>
                  <ul aria-label="Trade-offs" className="flex flex-wrap gap-1.5">
                    {o.tradeOffs.slice(0, 2).map((t) => (
                      <li
                        key={t}
                        className={cx(
                          "rounded-full px-2.5 py-0.5 text-sm",
                          t.startsWith("Same provider")
                            ? "bg-save-soft text-save"
                            : "bg-gold-soft text-warn",
                        )}
                      >
                        {/* Only its first few words; the full sentence is under More details. */}
                        {t.split(/:| \(| before /)[0]}
                      </li>
                    ))}
                  </ul>
                  <details className="print-open mt-auto border-t border-line pt-1 text-sm">
                    <summary className="link min-h-11 cursor-pointer py-3">
                      More details<span className="sr-only"> about {o.displayName}</span>
                    </summary>
                    <ul className="flex list-disc flex-col gap-1.5 pb-1 pl-4 text-ink/80">
                      {o.tradeOffs.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                      <li>
                        {o.qualityScore
                          ? `Benchmark index ${o.qualityScore.to}, today’s ${o.qualityScore.from}`
                          : "Our reading, not scored on the benchmark"}
                      </li>
                      {listPrice(o.modelId) && <li>{listPrice(o.modelId)}</li>}
                    </ul>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}
