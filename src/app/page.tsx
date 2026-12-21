import { Calculator } from "@/components/calculator/Calculator";
import { Header } from "@/components/landing/Header";
import { HeroPreview } from "@/components/landing/HeroPreview";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LeverCards } from "@/components/landing/LeverCards";
import { StoryScroll } from "@/components/landing/StoryScroll";
import { LoopVideo } from "@/components/media/LoopVideo";
import { TiltCard } from "@/components/media/TiltCard";
import { Footer, Faq, SocialProof } from "@/components/landing/Sections";
import { Eyebrow } from "@/components/ui";
import { heroExample, leverExamples } from "@/content/examples";
import { COPY, faq, howItWorks } from "@/content/landing";
import { PRICING_VERSION, PROVIDER_NAMES } from "@/data/pricing";
import { BRAND } from "@/lib/brand";
import { PROVIDERS } from "@/engine/types";
import { aiIntakeEnabled } from "@/server/intake-llm";
import { getStore } from "@/server/store";

// AI on/off and sharing are env flags, fixed per deployment, so this page can be prerendered.
const checkedOn = new Date(`${PRICING_VERSION}T00:00:00Z`).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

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
      <main id="top">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-28 sm:px-6 lg:grid-cols-[48fr_52fr] lg:pb-24 lg:pt-36">
          <div>
            <h1 className="max-w-[18ch] text-balance font-serif text-5xl leading-[1.05] text-ink sm:text-6xl lg:text-[64px]">
              {COPY.hero.headline}
            </h1>
            <p className="mt-5 max-w-[52ch] text-lg text-muted">{COPY.hero.subheadline}</p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <a
                href="#calculate"
                className="rounded-[6px] bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b5d57]"
              >
                {COPY.hero.primaryCta}
              </a>
              {aiEnabled && (
                <a
                  href="#calculate"
                  className="text-sm font-medium text-ink underline underline-offset-4"
                >
                  {COPY.hero.secondaryCta}
                </a>
              )}
            </div>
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
        </section>

        <section aria-label="Providers covered" className="border-y border-line bg-surface">
          <p className="mx-auto max-w-6xl px-4 py-4 text-center text-sm text-muted sm:px-6">
            Prices from {PROVIDERS.map((p) => PROVIDER_NAMES[p]).join(", ")} · checked {checkedOn}
          </p>
        </section>

        <StoryScroll />

        <section
          id="how-it-works"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-24"
        >
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mb-10 mt-2 font-serif text-4xl text-ink">
            Three steps, about two minutes.
          </h2>
          <HowItWorks steps={howItWorks(features)} />
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.4fr]">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Eyebrow>The four levers</Eyebrow>
              <h2 className="mt-2 font-serif text-4xl text-ink">Where LLM bills leak.</h2>
              <p className="mt-4 max-w-[45ch] text-muted">
                Most teams pick one model at launch and never revisit it. These are the four things
                we check, applied in this order so no saving is counted twice. Every example on the
                right is calculated live with today&apos;s list prices.
              </p>
            </div>
            <LeverCards examples={leverExamples()} />
          </div>
        </section>

        <section id="calculate" className="scroll-mt-16 border-t border-line bg-[#f5f5f4]">
          <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-24">
            <Eyebrow>Calculator</Eyebrow>
            <h2 className="mb-8 mt-2 font-serif text-4xl text-ink">
              What does your workload cost?
            </h2>
            <Calculator aiEnabled={aiEnabled} sharingEnabled={sharingEnabled} />
          </div>
        </section>

        <SocialProof />
        <Faq items={faq(features)} />
      </main>
      <Footer checkedOn={checkedOn} />
    </>
  );
}
