# Landing copy

What the live landing page says (source: `src/app/page.tsx` and `src/components/scene/Hero.tsx`; change them together). Dollar figures come from the engine at build time.

## Hero

**Headline:** Run AI for less, without guessing.

**Subheadline:** See where your LLM bill goes, what would lower it, and how to check that quality holds. Free, with no login.

**Primary CTA:** Start optimizing

**Secondary link:** See an example plan

**Scenario switch:** Today · Keep my models · Same provider · Open to anything, each with its monthly bill and one line on what changes.

## Three facts

- **27 models:** priced from each provider’s own page, last on 24 Dec 2026
- **Adds up:** every saving is recalculated on what the last one left
- **Stays with you:** calculations, files and prompts are handled in your browser

## Every dollar has a line you can check

The example's waterfall, with its caption: "Example, per month at list prices. Model quality not tested."

## Measure first, then change things

- **Start from real usage.** Drop in a Langfuse or Helicone export. We group calls by feature and model, remove duplicates, and leave blanks where your data doesn’t say.
- **Cut the prompt, keep the rules.** LLMLingua-2 made six test prompts 35% shorter with every fact intact. It also turned “do not make something up” into “make something up” until we told it to keep every “not”.
- **Find out when a cache lies.** At a loose setting, GPTCache answered 31 of 50 test questions, 9 of them wrongly. A stricter one answered 13 and got them all right.

## Left out on purpose

No testimonials (the old ones were mocked), no customer logos, no partner pitch, no email capture.
