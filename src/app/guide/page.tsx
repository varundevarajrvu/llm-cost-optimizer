import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Sections";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `New here? A plain-English guide · ${BRAND.name}`,
  description: "What this tool is for, the words it uses, and what each part of the page does.",
  alternates: { canonical: "/guide" },
};

const WORDS: [string, string][] = [
  ["Model", "The AI your app talks to, such as Claude, GPT or Gemini."],
  ["API", "How your app talks to that AI. You pay for what you use."],
  [
    "Token",
    "A small chunk of text, about 4 characters. Prices are per million tokens, both for what you send and what comes back.",
  ],
  ["Prompt caching", "A discount for text you send again and again, such as fixed instructions."],
  ["Batch", "A discount for work that can wait up to a day, such as a nightly job."],
  ["Routing", "Sending the easy requests to a cheaper model and keeping the hard ones."],
];

const PARTS: { name: string; href: string; body: string }[] = [
  {
    name: "Example report",
    href: "/r/demo",
    body: "A finished result for a made-up support bot and ticket-tagging job. Start here to see what you’ll get.",
  },
  {
    name: "How the savings add up",
    href: "/#story-heading",
    body: "A short animation on the home page that shows the same example as you scroll.",
  },
  {
    name: "The four levers",
    href: "/#levers",
    body: "The four ways to pay less: a cheaper model, caching, batch and routing, each with a worked example.",
  },
  {
    name: "Calculator",
    href: "/#calculate",
    body: "Where you enter your own numbers: describe them in a sentence, or fill in one row per job.",
  },
  {
    name: "Results",
    href: "/#calculate",
    body: "Three answers. Safe keeps your model. Low risk picks a similar, cheaper one from the same company. Needs testing saves the most, but check the quality first.",
  },
  {
    name: "Line by line",
    href: "/r/demo",
    body: "Under the results: each job, what to change and why. Tap a row for the detail.",
  },
  {
    name: "Sources",
    href: "/sources",
    body: "Every price and quality score, with a link to where it came from.",
  },
];

const STEPS = [
  "Go to the calculator. If you see two tabs, pick “Line by line”.",
  "Press “Load example”, or enter your own model and roughly how many requests a month.",
  "Press “Calculate savings” and read the Safe answer first.",
];

export default function GuidePage() {
  return (
    <>
      <Header />
      <main className="page section">
        <div className="max-w-[720px]">
          <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">New here?</h1>
          <p className="mt-4 text-lg text-ink/80">
            Apps that use AI, such as a support chatbot or a tool that summarises documents, pay the
            AI company every time they use it. {BRAND.name} estimates that bill and shows cheaper
            ways to get the same job done.
          </p>
          <p className="mt-3 text-muted">
            If you don’t pay to use an AI model in something you build, you have no bill to work
            out. The{" "}
            <Link href="/r/demo" className="font-medium text-accent underline">
              example report
            </Link>{" "}
            shows what the tool does.
          </p>

          <h2 className="mt-12 font-display text-2xl text-ink">Try it in three steps</h2>
          <ol className="mt-4 flex list-decimal flex-col gap-2 pl-5 text-ink/80">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Link
            href="/#calculate"
            className="mt-5 inline-flex min-h-12 items-center rounded-[10px] bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
          >
            Go to the calculator
          </Link>

          <h2 className="mt-12 font-display text-2xl text-ink">What each part does</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {PARTS.map((part) => (
              <li key={part.name} className="py-4">
                <Link href={part.href} className="font-semibold text-accent underline">
                  {part.name}
                </Link>
                <p className="mt-1 text-ink/80">{part.body}</p>
              </li>
            ))}
          </ul>

          <h2 className="mt-12 font-display text-2xl text-ink">Words used here</h2>
          <dl className="mt-4 flex flex-col gap-3">
            {WORDS.map(([word, meaning]) => (
              <div key={word}>
                <dt className="font-semibold text-ink">{word}</dt>
                <dd className="text-ink/80">{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>
      <Footer />
    </>
  );
}
