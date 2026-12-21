# Landing copy

Used verbatim on the live landing page (source: `src/content/landing.ts`; change both together).

## Hero

**Headline (8 words):** See what your LLM bill should actually be.

**Subheadline (20 words):** Describe your workload once. See which cheaper models meet your quality bar, and what caching, batch and routing would save.

**Primary CTA:** Calculate my savings

**Secondary CTA:** Describe it in plain English (shown only when AI intake is on)

## How it works

1. **Describe.** Type it in plain English or line by line: model, volume, prompt size, what it's for.
2. **See the breakdown.** Current spend, cheaper models that still meet your bar, and the levers you're not using, with the maths shown.
3. **Share or save.** Get a public link for your team (no emails or company names on it) or send the report to your inbox.

## Social proof

> Label shown on the page: **"Mocked for this prototype: not real customers"**

- "We'd been on the same flagship model since launch. Two of our four jobs didn't need it." — CTO, seed-stage support tooling company (mocked)
- "The caching line alone paid for the afternoon we spent switching it on." — Founding engineer, Series A analytics startup (mocked)

## FAQ

**Is my data stored?**
Your form stays in your browser until you ask for a share link or email. Then we store the workload numbers and the result so the link works. Your email and company are stored separately and never appear on the public report. Plain-English descriptions are sent to one AI model to turn them into fields, and are not stored.

**How accurate is this?**
The prices are exact: copied from each provider's pricing page on the date shown, with links. The savings are as accurate as your inputs and our stated assumptions (cache hit rate, how much traffic is easy enough to route, reasoning-token overhead). Every assumption is listed under "How we calculated this". Treat it as a well-sourced estimate, then confirm on your own invoices.

**Why should I trust a "switch models" recommendation?**
We only suggest models rated at or above your quality bar for that specific task type, with a large enough context window and the features the task needs (tool calling, JSON output). Each rating links to its source. If a switch isn't safe for your quality bar, we don't suggest it.

**What if I'm already efficient?**
Then we say so. If we find less than $50 a month, you get an "already efficient" result rather than invented savings, and you can ask us to tell you when prices drop for your stack.

**Who is Meterline and what's the catch?**
Meterline sells committed-use LLM capacity at a discount and runs a routing gateway. The free savings are yours to take with any provider. If your savings are large, we'll offer a call about Meterline's capacity pricing (a flat 20% off list); it's shown separately and never mixed into the headline number.
