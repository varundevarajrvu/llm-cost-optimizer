import type { Metadata } from "next";
import Link from "next/link";
import { MODELS, PRICING_VERSION, PROVIDER_NAMES } from "@/data/pricing";
import { PRICE_CHANGES } from "@/data/price-changes";
import { BENCHMARK_CHECKED, getTierPlacement } from "@/data/tiers";
import { PROVIDERS, TASK_TYPES } from "@/engine/types";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Sections";
import { formatDate, formatPrice } from "@/lib/format";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Sources: every price and rating · ${BRAND.name}`,
  description:
    "Every LLM price and quality rating the calculator uses, with the provider page it came from and the date it was checked.",
  alternates: { canonical: "/sources" },
};

const usd = (n?: number) => (n === undefined ? "–" : formatPrice(n));
const ctx = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : `${Math.round(n / 1000)}k`);

const TASK_SHORT: Record<string, string> = {
  chat: "Chat",
  classification_extraction: "Classify",
  summarisation: "Summarise",
  code_generation: "Code",
  rag_qa: "RAG",
  agentic_multistep: "Agentic",
};

export default function SourcesPage() {
  return (
    <>
      <Header />
      <main className="page section">
        <h1 className="font-serif text-[64px] leading-none text-ink">Sources</h1>
        <p className="mt-4 max-w-[65ch] text-lg text-ink/80">
          Every number the calculator uses that isn’t yours. Prices are USD per 1M tokens, standard
          tier, copied from each provider’s own page on the date shown (
          {formatDate(PRICING_VERSION)}). Saved reports keep the prices they were calculated with.
        </p>

        <section aria-labelledby="prices" className="mt-12">
          <h2 id="prices" className="font-serif text-[40px] text-ink">
            Prices
          </h2>
          {PROVIDERS.map((p) => (
            <div key={p} className="mt-8 overflow-x-auto">
              <table className="num w-full min-w-[760px] text-sm">
                <caption className="mb-2 text-left text-base font-semibold text-ink">
                  {PROVIDER_NAMES[p]}
                </caption>
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th scope="col" className="py-2 font-medium">
                      Model
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Input
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Output
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Cache read / write
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Batch
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Context
                    </th>
                    <th scope="col" className="py-2 pl-4 font-medium">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {MODELS.filter((m) => m.provider === p).map((m) => (
                    <tr key={m.modelId} className="border-b border-line/70 align-top">
                      <th scope="row" className="py-2 pr-2 text-left font-sans font-medium">
                        {m.displayName}
                        {m.status !== "current" && (
                          <span className="ml-1 rounded-full border border-line px-1.5 text-xs font-normal text-muted">
                            {m.status === "preview" ? "preview" : "legacy"}
                          </span>
                        )}
                        <span className="block text-xs font-normal text-muted/80">{m.modelId}</span>
                      </th>
                      <td className="py-2 text-right">
                        {usd(m.inputPer1M)}
                        {m.longContext && (
                          <span className="block text-xs text-muted">
                            {usd(m.longContext.inputPer1M)} over{" "}
                            {ctx(m.longContext.aboveInputTokens)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right">
                        {usd(m.outputPer1M)}
                        {m.longContext && (
                          <span className="block text-xs text-muted">
                            {usd(m.longContext.outputPer1M)} over{" "}
                            {ctx(m.longContext.aboveInputTokens)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right">
                        {m.caching === "none"
                          ? "none"
                          : `${usd(m.cacheReadPer1M)} / ${usd(m.cacheWritePer1M ?? m.inputPer1M)}`}
                      </td>
                      <td className="py-2 text-right">
                        {m.batchDiscount !== undefined
                          ? `−${m.batchDiscount * 100}%`
                          : m.offPeakDiscount !== undefined
                            ? `−${m.offPeakDiscount * 100}% off-peak`
                            : "none"}
                      </td>
                      <td className="py-2 text-right">{ctx(m.contextWindow)}</td>
                      <td className="py-2 pl-4 font-sans text-xs">
                        <a
                          href={m.sourceUrl}
                          className="text-accent underline"
                          rel="noopener noreferrer"
                        >
                          Pricing page
                        </a>
                        {m.cacheSourceUrl && m.cacheSourceUrl !== m.sourceUrl && (
                          <>
                            {" · "}
                            <a
                              href={m.cacheSourceUrl}
                              className="text-accent underline"
                              rel="noopener noreferrer"
                            >
                              caching
                            </a>
                          </>
                        )}
                        <span className="block text-muted">checked {formatDate(m.checkedAt)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>

        <section aria-labelledby="changes-heading" id="changes" className="mt-16 scroll-mt-8">
          <h2 id="changes-heading" className="font-serif text-[40px] text-ink">
            Price changes
          </h2>
          <p className="mt-3 max-w-[65ch] text-muted">
            Every change to the catalog, newest first, with the page it came from. A build fails if
            any price above was last checked more than 30 days ago.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">Price changes, newest first</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="py-2 font-medium">
                    Date
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Model
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Change
                  </th>
                  <th scope="col" className="py-2 pl-4 font-medium">
                    Source
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...PRICE_CHANGES]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((c) => (
                    <tr
                      key={`${c.date}-${c.modelId}-${c.field}`}
                      className="border-b border-line/70 align-top"
                    >
                      <td className="num py-2 pr-3 whitespace-nowrap">{formatDate(c.date)}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{c.modelId}</td>
                      <td className="py-2">
                        <span className="font-medium text-ink">{c.field}</span>: {c.from} → {c.to}
                      </td>
                      <td className="py-2 pl-4 text-xs">
                        <a
                          href={c.sourceUrl}
                          className="text-accent underline"
                          rel="noopener noreferrer"
                        >
                          Source
                        </a>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="tiers-heading" id="tiers" className="mt-16 scroll-mt-8">
          <h2 id="tiers-heading" className="font-serif text-[40px] text-ink">
            Quality ratings
          </h2>
          <p className="mt-3 max-w-[65ch] text-muted">
            Rated per task: 1 = frontier, 2 = solid, 3 = adequate, 4 = not suitable. &ldquo;Top
            models only&rdquo; accepts tier 1 (and a score of 55+), &ldquo;good enough&rdquo; tier
            1–2, &ldquo;cheapest that works&rdquo; tier 1–3. A model’s overall level comes from its{" "}
            <strong className="text-ink">Artificial Analysis Intelligence Index</strong> (checked{" "}
            {formatDate(BENCHMARK_CHECKED)}): 55+ frontier, 45–54 mid, 35–44 strong value, under 35
            small. How a level splits across tasks is our stated rule, and models with no current
            score are marked as judgment calls, only picked for you under &ldquo;cheapest that
            works&rdquo;. Treat a switch as a shortlist to test on your own prompts.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="num w-full min-w-[820px] text-sm">
              <caption className="sr-only">Quality tier per model and task type</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="py-2 font-medium">
                    Model
                  </th>
                  {TASK_TYPES.map((t) => (
                    <th key={t} scope="col" className="py-2 text-center font-medium">
                      {TASK_SHORT[t]}
                    </th>
                  ))}
                  <th scope="col" className="py-2 pl-4 font-medium">
                    Basis
                  </th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((m) => {
                  const basis = getTierPlacement(m.modelId, "chat");
                  return (
                    <tr key={m.modelId} className="border-b border-line/70 align-top">
                      <th scope="row" className="py-2 pr-2 text-left font-sans font-medium">
                        {m.displayName}
                      </th>
                      {TASK_TYPES.map((t) => (
                        <td key={t} className="py-2 text-center">
                          {getTierPlacement(m.modelId, t).tier}
                        </td>
                      ))}
                      <td className="py-2 pl-4 font-sans text-xs text-muted">
                        <span className="font-medium text-ink">
                          {basis.intelligenceIndex !== undefined
                            ? `Index ${basis.intelligenceIndex}`
                            : "Judgment: no current score"}
                        </span>{" "}
                        · {basis.why}{" "}
                        <a
                          href={basis.sourceUrl}
                          className="text-accent underline"
                          rel="noopener noreferrer"
                        >
                          Benchmark
                        </a>{" "}
                        ·{" "}
                        <a
                          href={basis.docsUrl}
                          className="text-accent underline"
                          rel="noopener noreferrer"
                        >
                          Provider docs
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <p className="mt-12 text-sm text-muted">
          <Link href="/#calculate" className="font-semibold text-accent underline">
            Back to the calculator
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
