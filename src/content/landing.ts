/** Landing copy. LANDING_COPY.md mirrors this file; change both together. */
export const COPY = {
  hero: {
    headline: "See what your LLM bill should actually be.",
    subheadline:
      "Describe your workload once. See which cheaper models meet your quality bar, and what caching and batch pricing would save.",
    primaryCta: "Calculate my savings",
    secondaryCta: "Describe it in plain English",
  },
  howItWorks: [
    {
      title: "Describe",
      body: "Type it in plain English or line by line: model, volume, prompt size, what it's for.",
    },
    {
      title: "See the breakdown",
      body: "Current spend, cheaper models that still meet your bar, and the levers you're not using, with the maths shown.",
    },
    {
      title: "Share or save",
      body: "Get a public link for your team (no emails or company names on it) or send the report to your inbox.",
    },
  ],
  socialProof: {
    label: "Mocked for this prototype: not real customers",
    quotes: [
      {
        quote:
          "We'd been on the same flagship model since launch. Two of our four jobs didn't need it.",
        who: "CTO, seed-stage support tooling company (mocked)",
      },
      {
        quote: "The caching line alone paid for the afternoon we spent switching it on.",
        who: "Founding engineer, Series A analytics startup (mocked)",
      },
    ],
  },
  faq: [
    {
      q: "Is my data stored?",
      a: "Your form stays in your browser until you ask for a share link or email. Then we store the workload numbers and the result so the link works. Your email and company are stored separately and never appear on the public report. Plain-English descriptions are sent to one AI model to turn them into fields, and are not stored.",
    },
    {
      q: "How accurate is this?",
      a: "The prices are exact: copied from each provider's pricing page on the date shown, with links. The savings are as accurate as your inputs and our stated assumptions (cache hit rate, how much traffic is easy enough to route, reasoning-token overhead). Every assumption is listed under 'How we calculated this'. Treat it as a well-sourced estimate, then confirm on your own invoices.",
    },
    {
      q: "Why should I trust a 'switch models' recommendation?",
      a: "We only suggest models rated at or above your quality bar for that specific task type, with a large enough context window and the features the task needs (tool calling, JSON output). Each rating links to its source. If a switch isn't safe for your quality bar, we don't suggest it.",
    },
    {
      q: "What if I'm already efficient?",
      a: "Then we say so. If we find less than $50 a month, you get an 'already efficient' result rather than invented savings, and you can ask us to tell you when prices drop for your stack.",
    },
    {
      q: "Who is Meterline and what's the catch?",
      a: "Meterline sells committed-use LLM capacity at a discount and runs a routing gateway. The free savings are yours to take with any provider. If your savings are large, we'll offer a call about Meterline's capacity pricing (a flat 20% off list); it's shown separately and never mixed into the headline number.",
    },
  ],
};
