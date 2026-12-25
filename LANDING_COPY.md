# Landing copy

Used verbatim on the live landing page (source: `src/content/landing.ts`; change both together).

## Hero

**Headline (8 words):** See what your LLM bill should actually be.

**Subheadline (20 words):** Describe your workload once. See which cheaper models meet your quality bar, and what caching, batch and routing would save.

**Plain-words line:** In plain words: if your app pays to use AI models like Claude or ChatGPT, this shows how to pay less.

**Guide link:** New here? Read the 1-minute guide (/guide)

**Primary CTA:** Calculate my savings

**Secondary CTA:** Describe it in plain English (shown only when AI intake is on)

## Section help

One line under a heading, saying what the section is for.

- How it works: What you do, and what you get back.
- Calculator: Tell it what your app uses AI for. It works out what that costs today and what it could cost.
- Results: Three ways to pay less, safest first. Start with Safe.
- Line by line: Each job you entered, what to change and why. Tap a row for the detail.

## How it works

Steps adapt to what the deployment has switched on, so the page never advertises a feature a visitor can't use.

1. **Describe.** "Type it in plain English or line by line: model, volume, prompt size, what it's for." Without AI intake: "Add each workload line by line: model, volume, prompt size, what it's for."
2. **See the breakdown.** Current spend, cheaper models that still meet your bar, and the levers you're not using, with the maths shown.
3. **Share or save.** Get a public link for your team (no emails or company names on it) or send the report to your inbox. Without storage: **Check and act.** "Every recommendation links to the price and rating it's based on, so you can verify it and make the change yourself."

## Social proof

Real facts first (computed from the pricing data): 27 models priced · 7 providers · last price check 2026-12-24 · 100% of prices linked to their source.

Then, with the label shown on the page: **"Mocked for this prototype: not real customers"**

- "We'd been on the same flagship model since launch. Two of our four jobs didn't need it." — CTO, seed-stage support tooling company (mocked)
- "The caching line alone paid for the afternoon we spent switching it on." — Founding engineer, Series A analytics startup (mocked)

## FAQ

**Is my data stored?**
With sharing off: "No. Your form is saved only in your own browser, and the calculation runs there too." With sharing on: "Your form stays in your browser until you ask for a share link or email; then we store the workload and result, and keep your email separate from the public report. Line names are hidden on public links unless you choose to show them." When AI intake is on, it adds: "A plain-English description is sent to an AI model run on Groq to fill in the form; we don't save the text."

**How accurate is this?**
Prices are copied from each provider's own pricing page, dated and linked. Savings are as good as your inputs and the stated assumptions, so treat them as a sourced estimate and confirm on your invoice. _(Links to /sources.)_

**Why should I trust a "switch models" recommendation?**
We only suggest models rated at or above your quality bar for that task, with a big enough context window and the features the task needs. Each model's level comes from its Artificial Analysis Intelligence Index, linked for every model; the few without a current score are marked as judgment calls, and are only picked for you if you choose “cheapest that works”. _(Links to /sources#tiers.)_

**What if I'm already efficient?**
Then we say so. Under $50 a month in savings, you get an "already efficient" result instead of invented savings.

**Who is Meterline and what's the catch?**
Meterline runs a routing gateway that sends each request to the cheapest model meeting your bar, and sells committed-use capacity at a flat 20% off list. The free savings are yours with any provider; Meterline's discount is always shown separately.
