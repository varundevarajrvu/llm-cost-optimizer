# Landing copy

What the live landing page says (source: `src/app/page.tsx`, `src/content/landing.ts` and `src/components/scene/Hero.tsx`; change them together). Dollar figures come from the engine at build time.

## Hero

**Headline:** Run AI for less, without guessing.

**Subheadline:** See where your LLM bill goes, what would lower it, and how to check that quality holds. Free, with no login.

**Primary CTA:** Start optimizing

**Secondary link:** See an example plan

**Scenario switch:** Today · Keep my models · Same provider · Open to anything, each with its monthly bill and one line on what changes.

## Three facts

- **27 models:** to plan with, and 22 more prices to compare. Checked 24 Dec 2026
- **Adds up:** every saving is recalculated on what the last one left
- **Stays with you:** calculations, files and prompts are handled in your browser

## Every dollar has a line you can check

The example's waterfall, with its caption: "Example, per month at list prices. Model quality not tested."

## Measure first, then change things

- **Start from real usage.** Drop in a Langfuse or Helicone export. We group calls by feature and model, remove duplicates, and leave blanks where your data doesn’t say.
- **Cut the prompt, keep the rules.** LLMLingua-2 made six test prompts 35% shorter with every fact intact. It also turned “do not make something up” into “make something up” until we told it to keep every “not”.
- **Find out when a cache lies.** At a loose setting, GPTCache answered 31 of 50 test questions, 9 of them wrongly. A stricter one answered 13 and got them all right.

## Social proof (mocked)

**Heading:** What teams could say

**Label shown on the page:** Mocked for this prototype: not real customers

> “We’d been on the same flagship model since launch. Two of our four jobs didn’t need it.”
>
> CTO, seed-stage support tooling company (mocked)

> “The caching line alone paid for the afternoon we spent switching it on.”
>
> Founding engineer, Series A analytics startup (mocked)

## FAQ: Before you trust it

**Is my data stored?**

Not while you work: the form, imported files and every calculation stay in your browser. We store a workload only when you ask for a share link or an emailed report, with its names hidden unless you choose to show them. Your email is kept apart from the public page. If you use “Describe it”, the text goes to an AI model to fill in the form, and we don’t save it.

**How accurate is this?**

Every price is copied from the provider’s own page, dated and linked. The savings are only as good as the volumes and prompt lengths you enter, so treat them as a sourced estimate and confirm them on your invoice.

**Will a cheaper model be good enough?**

We can’t know that without your prompts. We only suggest models that meet the quality bar you set, rated from a public benchmark, and each suggestion comes with steps to test it. Enter your own pass rate and a model that misses your bar is dropped from the plan.

**What if my setup is already efficient?**

Then we say so. If nothing we can find saves $50 a month, you can leave it alone and ask to be told when a price drops for the models you use.

**Who is Meterline, and what’s the catch?**

Meterline sells committed model capacity, and this tool finds teams it could help. In the plan its discount is an assumed flat 20% off list price, on its own line, never mixed into your savings. Everything else in the plan works without it. Meterline is a fictional company from the assignment this site was built for.

## Left out on purpose

No customer logos and no real-looking testimonials. The email form and the Meterline offer come after the results, not here.
