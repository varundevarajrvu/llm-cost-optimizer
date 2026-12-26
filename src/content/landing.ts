import { HONEST_THRESHOLD_USD } from "@/data/assumptions";

/** Landing page copy that isn't tied to a number. LANDING_COPY.md repeats it; change both. */

export const SOCIAL_PROOF = {
  label: "Mocked for this prototype: not real customers",
  quotes: [
    {
      quote:
        "We’d been on the same flagship model since launch. Two of our four jobs didn’t need it.",
      who: "CTO, seed-stage support tooling company (mocked)",
    },
    {
      quote: "The caching line alone paid for the afternoon we spent switching it on.",
      who: "Founding engineer, Series A analytics startup (mocked)",
    },
  ],
} as const;

export interface FaqItem {
  q: string;
  a: string;
  link?: { href: string; label: string };
}

export const FAQ: FaqItem[] = [
  {
    q: "Is my data stored?",
    a: "Not while you work: the form, imported files and every calculation stay in your browser. We store a workload only when you ask for a share link or an emailed report, with its names hidden unless you choose to show them. Your email is kept apart from the public page. If you use “Describe it”, the text goes to an AI model to fill in the form, and we don’t save it.",
    link: { href: "/privacy", label: "What is kept, and where" },
  },
  {
    q: "How accurate is this?",
    a: "Every price is copied from the provider’s own page, dated and linked. The savings are only as good as the volumes and prompt lengths you enter, so treat them as a sourced estimate and confirm them on your invoice.",
    link: { href: "/methodology", label: "How the numbers are made" },
  },
  {
    q: "Will a cheaper model be good enough?",
    a: "We can’t know that without your prompts. We only suggest models that meet the quality bar you set, rated from a public benchmark, and each suggestion comes with steps to test it. Enter your own pass rate and a model that misses your bar is dropped from the plan.",
    link: { href: "/methodology#tiers", label: "How models are rated" },
  },
  {
    q: "What if my setup is already efficient?",
    a: `Then we say so. If nothing we can find saves $${HONEST_THRESHOLD_USD} a month, you can leave it alone and ask to be told when a price drops for the models you use.`,
  },
  {
    q: "Who is Meterline, and what’s the catch?",
    a: "Meterline sells committed model capacity, and this tool finds teams it could help. In the plan its discount is an assumed flat 20% off list price, on its own line, never mixed into your savings. Everything else in the plan works without it. Meterline is a fictional company from the assignment this site was built for.",
  },
];
