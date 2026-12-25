# Tokenfloor

Tokenfloor tells an engineer or founder exactly how much their LLM API bill could drop. Describe your workload (in plain English or line by line) and get your current spend, the cheapest models that still meet your quality bar for each task, and the prompt-caching, batch and routing savings you're missing, all from published prices with the maths shown. Built for founding engineers and CTOs at seed to Series A startups whose LLM bill has started to matter, and as a lead-generation tool for "Meterline" (Credex Round 1).

**Live:** https://llm-cost-optimizer-tau.vercel.app · **[See an example report](https://llm-cost-optimizer-tau.vercel.app/r/demo)**

**Demo video:** [Watch the 3-minute walkthrough](VIDEO_URL)

| Landing: the example report plays the product film                                                                                | The result: current vs optimised spend                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Tokenfloor landing page with the example report card](docs/screenshots/landing.jpg)                                             | ![Results summary for the example workload: today's cost, then the safe, low-risk and needs-testing savings](docs/screenshots/results-summary.jpg) |
| **Where the savings come from, lever by lever**                                                                                   | **A shared report (the built-in example): no email or company**                                                                                    |
| ![Waterfall chart: cheaper model, caching and batch savings, with Meterline shown separately](docs/screenshots/savings-chart.jpg) | ![Public report page with the workload table and a "Check your own LLM bill" button](docs/screenshots/shared-report.jpg)                           |

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: everything below works without it
npm run dev                  # http://localhost:3000
npm test                     # 64 tests, no API keys needed
npm run lint && npm run typecheck
npm run gen:docs             # regenerate PRICING_SOURCES.md and MODEL_TIERS.md from the data
npm run check-docs           # required docs present (add -- --strict before submitting)
```

Without any env vars the calculator works fully: AI intake is off and reports/leads use an in-memory store in development. In production, sharing and email switch on when Supabase and Resend are configured.

### Environment variables

| Variable                                                              | Needed for                             | Notes                                                                                                           |
| --------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                                | share links, emails, OG images         | e.g. `https://llm-cost-optimizer-tau.vercel.app`                                                                |
| `AI_INTAKE_ENABLED`                                                   | plain-English input                    | `true` to enable; also needs `LLM_API_KEY`                                                                      |
| `LLM_API_KEY`                                                         | plain-English input                    | any OpenAI-compatible provider                                                                                  |
| `LLM_BASE_URL`, `LLM_MODEL`                                           | plain-English input                    | default Groq + `openai/gpt-oss-20b`                                                                             |
| `LLM_FALLBACK_BASE_URL`, `LLM_FALLBACK_API_KEY`, `LLM_FALLBACK_MODEL` | optional                               | backup provider for plain-English input, tried once if the main one is busy or times out; all three must be set |
| `LLM_DAILY_SPEND_CAP_USD`                                             | spend cap                              | default `2`                                                                                                     |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                           | reports, leads, alerts, rate limits    | server-side only; run `supabase/migrations/0001_init.sql` once                                                  |
| `RESEND_API_KEY`, `EMAIL_FROM`                                        | emailing the report link               | this deployment uses Resend's test sender, which only delivers to the account owner; see below                  |
| `RATE_LIMIT_SALT`                                                     | hashing IPs, signing unsubscribe links | any random string; `UNSUBSCRIBE_SECRET` (optional) signs unsubscribe links separately                           |

### Email delivery (a known limit of this deployment)

Report emails go through Resend's test sender (`onboarding@resend.dev`), because this prototype has no verified sending domain. Resend only delivers that sender's mail to the account owner, so an email entered by anyone else is **saved, but not emailed**. The form says so plainly and points to the report's share link, which is on screen next to it. Switching to real delivery needs no code change: verify a domain in Resend and set `EMAIL_FROM` to an address on it. To check delivery by hand: `npm run test:email -- you@example.com` (sends the /r/demo report; needs `RESEND_API_KEY` and `EMAIL_FROM`). Price-drop signups get a confirmation with a signed one-click unsubscribe link (`/api/unsubscribe`).

### Deploy

Push to `main`: Vercel builds and deploys automatically (the GitHub repo is connected). Set the env vars above in the Vercel project. The home page is prerendered at build time, so changing `AI_INTAKE_ENABLED` or Supabase settings needs a redeploy.

## Where things live

- `src/data/pricing.ts`: every price, with source URL and checked date (single source of truth)
- `src/data/tiers.ts`: quality tier per model per task type
- `src/data/assumptions.ts`: every non-price number the engine uses, with the reason
- `src/engine/`: pure, deterministic cost engine (no I/O, no AI)
- `src/intake/`: the one LLM call (prompt, schema, validation, fallback)
- `src/server/`: storage, rate limits, spend cap, email, report ids
- `supabase/migrations/`: database schema with row level security

## Decisions

1. **The LLM only reads the description; deterministic code does all the maths.** An LLM could "recommend" models, but its numbers wouldn't be reproducible or testable, and a FinOps tool lives or dies on users believing the numbers. So the model fills form fields (strict JSON, re-validated with Zod), the user checks them, and pure TypeScript calculates. The tool works fully with AI switched off.
2. **Model strategies are mutually exclusive, and levers are attributed marginally in a fixed order.** Switch vs route vs keep are compared and only one wins; then caching, then batch, then Meterline's 20%. Each lever's saving is the drop from the previous stage. That gives slightly smaller numbers than adding up each lever's best case, but they sum exactly to the real total and caching is never claimed on a model we told you to stop using.
3. **Automatic caching is part of today's bill, not a new saving.** OpenAI, Gemini 4, DeepSeek, Groq and Together cache repeated prefixes without code changes, so users on those providers already get it. Counting it as "savings" would inflate the headline. Only opt-in caching (Anthropic, Mistral, Gemini explicit) appears as a caching lever.
4. **When a provider's rules are unclear, assume the less flattering case.** Peak (not off-peak) DeepSeek prices; batch and cache don't stack unless the provider says they do; cache hits capped at 90%; reasoning models get 1.5x output tokens when we suggest them; Gemini 4's January 2027 cache-write charge is already applied. Under-promising is better for a lead-gen tool: a user who saves more than we said becomes a fan.
5. **No sharing rather than broken sharing.** On serverless, an in-memory store would "save" a report on one instance and 404 on the next. If Supabase isn't configured in production, the share and email blocks say so plainly instead of handing out links that break. The server also recomputes every report from the inputs, so a stored report can't carry made-up numbers.

## Accessibility

Labels on every input, keyboard-navigable line editor and tabs (arrow keys), visible focus rings, `aria-live` results, a table alternative for the chart, semantic headings, and `prefers-reduced-motion` respected everywhere. Lighthouse mobile: **Accessibility 100**, SEO 100 (live site, 21 Dec). Performance **85** (local production build, median of 3, 23 Dec), up from 68 after the calculator stopped hydrating at page load: Total Blocking Time 814 → 248 ms. Details in DEVLOG.
