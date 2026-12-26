# Build log

## Day 1 — 2026-12-21

**Hours worked:** 6
**Shipped today:**

- Next.js + TypeScript project with CI (lint, typecheck, tests), and a pricing catalog of 23 models from 7 providers, each price linked to its source page
- Cost engine: today's cost, caching, batch and long-context pricing; keep, switch or route per line, with savings by lever that add up exactly (tested)
- Plain-English intake with a schema-checked AI reply and a fallback to the form; Supabase tables, per-IP rate limits and a daily AI spend cap
- Calculator, results with a waterfall chart, and shareable report pages with preview images; deployed to Vercel
- Worked through two outside audits: fixed "40k" and "2 lakh" being misread, added a sources page and a 5% minimum before suggesting a model change, then the new design and the product film

**Learned:** A calculator is only trustworthy if every number shows where it came from. The audit caught our FAQ promising source links that didn't exist yet, and the count field quietly read "40k" as 40.
**Stuck on:** Vercel deploys hung with no logs. The cause was commits made under an email that isn't linked to my GitHub account; switching to my RVU email fixed it.
**Tomorrow:** Recolour the product films for the new palette, set up Supabase, Groq and Resend in production, and draft the business docs.

## Day 2 — 2026-12-22

**Hours worked:** 5
**Shipped today:**

- Recoloured the product films to the new palette
- Drafted GTM, unit economics and metrics docs, plus a first RETRO draft
- Users can set their own routing share per line; reports warn when prices are old; model tiers now backed by Artificial Analysis scores
- Switched on Supabase, Groq and Resend in production and tested every flow live; fixed two email bugs found while testing
- "Open report page" link and a more prominent Meterline offer; README screenshots

**Learned:** Correct isn't the same as useful: the engine was suggesting a model switch to save 1%, so a change now has to save at least 5%. Also, Resend's free test sender only emails your own address.
**Stuck on:** Whether to buy a domain so report emails reach other people. I skipped it for now and documented the limit in the README.
**Tomorrow:** Work through the next outside QA review and message people for customer interviews.

## Day 3 — 2026-12-23

**Hours worked:** 6
**Shipped today:**

- Volumes like "200k a night" are now converted in code, after the AI gave 200,000 and 6,000,000 for the same kind of sentence
- Calculate says what's blocking it; a failed plain-English parse no longer leaves old lines on screen
- `/r/demo` example report; shared report pages cleaned up; repo made public
- Report email with advice per line and the link on screen if it can't send; price-drop confirmations with one-click unsubscribe
- Mobile pass (360–414px), a fix for the intake prompt contradicting itself, and a CI check that the pricing docs cover every model

**Learned:** Don't let an LLM do arithmetic. The same kind of sentence came back 30× apart, so the per-night conversion now happens in code.
**Stuck on:** Groq's free tier only allows a few AI requests a minute, so a burst of testers can hit the fallback message. Not fixed yet.
**Tomorrow:** Customer calls, one change based on what they say, and the demo video.

## Day 4 — 2026-12-24

**Hours worked:** 6
**Shipped today:**

- Model-switch advice now backed by benchmark scores: no switch more than 8 Intelligence Index points down, preview models never picked
- Three answers per line (Safe, Low risk, Needs testing) instead of one risky pick
- 24 Dec price check: added Claude Opus 5.6, Sonnet 5.6, Mythos 5.2 and Haiku 4.5; Mistral 5 marked preview; DeepSeek off-peak pricing
- A dated price-change log on /sources, and CI fails once any price is over 30 days old
- Backup AI provider for plain-English input, and an honest "busy" message instead of blaming the user
- Each guessed field now says what was assumed
- RETRO Q3 rewritten around the real intake failure

**Learned:** Cost advice is only as good as the benchmark behind it. A cheaper model that drops 15 points on coding isn't a saving, it's a bug report waiting to happen.
**Stuck on:** Zero customer conversations so far. The product is honest now, but I haven't heard from anyone who'd actually pay for it.
**Tomorrow:** Book the 3 customer conversations, review the full diff and merge fix/review-2026-12-23 into main, then start the demo video with the new hero numbers.

## Day 5 — 2026-12-25

**Hours worked:** [Varun: …]
**Shipped today:**

- docs(customers): conversation 1, quoted verbatim, and what it changed
- fix(landing): hero numbers match today's prices, one source of truth
- fix(ui): keep the header inside a phone screen
- docs(readme): demo video link
- fix(engine): don't auto-pick unscored models, and keep 'low risk' within 8 points
- feat(results): show what each switch rests on, and how to test it
- feat(privacy): a page saying what is kept and which services handle it
- docs(readme): retake the screenshots
- style: one typeface across the site
- feat(onboarding): a plain-English guide and one line saying what each section is for
- docs(customers): conversation 2, from voice notes

**Learned:** [Varun: …]
**Stuck on:** [Varun: …]
**Tomorrow:** [Varun: …]

## Day 6 — 2026-12-26

**Hours worked:** [Varun: …]
**Shipped today:**

- feat: rebuild the site around a savings plan you can check (committed late on 25 Dec, after the Day 5 entry)
- feat(plan): charge redone calls on every model change and show the break-even redo rate
- feat(cache): show the hit rate behind every caching saving and let users enter their own
- feat(plan): test steps that replay real traces and check schema pass rates
- docs(methodology): what the estimate leaves out, and a data-location note on provider switches
- docs(customers): conversation 3 and what it changed
- docs(customers): say what replaced the features the rebuild removed
- docs: match the docs to the rebuilt site

**Learned:** [Varun: …]
**Stuck on:** [Varun: …]
**Tomorrow:** Submit.
