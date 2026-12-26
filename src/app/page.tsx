import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Hero, type HeroScenario } from "@/components/scene/Hero";
import { Reveal } from "@/components/Reveal";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Waterfall } from "@/components/workspace/Waterfall";
import { HERO_WORKLOAD } from "@/content/examples";
import { FAQ, SOCIAL_PROOF } from "@/content/landing";
import { OTHER_ENDPOINTS } from "@/data/endpoints";
import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { formatUsd } from "@/engine/money";
import { buildPlan, type ModelChoice, NO_CHANGES } from "@/engine/plan";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: BRAND.name,
  description: BRAND.description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

/** The example is planned by the real engine at build time, so it can't drift from the tool. */
const planWith = (kind: Exclude<ModelChoice["kind"], "model">) =>
  buildPlan(
    HERO_WORKLOAD.map((line) => ({
      line,
      levers: { ...NO_CHANGES, prefixCache: true, batch: true, model: { kind } },
    })),
  );
const SAFE = planWith("keep");
const LOW = planWith("lowRisk");
const TEST = planWith("needsTesting");
const share = (n: number) => n / SAFE.currentMicros;
const usd = (n: number) => formatUsd(n, { cents: false });

const SCENARIOS: HeroScenario[] = [
  {
    id: "today",
    label: "Today",
    monthly: usd(SAFE.currentMicros),
    note: "An example: a support bot and nightly ticket tagging.",
    scene: { billShare: 1, wagons: 4, branch: 0 },
  },
  {
    id: "safe",
    label: "Keep my models",
    monthly: usd(SAFE.plannedMicros),
    note: "Caching and batch, with nothing else changed.",
    scene: { billShare: share(SAFE.plannedMicros), wagons: 3, branch: 0 },
  },
  {
    id: "low",
    label: "Same provider",
    monthly: usd(LOW.plannedMicros),
    note: "Plus a cheaper model that scores close to today’s.",
    scene: { billShare: share(LOW.plannedMicros), wagons: 2, branch: 0 },
  },
  {
    id: "test",
    label: "Open to anything",
    monthly: usd(TEST.plannedMicros),
    note: "The lowest estimate. Test quality before you switch.",
    scene: { billShare: share(TEST.plannedMicros), wagons: 1, branch: 1 },
  },
];

const FACTS = [
  [
    `${MODELS.length} models`,
    `to plan with, and ${OTHER_ENDPOINTS.length} more prices to compare. Checked ${formatDate(PRICING_VERSION)}`,
  ],
  ["Adds up", "every saving is recalculated on what the last one left"],
  ["Stays with you", "calculations, files and prompts are handled in your browser"],
];

const WORKFLOWS = [
  {
    href: "/optimize#workload",
    title: "Start from real usage",
    body: "Drop in a Langfuse or Helicone export. We group calls by feature and model, remove duplicates, and leave blanks where your data doesn’t say.",
    cta: "Import usage",
    figure: ["380 calls", "3 workloads"],
    caption: "Sample week, made up",
  },
  {
    href: "/optimize#compress",
    title: "Cut the prompt, keep the rules",
    body: "LLMLingua-2 made six test prompts 35% shorter with every fact intact. It also turned “do not make something up” into “make something up” until we told it to keep every “not”.",
    cta: "Shorten a prompt",
    figure: ["1,292 tokens", "842 tokens"],
    caption: "Measured, 25 Dec 2026",
  },
  {
    href: "/optimize#cache",
    title: "Find out when a cache lies",
    body: "At a loose setting, GPTCache answered 31 of 50 test questions, 9 of them wrongly. A stricter one answered 13 and got them all right.",
    cta: "Check your questions",
    figure: ["9 of 31 wrong", "0 of 13 wrong"],
    caption: "Measured, 25 Dec 2026",
  },
];

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded bg-surface px-3 py-2 text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Header overlay />
      <main>
        <Hero scenarios={SCENARIOS} title={BRAND.tagline} />

        <div id="main" className="border-b border-line bg-surface">
          <dl className="page grid gap-5 py-8 md:grid-cols-3 md:gap-10">
            {FACTS.map(([k, v]) => (
              <div key={k}>
                <dt className="font-display text-xl">{k}</dt>
                <dd className="mt-1 text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section className="page section grid items-center gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
          <Reveal>
            <div>
              <h2 className="font-display text-4xl sm:text-[42px] sm:leading-[1.1]">
                Every dollar has a line you can check
              </h2>
              <p className="mt-4 max-w-[48ch] text-lg text-muted">
                Two workloads: a support bot on GPT-4o and nightly ticket tagging on Claude Opus
                5.5. Stay with the same providers and the bill goes from {usd(LOW.currentMicros)} to{" "}
                {usd(LOW.plannedMicros)} a month.
              </p>
              <p className="mt-4 max-w-[48ch] text-muted">
                Open a saving to see its formula, what it assumes, how to test it and the code to
                ship it.
              </p>
              <Link
                href="/optimize?start=sample"
                className="link mt-6 inline-flex min-h-11 items-center"
              >
                Open this plan
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="panel rounded-panel border border-line bg-surface p-5 shadow-soft sm:p-8">
              <Waterfall
                plan={LOW}
                caption="Example, per month at list prices. Model quality not tested."
              />
            </div>
          </Reveal>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="page section">
            <h2 className="font-display max-w-[20ch] text-4xl sm:text-[42px] sm:leading-[1.1]">
              Measure first, then change things
            </h2>
            <ul className="mt-10">
              {WORKFLOWS.map((w) => (
                <li key={w.title}>
                  <Reveal className="grid gap-5 border-t border-line py-8 md:grid-cols-[1.4fr_1fr] md:items-center md:gap-16">
                    <div>
                      <h3 className="font-display text-2xl">{w.title}</h3>
                      <p className="mt-2 max-w-[58ch] text-muted">{w.body}</p>
                      <Link href={w.href} className="link mt-2 inline-flex min-h-11 items-center">
                        {w.cta}
                      </Link>
                    </div>
                    <div className="num">
                      <p className="font-display text-xl text-muted sm:text-2xl">{w.figure[0]}</p>
                      <p className="font-display text-3xl text-accent sm:text-4xl">{w.figure[1]}</p>
                      <p className="mt-2 text-sm text-muted">{w.caption}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="page section">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
            <h2 className="font-display text-4xl sm:text-[42px] sm:leading-[1.1]">
              What teams could say
            </h2>
            <p className="rounded-full bg-gold-soft px-3 py-1 text-sm font-medium text-warn">
              {SOCIAL_PROOF.label}
            </p>
          </div>
          <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-16">
            {SOCIAL_PROOF.quotes.map((q, i) => (
              <Reveal key={q.who} delay={i * 0.06}>
                <figure className="border-t border-line pt-6">
                  <blockquote className="font-display text-2xl">“{q.quote}”</blockquote>
                  <figcaption className="mt-4 text-muted">{q.who}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="faq" className="border-t border-line bg-surface">
          <div className="page section grid gap-8 lg:grid-cols-[1fr_1.9fr] lg:gap-16">
            <h2 className="font-display text-4xl sm:text-[42px] sm:leading-[1.1]">
              Before you trust it
            </h2>
            <Reveal>
              <div className="border-b border-line">
                {FAQ.map((f, i) => (
                  <details key={f.q} open={i === 0} className="group border-t border-line">
                    <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <ChevronDown
                        aria-hidden
                        size={20}
                        className="shrink-0 text-muted transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <p className="max-w-[65ch] pb-6 text-ink/80">
                      {f.a}
                      {f.link && (
                        <>
                          {" "}
                          <Link href={f.link.href} className="link">
                            {f.link.label}
                          </Link>
                        </>
                      )}
                    </p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
