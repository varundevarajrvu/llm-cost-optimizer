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
**Stuck on:** Zero customer conversations so far. The product is honest now, but I haven't heard from anyone who'd actually pay for it. (Written that afternoon; conversation 1 came in the same evening.)
**Tomorrow:** Book the 3 customer conversations, review the full diff and merge fix/review-2026-12-23 into main, then start the demo video with the new hero numbers.

## Day 5 — 2026-12-25

**Hours worked:** [Varun: …]
**Shipped today:**

- Wrote up customer conversation 1 and what it changed
- Hero numbers now come from the pricing data, so they can't drift from it
- Models with no benchmark score are listed but never picked, and "low risk" means at most 8 points lower
- Every suggested switch shows what it rests on and how to test it
- A privacy page saying what is kept and which services handle it
- One typeface, a plain-English guide and a line on what each section is for, after the voice notes in conversation 2
- Fixed the header running off phone screens; new README screenshots and a slot for the demo video link

**Learned:** A safety rule that only runs when both models have a benchmark score quietly lets unscored models through. Every rule needs a case for missing data.
**Stuck on:** Real feedback. Day 4's plan was three customer conversations; by tonight I have one short chat and 26 seconds of voice notes.
**Tomorrow:** Check the site against the assignment, put back anything missing, and turn the next feedback I get into changes.

## Day 6 — 2026-12-26

**Hours worked:** [Varun: …]
**Shipped today:**

- Replaced the whole site with one built around a savings plan you can check. It is a single commit, `4e746f9` (141 files, about 15,500 lines), made late on 25 December after the Day 5 entry: a deliberate change of direction, not a day's normal work. RETRO answer 2 says why
- After conversation 3: redone calls are charged on every model change, the cache hit rate is shown and editable, and test steps replay real traces
- The method page says what the estimate leaves out
- Checked the new site against the assignment and put back what the rebuild had dropped: the emailed report, the Meterline call offer, price-drop alerts, the FAQ and quotes labelled as mocked
- Committed capacity on its own line, routing apart from model changes, and the top three models for each workload
- Brought the docs in line with the site
- The plan leads with what you could save, and says why the cheapest model isn't always picked
- Two open models compared across five hosts, with cached and batch prices
- Speak your workload instead of typing it, in browsers that support it
- Share a report by email, WhatsApp, LinkedIn or X
- Restyled the plan and report: three headline figures, a darker Meterline panel, numbered steps with a side index, model cards with logos, and light motion
- Recorded the polish pass in the docs
- Customer conversations 2 and 3 written up from Francis's voice notes and Muhammad's email

**Learned:** Test in a real browser, not only in unit tests: the site's own Permissions-Policy header blocked the microphone, so voice input would have failed for every visitor. And a rebuild that drops what the brief asks for costs a day to put back.
**Stuck on:** The landing page with the 3D scene on scores 67–68 for performance on the machine I test on, which has no GPU, and I haven't measured it on a real phone. None of the three conversations was the 10–15 minute live call the brief asks for.
**Tomorrow:** Submit.
