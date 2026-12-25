import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { COPY, type FaqItem } from "@/content/landing";
import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { PROVIDERS } from "@/engine/types";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { Wordmark } from "../Wordmark";

/** Section label + heading, identical in every section so the page reads as one system. */
export function SectionHead({
  eyebrow,
  title,
  id,
  lead,
  dark = false,
}: {
  eyebrow: string;
  title: string;
  id?: string;
  lead?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <div className="max-w-[720px]">
      <p
        className={`text-xs font-semibold uppercase tracking-[0.08em] ${dark ? "text-on-dark-muted" : "text-muted"}`}
      >
        {eyebrow}
      </p>
      <h2
        id={id}
        className={`mt-3 font-display text-[32px] leading-[1.15] ${dark ? "text-[#f6f1e7]" : "text-ink"}`}
      >
        {title}
      </h2>
      {lead && (
        <p className={`mt-4 text-lg ${dark ? "text-on-dark-muted" : "text-ink/80"}`}>{lead}</p>
      )}
    </div>
  );
}

/** Real, checkable facts, computed from the pricing data so they can't go stale. */
export function StatsBand() {
  const stats = [
    { value: String(MODELS.length), label: "Models priced" },
    { value: String(PROVIDERS.length), label: "Providers" },
    { value: formatDate(PRICING_VERSION), label: "Prices checked" },
    { value: "100%", label: "Prices linked to source" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-spruce-line pt-10 md:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col-reverse justify-end gap-1">
          <dt className="text-sm text-on-dark-muted">{s.label}</dt>
          <dd className="num font-display text-2xl leading-tight sm:text-[32px] text-[#f6f1e7]">
            {s.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SocialProof() {
  return (
    <section aria-labelledby="proof-heading" className="section bg-surface">
      <div className="page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow="Social proof" title="What teams say" id="proof-heading" />
          <p className="rounded-full border border-line bg-bg px-3 py-1 text-xs font-medium text-muted">
            {COPY.socialProof.label}
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {COPY.socialProof.quotes.map((q) => (
            <figure key={q.who} className="rounded-[10px] border border-line bg-bg p-8">
              <blockquote className="text-[22px] font-medium leading-snug text-ink">
                “{q.quote}”
              </blockquote>
              <figcaption className="mt-4 text-sm text-muted">{q.who}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="section scroll-mt-20">
      <div className="page">
        <SectionHead eyebrow="FAQ" title="Questions, answered plainly." id="faq-heading" />
        <div className="mt-10 max-w-[720px] divide-y divide-line border-y border-line">
          {items.map((item, i) => (
            <details key={item.q} className="group py-5" open={i === 0}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-ink">
                {item.q}
                <ChevronDown
                  size={18}
                  aria-hidden
                  className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="mt-2 max-w-[65ch] text-ink/80">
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

export function Footer() {
  return (
    <footer className="on-dark">
      <div className="page grid gap-10 py-16 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Wordmark tone="dark" />
          <p className="mt-4 max-w-[40ch] text-on-dark-muted">{BRAND.description}</p>
        </div>
        <nav aria-label="Product">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-on-dark-muted">
            Product
          </p>
          <ul className="mt-4 flex flex-col gap-1">
            {[
              { href: "/guide", label: "New here? Guide" },
              { href: "/#calculate", label: "Calculator" },
              { href: "/#how-it-works", label: "How it works" },
              { href: "/sources", label: "Sources" },
              { href: "/privacy", label: "Privacy" },
              { href: "/#faq", label: "FAQ" },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex min-h-11 items-center hover:text-lime">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-on-dark-muted">
            Project
          </p>
          <ul className="mt-4 flex flex-col gap-1">
            <li>
              <a
                href={BRAND.githubUrl}
                className="flex min-h-11 items-center hover:text-lime"
                rel="noopener noreferrer"
              >
                Source code on GitHub
              </a>
            </li>
            <li className="py-2.5 text-on-dark-muted">
              Prices checked {formatDate(PRICING_VERSION)}
            </li>
            <li className="py-2.5 text-on-dark-muted">
              A free tool from {BRAND.partner}, a fictional company for the Credex assignment.
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
