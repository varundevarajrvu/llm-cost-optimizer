import type { Metadata } from "next";
import { LazyModelsTable } from "@/components/models/LazyModelsTable";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { PRICE_CHANGES } from "@/data/price-changes";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: `Models: prices with sources · ${BRAND.name}`,
  description:
    "LLM prices across providers, sorted by what your workload would cost, each with its source page and the date it was checked.",
  alternates: { canonical: "/models" },
};

export default function ModelsPage() {
  const changes = [...PRICE_CHANGES].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Header active="/models" />
      <main className="page py-10 sm:py-14">
        <h1 className="font-display text-4xl sm:text-5xl">What each model would cost you</h1>
        <p className="mt-3 mb-8 max-w-[65ch] text-lg text-muted">
          Sorted by your workload if you’ve entered one, or a sample if not. Every price links to
          the page it came from.
        </p>
        <LazyModelsTable />

        <section aria-labelledby="changes" className="mt-16">
          <h2 id="changes" className="font-display scroll-mt-24 text-3xl">
            Price changes
          </h2>
          <ul className="mt-4 max-w-[90ch]">
            {changes.map((c) => (
              <li
                key={`${c.date}-${c.modelId}-${c.field}`}
                className="grid gap-x-6 border-t border-line py-3 text-[15px] sm:grid-cols-[110px_1fr]"
              >
                <time dateTime={c.date} className="num text-muted">
                  {formatDate(c.date)}
                </time>
                <p>
                  <span className="font-medium">{c.modelId}</span>, {c.field}
                  {c.from !== "–" && ` from ${c.from}`}: {c.to}.{" "}
                  {c.sourceUrl.startsWith("http") && (
                    <a href={c.sourceUrl} rel="noopener noreferrer" className="link">
                      Source
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
