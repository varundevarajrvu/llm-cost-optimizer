/**
 * Landing copy. LANDING_COPY.md mirrors this file; change both together.
 * Steps and FAQ depend on which features this deployment has switched on, so the page never
 * advertises something a visitor can't use.
 */

export interface Features {
  aiEnabled: boolean;
  sharingEnabled: boolean;
}

export const COPY = {
  hero: {
    headline: "See what your LLM bill should actually be.",
    subheadline:
      "Describe your workload once. See which cheaper models meet your quality bar, and what caching, batch and routing would save.",
    plainly:
      "In plain words: if your app pays to use AI models like Claude or ChatGPT, this shows how to pay less.",
    guideCta: "New here? Read the 1-minute guide",
    primaryCta: "Calculate my savings",
    secondaryCta: "Describe it in plain English",
  },
  socialProof: {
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
  },
};

/** One plain sentence under a section heading: what this part is for. */
export const SECTION_HELP = {
  howItWorks: "What you do, and what you get back.",
  calculator:
    "Tell it what your app uses AI for. It works out what that costs today and what it could cost.",
  results: "Three ways to pay less, safest first. Start with Safe.",
  lines: "Each job you entered, what to change and why. Tap a row for the detail.",
};

export function howItWorks({ aiEnabled, sharingEnabled }: Features) {
  return [
    {
      title: "Describe",
      body: aiEnabled
        ? "Type it in plain English or line by line: model, volume, prompt size, what it’s for."
        : "Add each workload line by line: model, volume, prompt size, what it’s for.",
    },
    {
      title: "See the breakdown",
      body: "Current spend, cheaper models that still meet your bar, and the levers you’re not using, with the maths shown.",
    },
    sharingEnabled
      ? {
          title: "Share or save",
          body: "Get a public link for your team (no emails or company names on it) or send the report to your inbox.",
        }
      : {
          title: "Check and act",
          body: "Every recommendation links to the price and rating it’s based on, so you can verify it and make the change yourself.",
        },
  ];
}

export interface FaqItem {
  q: string;
  a: string;
  link?: { href: string; label: string };
}

export function faq({ aiEnabled, sharingEnabled }: Features): FaqItem[] {
  const stored = sharingEnabled
    ? "Your form stays in your browser until you ask for a share link or email; then we store the workload and result, and keep your email separate from the public report. Line names are hidden on public links unless you choose to show them."
    : "No. Your form is saved only in your own browser, and the calculation runs there too.";
  return [
    {
      q: "Is my data stored?",
      a: aiEnabled
        ? `${stored} A plain-English description is sent to an AI model run on Groq to fill in the form; we don’t save the text.`
        : stored,
      link: { href: "/privacy", label: "What we keep, and who handles it" },
    },
    {
      q: "How accurate is this?",
      a: "Prices are copied from each provider’s own pricing page, dated and linked. Savings are as good as your inputs and the stated assumptions, so treat them as a sourced estimate and confirm on your invoice.",
      link: { href: "/sources", label: "See every price and rating with its source" },
    },
    {
      q: "Why should I trust a ‘switch models’ recommendation?",
      a: "We only suggest models rated at or above your quality bar for that task, with a big enough context window and the features the task needs. Each model’s level comes from its Artificial Analysis Intelligence Index, linked for every model; the few without a current score are marked as judgment calls, and are only picked for you if you choose “cheapest that works”.",
      link: { href: "/sources#tiers", label: "See the quality ratings" },
    },
    {
      q: "What if I’m already efficient?",
      a: "Then we say so. Under $50 a month in savings, you get an ‘already efficient’ result instead of invented savings.",
    },
    {
      q: "Who is Meterline and what’s the catch?",
      a: "Meterline runs a routing gateway that sends each request to the cheapest model meeting your bar, and sells committed-use capacity at a flat 20% off list. The free savings are yours with any provider; Meterline’s discount is always shown separately.",
    },
  ];
}
