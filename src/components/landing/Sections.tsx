import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { COPY, type FaqItem } from "@/content/landing";
import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { PROVIDERS } from "@/engine/types";
import { BRAND } from "@/lib/brand";
import { Eyebrow } from "../ui";
import { Wordmark } from "../Wordmark";

export function SocialProof() {
  return (
    <section aria-labelledby="proof-heading" className="border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        {/* Real, checkable facts first; computed from the pricing data so they can't go stale. */}
        <dl className="mb-14 grid grid-cols-2 gap-6 border-y border-line py-8 sm:grid-cols-4">
          {[
            { value: String(MODELS.length), label: "models priced" },
            { value: String(PROVIDERS.length), label: "providers" },
            { value: PRICING_VERSION, label: "last price check" },
            { value: "100%", label: "of prices linked to their source" },
          ].map((f) => (
            <div key={f.label}>
              <dt className="text-xs uppercase tracking-[0.08em] text-muted">{f.label}</dt>
              <dd className="num mt-1 font-serif text-3xl text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="proof-heading" className="font-serif text-3xl text-ink">
            What teams say
          </h2>
          <p className="rounded-full border border-warn/40 px-3 py-0.5 text-xs font-medium text-warn">
            {COPY.socialProof.label}
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {COPY.socialProof.quotes.map((q) => (
            <figure key={q.who} className="rounded-[8px] border border-line bg-surface p-6">
              <blockquote className="text-ink">&ldquo;{q.quote}&rdquo;</blockquote>
              <figcaption className="mt-3 text-sm text-muted">{q.who}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <Eyebrow>FAQ</Eyebrow>
        <h2 id="faq-heading" className="mb-8 mt-2 font-serif text-4xl text-ink">
          Questions, answered plainly.
        </h2>
        <div className="divide-y divide-line border-y border-line">
          {items.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink">
                {item.q}
                <ChevronDown
                  size={16}
                  aria-hidden
                  className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="mt-3 max-w-[65ch] text-muted">
                {item.a}
                {item.link && (
                  <>
                    {" "}
                    <Link href={item.link.href} className="font-medium text-accent underline">
                      {item.link.label}
                    </Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Footer({ checkedOn }: { checkedOn: string }) {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-10 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
        <p>
          <Wordmark size="sm" className="mr-1 align-middle" /> · a free tool from {BRAND.partner}{" "}
          (fictional, for the Credex assignment). Prices checked {checkedOn}; USD; list prices,
          standard tier.
        </p>
        <a href={BRAND.githubUrl} className="hover:text-ink" rel="noopener noreferrer">
          Source on GitHub
        </a>
      </div>
    </footer>
  );
}
