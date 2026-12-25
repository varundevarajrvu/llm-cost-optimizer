import Link from "next/link";
import { LazyCalculator } from "@/components/calculator/LazyCalculator";
import { HashScroll } from "@/components/HashScroll";
import { Header } from "@/components/landing/Header";
import { HeroPreview } from "@/components/landing/HeroPreview";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LeverCards } from "@/components/landing/LeverCards";
import { Faq, Footer, SectionHead, SocialProof, StatsBand } from "@/components/landing/Sections";
import { StoryScroll } from "@/components/landing/StoryScroll";
import { LoopVideo } from "@/components/media/LoopVideo";
import { TiltCard } from "@/components/media/TiltCard";
import { heroExample, leverExamples } from "@/content/examples";
import { COPY, SECTION_HELP, faq, howItWorks } from "@/content/landing";
import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { aiIntakeEnabled } from "@/server/intake-llm";
import { getStore } from "@/server/store";

// AI on/off and sharing are env flags, fixed per deployment, so this page can be prerendered.

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: BRAND.name,
  description: BRAND.description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Home() {
  const aiEnabled = aiIntakeEnabled();
  const sharingEnabled = getStore() !== null;
  const features = { aiEnabled, sharingEnabled };

  return (
    <>
      <a
        href="#calculate"
        className="sr-only z-50 rounded bg-ink px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to calculator
      </a>
      <script
        type="application/ld+json"
        // Static, server-built JSON describing the app for search engines.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Header />
      <HashScroll />
      <main id="top">
        {/* Hero: the dark opening band. */}
        <section className="on-dark">
          <div className="page pb-16 pt-14 md:pt-20">
            <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="lg:pt-8">
                <h1 className="max-w-[16ch] text-balance font-display text-[38px] leading-[1.08] text-[#f6f1e7] sm:text-[50px] lg:text-[56px]">
                  {COPY.hero.headline}
                </h1>
                <p className="mt-6 max-w-[48ch] text-lg text-on-dark-muted">
                  {COPY.hero.subheadline}
                </p>
                <p className="mt-4 max-w-[48ch] text-[#f6f1e7]">
                  {COPY.hero.plainly}
                  <Link
                    href="/guide"
                    className="mt-1 block w-fit font-semibold text-lime underline underline-offset-4"
                  >
                    {COPY.hero.guideCta}
                  </Link>
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-6">
                  <a
                    href="#calculate"
                    className="inline-flex min-h-12 items-center rounded-[10px] bg-lime px-6 text-base font-semibold text-spruce hover:bg-[#d6f88f]"
                  >
                    {COPY.hero.primaryCta}
                  </a>
                  <Link
                    href="/r/demo"
                    className="inline-flex min-h-11 items-center text-base font-medium text-[#f6f1e7] underline underline-offset-4"
                  >
                    See an example report
                  </Link>
                  {aiEnabled && (
                    <a
                      href="#calculate"
                      className="inline-flex min-h-11 items-center text-base font-medium text-[#f6f1e7] underline underline-offset-4"
                    >
                      {COPY.hero.secondaryCta}
                    </a>
                  )}
                </div>
                <p className="mt-6 text-sm text-on-dark-muted">
                  No login · {MODELS.length} models · prices checked {formatDate(PRICING_VERSION)}
                </p>
              </div>
              <TiltCard>
                <HeroPreview
                  result={heroExample()}
                  media={
                    <LoopVideo
                      eager
                      src="/media/hero.mp4"
                      poster="/media/hero-poster.jpg"
                      label="Animation: a tall stack of coins shrinks to a short one as a cheaper model, caching and batch pricing are applied."
                    />
                  }
                />
              </TiltCard>
            </div>
            <div className="mt-16">
              <StatsBand />
            </div>
          </div>
        </section>

        <StoryScroll />

        <section id="how-it-works" className="section scroll-mt-16 bg-surface">
          <div className="page">
            <SectionHead
              eyebrow="How it works"
              title="Three steps, about two minutes."
              lead={SECTION_HELP.howItWorks}
            />
            <div className="mt-12">
              <HowItWorks steps={howItWorks(features)} />
            </div>
          </div>
        </section>

        <section id="levers" className="section scroll-mt-16">
          <div className="page">
            <SectionHead
              eyebrow="The four levers"
              title="Where LLM bills leak."
              lead={
                <>
                  Most teams pick one model at launch and never revisit it. These are the levers we
                  check, in the order we apply them, so no saving is counted twice. Every example is
                  calculated live with today’s list prices.
                </>
              }
            />
            <div className="mt-12">
              <LeverCards examples={leverExamples()} />
            </div>
          </div>
        </section>

        <section id="calculate" className="section scroll-mt-16 border-t border-line">
          <div className="page">
            <SectionHead
              eyebrow="Calculator"
              title="What does your workload cost?"
              lead={SECTION_HELP.calculator}
            />
            <div className="mt-10">
              <LazyCalculator aiEnabled={aiEnabled} sharingEnabled={sharingEnabled} />
            </div>
          </div>
        </section>

        <SocialProof />
        <Faq items={faq(features)} />
      </main>
      <Footer />
    </>
  );
}
