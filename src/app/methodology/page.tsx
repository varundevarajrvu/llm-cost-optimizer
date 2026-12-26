import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import {
  COMMITTED_DISCOUNT,
  MAX_CACHE_HIT_RATE,
  MAX_INDEX_DROP,
  MIN_MODEL_CHANGE_SAVING,
  REASONING_OUTPUT_MULTIPLIER,
  ROUTING_EASY_SHARE,
} from "@/data/assumptions";
import gptcache from "@/data/benchmarks/gptcache.json";
import llmiser from "@/data/benchmarks/llmiser.json";
import llmlingua from "@/data/benchmarks/llmlingua.json";
import { MAX_PRICE_AGE_DAYS } from "@/data/freshness";
import { MODELS } from "@/data/pricing";
import { BENCHMARK_CHECKED, getTierPlacement } from "@/data/tiers";
import { TASK_TYPES } from "@/engine/types";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: `Methodology: how the numbers are made · ${BRAND.name}`,
  description:
    "The order savings are applied, a worked example, every assumption, the open-source tools we ran, and what this can’t tell you.",
  alternates: { canonical: "/methodology" },
};

/** In the order of TASK_TYPES. */
const TASK_SHORT = ["Chat", "Extraction", "Summaries", "Code", "Documents", "Agents"];
const pct = (n: number) => `${Math.round(n * 100)}%`;

const STEPS = [
  ["Response cache", "Repeat requests never reach a model. Hosting and lookups are added back."],
  ["Shorter prompts", "Removed tokens come off every request that’s left, changing text first."],
  ["Model", "Keep, switch, or route the easy share. A model must pass every rule below."],
  [
    "Prefix caching",
    "Recalculated for the new model and shorter prompt, and used only if it lowers the bill.",
  ],
  ["Batch", "The share that can wait, at that provider’s own discount and stacking rule."],
  [
    "Meterline",
    `Last, and kept apart from your saving: an assumed flat ${COMMITTED_DISCOUNT * 100}% off list price for committed capacity, taken from what you would still pay for models.`,
  ],
];

/** The brief's worked scenario; the same numbers are asserted in tests/engine/plan.test.ts. */
const EXAMPLE = [
  ["Today", "100k × (2,000 × $2 + 500 × $8) ÷ 1M", "$800", ""],
  ["20% answered from a $10 cache", "80k × $0.008 + $10", "$650", "$150"],
  ["500 fewer input tokens", "80k × (1,500 × $2 + 500 × $8) ÷ 1M + $10", "$570", "$80"],
  ["Model B at half the price", "80k × (1,500 × $1 + 500 × $4) ÷ 1M + $10", "$290", "$280"],
];

const ASSUMPTIONS = [
  `Cache hits are capped at ${pct(MAX_CACHE_HIT_RATE)}, however busy the workload.`,
  "Until you enter a measured hit rate, we work one out from your volume: the first request in each cache window writes, the rest read.",
  "Traffic is spread evenly over a 30-day month.",
  "If your provider caches automatically, today’s bill already includes it and we claim nothing for it.",
  `A model that reasons by default is charged ${REASONING_OUTPUT_MULTIPLIER}× your output tokens. That is a planning figure, not a measurement.`,
  `A model change has to save at least ${pct(MIN_MODEL_CHANGE_SAVING)} to be suggested.`,
  `Easy share when you don’t set one: ${TASK_TYPES.map((t, i) => `${TASK_SHORT[i].toLowerCase()} ${pct(ROUTING_EASY_SHARE[t])}`).join(", ")}.`,
];

const TOOLS = [
  {
    name: "LLMLingua",
    url: "https://github.com/microsoft/LLMLingua",
    how: `We ran LLMLingua-2 (${llmlingua.version}) on six prompts at five settings. The outputs are in the Shorter prompts lab.`,
  },
  {
    name: "LLMiser",
    url: "https://github.com/DevBehindYou/LLMiser",
    how: `We converted one document in three formats with commit ${llmiser.version} and checked headings, tables and facts. It is GPL-3.0, so we ran it separately and ship none of its code.`,
  },
  {
    name: "GPTCache",
    url: "https://github.com/zilliztech/GPTCache",
    how: `We replayed ${gptcache.questions.length} labelled questions through version ${gptcache.version} at seven thresholds. Every hit and miss is in the Response cache lab.`,
  },
  {
    name: "Langfuse",
    url: "https://langfuse.com",
    how: "We read its observation exports in your browser. There’s no live connection to your account.",
  },
  {
    name: "Helicone",
    url: "https://www.helicone.ai",
    how: "We read its request exports the same way. Our sample files are made up, shaped from each project’s export code.",
  },
];

const LIMITS = [
  "It hasn’t seen your answers. A general benchmark score can’t tell you whether your task still works, so test before switching.",
  "It uses list prices for standard service. Credits, taxes and regional pricing aren’t included.",
  "Token counts differ between providers, often by 10–30%.",
  "It prices tokens. Audio, tool fees and fine-tuning aren’t counted.",
  "Averages hide outliers. A few very long prompts can cost more than the average suggests.",
];

/** The same list is in README.md under Limits. */
const NOT_MODELLED = [
  "Image and OCR tokens worked out from a page count. Include them in your input tokens.",
  "A multi-step workflow as one unit. Enter its steps as separate calls.",
  "Embeddings and vector search.",
  "Human review time.",
  "Discounts you have negotiated with a provider. Meterline’s committed capacity is shown on its own line.",
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="border-t border-line py-10 md:grid md:grid-cols-[280px_1fr] md:gap-12"
    >
      <h2 id={id} className="font-display scroll-mt-24 text-2xl sm:text-[28px]">
        {title}
      </h2>
      <div className="mt-4 min-w-0 md:mt-1">{children}</div>
    </section>
  );
}
const List = ({ items }: { items: string[] }) => (
  <ul className="flex max-w-[70ch] list-disc flex-col gap-2 pl-5">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

export default function MethodologyPage() {
  return (
    <>
      <Header active="/methodology" />
      <main className="page py-10 sm:py-14">
        <h1 className="font-display text-4xl sm:text-5xl">How the numbers are made</h1>
        <p className="mt-3 mb-10 max-w-[65ch] text-lg text-muted">
          No AI does the arithmetic. It is a fixed set of formulas you can read, applied to prices
          you can open.
        </p>

        <Section id="order" title="Savings come off in order">
          <p className="max-w-[70ch]">
            Two changes that each save half don’t save everything. We apply changes one at a time
            and work out the whole bill again after each one, in millionths of a dollar.
          </p>
          <ol className="mt-5 max-w-[80ch]">
            {STEPS.map(([k, v], i) => (
              <li key={k} className="grid grid-cols-[28px_1fr] border-t border-line/70 py-3">
                <span className="num text-muted">{i + 1}</span>
                <p>
                  <strong className="font-semibold">{k}.</strong> {v}
                </p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="example" title="A worked example">
          <p className="max-w-[70ch]">
            With invented prices: model A costs $2 in and $8 out per million tokens, model B half
            that. 100,000 requests a month, 2,000 tokens in and 500 out.
          </p>
          <div className="mt-5 relative overflow-x-auto">
            <table className="num w-full min-w-[620px] text-[15px]">
              <caption className="sr-only">Worked example, stage by stage</caption>
              <thead className="border-b border-line text-left text-sm text-muted">
                <tr>
                  <th scope="col" className="py-2 font-medium">
                    Stage
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Calculation
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Bill
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Saves
                  </th>
                </tr>
              </thead>
              <tbody>
                {EXAMPLE.map(([a, b, c, d]) => (
                  <tr key={a} className="border-b border-line/70">
                    <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                      {a}
                    </th>
                    <td className="py-2.5 pr-4 text-muted">{b}</td>
                    <td className="py-2.5 text-right">{c}</td>
                    <td className="py-2.5 pl-4 text-right text-save">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-[70ch]">
            That is $510 a month. But if you need 95% of answers to pass and B passes 92%, B is out,
            however cheap it is, and the plan stops at $570.
          </p>
        </Section>

        <Section id="rules" title="When a model is suggested">
          <List
            items={[
              "Its context window fits your prompt and answer.",
              "It supports what the task needs: tool calling for agents, structured output for extraction.",
              `It meets your quality setting for that task, and its benchmark score is no more than ${MAX_INDEX_DROP} points below today’s model unless you ask for the cheapest that works.`,
              "It isn’t retired. Previews are listed but never chosen for you.",
              "“Same provider” means exactly that, with a score close to today’s. A new provider or routing always counts as an experiment.",
            ]}
          />
        </Section>

        <Section id="assumptions" title="What we assume">
          <List items={ASSUMPTIONS} />
        </Section>

        <Section id="tools" title="Tools behind the labs">
          <dl className="max-w-[80ch]">
            {TOOLS.map((t) => (
              <div key={t.name} className="border-t border-line/70 py-3 first:border-0 first:pt-0">
                <dt className="font-semibold">
                  <a href={t.url} rel="noopener noreferrer" className="link">
                    {t.name}
                  </a>
                </dt>
                <dd className="mt-1">{t.how}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-[70ch] text-muted">
            The Python experiments ran on {formatDate(llmlingua.ranOn)}, not on your visit. To
            repeat them, follow{" "}
            <a
              href={`${BRAND.githubUrl}/tree/main/benchmarks`}
              rel="noopener noreferrer"
              className="link"
            >
              benchmarks/README.md
            </a>
            .
          </p>
        </Section>

        <Section id="testing" title="Test it on your own traffic">
          <p className="max-w-[70ch]">
            Before you switch, replay a sample of recent production traces through the new setup.
            Langfuse and Helicone can both supply them. Compare total tokens and cost, how often the
            JSON or schema is valid, whether each field is right on messy real inputs, latency, and
            how many calls needed a retry or fallback.
          </p>
          <p className="mt-3 max-w-[70ch]">
            Then put what you measured back into the plan. The share of redone calls goes in the
            what-if slider, which charges them at today’s model’s price. The cache hit rate goes in
            the workload’s settings, in place of ours.
          </p>
        </Section>

        <Section id="limits" title="What this can’t tell you">
          <List items={LIMITS} />
          <h3 className="mt-6 mb-3 font-semibold">Not modelled</h3>
          <List items={NOT_MODELLED} />
        </Section>

        <Section id="prices" title="Prices">
          <p className="max-w-[70ch]">
            Every price is copied by hand from the provider’s own page, with the date. Our build
            fails if any is older than {MAX_PRICE_AGE_DAYS} days. See them all on the{" "}
            <Link href="/models" className="link">
              Models page
            </Link>
            .
          </p>
        </Section>

        <Section id="tiers" title="Quality ratings">
          <p className="max-w-[70ch]">
            1 is the strongest for a task and 4 means don’t use it. A model’s level comes from its
            Artificial Analysis Intelligence Index, read on {formatDate(BENCHMARK_CHECKED)}. How a
            level splits across tasks is our judgement. “Top models only” accepts 1, “good enough” 1
            and 2, and “cheapest that works” 1 to 3.
          </p>
          <div className="mt-5 relative overflow-x-auto">
            <table className="num w-full min-w-[760px] text-[15px]">
              <caption className="sr-only">Quality rating per model and task</caption>
              <thead className="border-b border-line text-left text-sm text-muted">
                <tr>
                  <th scope="col" className="py-2 font-medium">
                    Model
                  </th>
                  {TASK_SHORT.map((t) => (
                    <th key={t} scope="col" className="py-2 text-center font-medium">
                      {t}
                    </th>
                  ))}
                  <th scope="col" className="py-2 text-right font-medium">
                    Index
                  </th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((m) => {
                  const basis = getTierPlacement(m.modelId, "chat");
                  return (
                    <tr key={m.modelId} className="border-b border-line/70">
                      <th scope="row" className="py-2 pr-3 text-left font-medium">
                        {m.displayName}
                      </th>
                      {TASK_TYPES.map((t) => (
                        <td key={t} className="py-2 text-center">
                          {getTierPlacement(m.modelId, t).tier}
                        </td>
                      ))}
                      <td className="py-2 text-right">
                        <a href={basis.sourceUrl} rel="noopener noreferrer" className="link">
                          {basis.intelligenceIndex ?? "Our reading"}
                          <span className="sr-only"> source for {m.displayName}</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}
