# Tokenfloor

A free, no-login LLM cost optimizer. Enter your workload or import a Langfuse or Helicone export, and get a ranked savings plan with the formula, risk, quality test and code for every change. All the maths runs in your browser, on prices copied from each provider's own page.

**Live:** https://llm-cost-optimizer-tau.vercel.app · **[See an example report](https://llm-cost-optimizer-tau.vercel.app/r/demo)**

**Demo video:** [Watch the 3-minute walkthrough](https://llm-cost-optimizer-tau.vercel.app/demo.mp4)

![Landing page: a cloud over a golden hill and a small train, with the headline "Run AI for less, without guessing."](docs/screenshots/landing.jpg)

The cloud's volume is the monthly bill and the train drops wagons as it falls, using the engine's own numbers.

| Savings plan                                                                                | Response cache lab                                                                           |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![Savings plan: three scenarios, ranked actions and a waterfall](docs/screenshots/plan.jpg) | ![GPTCache results: right and wrong answers at seven thresholds](docs/screenshots/cache.jpg) |
| **Import**                                                                                  | **Models**                                                                                   |
| ![A Langfuse export grouped into three workloads](docs/screenshots/import.jpg)              | ![Four models compared by what the workload would cost](docs/screenshots/models.jpg)         |

## What it does

- **Workload:** type it, describe it (when AI intake is on), say it out loud where the browser can turn speech into text, or import Langfuse, Helicone or plain CSV/JSON. Files are read in the browser.
- **Savings plan:** response cache, shorter prompts, a cheaper model or routing, prefix caching and batch, applied in that order and recalculated each time. The total is followed by what Meterline's committed capacity would make it. Export as PDF, CSV, JSON or a LiteLLM config.
- **Top three models** for each workload, with price, quality tier and trade-offs.
- **After the results:** email yourself the report. Above $1,000 a month of savings there's an offer of a Meterline call; under $50 it says you're already lean and offers price-drop alerts.
- **Labs:** prompt trimming with a line-by-line diff, exact-repeat counting, and a GPU break-even. Each sits next to a recorded run of the real tool.
- **Models:** 51 prices, sorted by your workload, each with its source and date: the 27 models a plan can use, plus 24 endpoints from other hosts for comparison only.
- **Host prices:** GPT-OSS 120B on three hosts and GLM 5.3 on four, side by side, with cached and batch prices and what your workload would cost on each.
- **Sharing:** copy a link, or send it by email, WhatsApp, LinkedIn or X, or through your device's own share menu.

| Tool      | How it's used                                                                               |
| --------- | ------------------------------------------------------------------------------------------- |
| LLMLingua | Run offline on six prompts at five settings; every output is on the site                    |
| LLMiser   | Run offline on one document in three formats (GPL-3.0, so none of its code is included)     |
| GPTCache  | Run offline on 50 labelled questions at seven thresholds; every hit and miss is on the site |
| Langfuse  | Observation exports import in the browser                                                   |
| Helicone  | Request exports import in the browser                                                       |

The runs are reproducible: see [benchmarks/README.md](benchmarks/README.md).

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: everything below works without it
npm run dev                  # http://localhost:3000
npm test                     # unit tests, no API keys needed
npm run lint && npm run typecheck
npm run gen:docs             # regenerate PRICING_SOURCES.md and MODEL_TIERS.md from the data
npm run build && npm start   # then, in another terminal:
node scripts/check-browser.mjs  # flows, four widths, keyboard, no WebGL (needs Playwright)
npm run check-docs           # required docs present (add -- --strict before submitting)
```

Without any env vars everything works except “Describe it”, share links and the email forms. In development, those use an in-memory store and no email is sent; in production they need Supabase, and the forms are hidden without it.

### Environment variables

| Variable                                                              | Needed for                                       | Notes                                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                                | share links, emails, OG images                   | e.g. `https://llm-cost-optimizer-tau.vercel.app`                                                                |
| `AI_INTAKE_ENABLED`                                                   | plain-English input                              | `true` to enable; also needs `LLM_API_KEY`                                                                      |
| `LLM_API_KEY`                                                         | plain-English input                              | any OpenAI-compatible provider                                                                                  |
| `LLM_BASE_URL`, `LLM_MODEL`                                           | plain-English input                              | default Groq + `openai/gpt-oss-20b`                                                                             |
| `LLM_FALLBACK_BASE_URL`, `LLM_FALLBACK_API_KEY`, `LLM_FALLBACK_MODEL` | optional                                         | backup provider for plain-English input, tried once if the main one is busy or times out; all three must be set |
| `LLM_DAILY_SPEND_CAP_USD`                                             | spend cap                                        | default `2`                                                                                                     |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                           | share links, email forms, rate limits, spend cap | server-side only; run `supabase/migrations/0001_init.sql` once                                                  |
| `RESEND_API_KEY`, `EMAIL_FROM`                                        | emailed reports, alert confirmations             | without them the lead is still saved and the page shows the report link; see below                              |
| `RATE_LIMIT_SALT`                                                     | hashing IPs, signing unsubscribe links           | any random string; `UNSUBSCRIBE_SECRET` (optional) signs unsubscribe links separately                           |

### Email

The form appears only after results. Email is required; company, role and monthly spend are optional. `/api/lead` stores it in Supabase and sends the report through Resend. `/api/alerts` stores a price-drop signup and confirms it with a one-click unsubscribe link.

- **Abuse protection:** a hidden honeypot field, five submissions an hour per IP, and validation on the server.
- **Test sender:** until a domain is verified in Resend, its shared sender delivers only to the account owner. Anyone else sees “Saved” with the report link on screen instead.
- **Price drops:** signups are stored and confirmed. Sending the alert when a price changes is a manual step, not automated.
- **Meterline is fictional** (it comes from the assignment), so call requests go to this project's author, and the page says so.

### Deploy

Push to `main`: Vercel builds and deploys automatically (the GitHub repo is connected). Set the env vars above in the Vercel project. The pages are prerendered at build time, so changing `AI_INTAKE_ENABLED` or Supabase settings needs a redeploy.

## Where things live

- `src/data/pricing.ts`: every price, with source URL and checked date (single source of truth)
- `src/data/tiers.ts`: quality tier per model per task type
- `src/data/assumptions.ts`: every non-price number the engine uses, with the reason
- `src/data/endpoints.ts`: Groq, Fireworks, Together, DeepInfra and Hyperbolic prices, for comparison only
- `src/engine/`: pure, deterministic cost engine (no I/O, no AI); `plan.ts` builds the savings plan
- `src/lib/`: usage import, prompt trimming, exact-repeat cache, actions, exports
- `src/components/scene/`: the three.js landing scene and its still-image fallback
- `benchmarks/`: the offline LLMLingua, LLMiser and GPTCache runs
- `src/intake/`: the one LLM call (prompt, schema, validation, fallback)
- `src/server/`: storage, rate limits, spend cap, email, report ids
- `supabase/migrations/`: database schema with row level security

## Decisions

1. **The LLM only reads the description; deterministic code does all the maths.** An LLM could "recommend" models, but its numbers wouldn't be reproducible or testable, and a FinOps tool lives or dies on users believing the numbers. So the model fills form fields (strict JSON, re-validated with Zod), the user checks them, and pure TypeScript calculates. The tool works fully with AI switched off.
2. **Model strategies are mutually exclusive, and levers are attributed marginally in a fixed order.** Switch vs route vs keep are compared and only one wins; then caching, then batch. Each lever's saving is the drop from the previous stage. That gives slightly smaller numbers than adding up each lever's best case, but they sum exactly to the real total and caching is never claimed on a model we told you to stop using.
3. **Automatic caching is part of today's bill, not a new saving.** OpenAI, Gemini 4, DeepSeek, Groq and Together cache repeated prefixes without code changes, so users on those providers already get it. Counting it as "savings" would inflate the headline. Only opt-in caching (Anthropic, Mistral, Gemini explicit) appears as a caching lever.
4. **When a provider's rules are unclear, assume the less flattering case.** Peak (not off-peak) DeepSeek prices; batch and cache don't stack unless the provider says they do; cache hits capped at 90%; reasoning models get 1.5x output tokens when we suggest them; Gemini 4's January 2027 cache-write charge is already applied. A user who saves more than we said becomes a fan.
5. **No sharing rather than broken sharing.** On serverless, an in-memory store would "save" a report on one instance and 404 on the next. If Supabase isn't configured in production, the share button is hidden instead of handing out links that break. The server also recomputes every report from the inputs, so a stored report can't carry made-up numbers.

6. **Heavy tools run offline.** LLMLingua and GPTCache need Python and model weights. The site shows their recorded output, dated and labelled, instead of pretending to run them on your visit.

## Accessibility and performance

Every control has a label and works from the keyboard, charts carry their values as text, and nothing scrolls sideways from 360 px up. The scene is decoration: it has a pause button, stops when off screen, and is replaced by a still image with reduced motion, data saver, no WebGL or software rendering.

Largest Contentful Paint and layout shift, local production build, headless Chromium, median of 3 (25 December):

| Page                    | Desktop LCP | Slow phone LCP (4x CPU, 1.6 Mbps, 150 ms) | Layout shift |
| ----------------------- | ----------- | ----------------------------------------- | ------------ |
| Landing                 | 0.6 s       | 0.8 s                                     | 0.001        |
| Optimize, with a sample | 0.3 s       | 2.9 s (target is 2.5 s)                   | 0            |
| Models                  | 0.1 s       | 0.8 s                                     | 0            |

These are lab numbers from one machine, not field data. The scene's frame rate hasn't been measured on a real GPU or phone.

## Icons

The WhatsApp, LinkedIn, X and provider logos are single paths copied from [Simple Icons](https://simpleicons.org) (CC0) into `src/content/brand-icons.ts`, so the package isn't installed.

## Limits

- Savings are estimates at list prices, and no answer quality is tested. The plan says so on every model change.
- Voice input depends on the browser. The automated tests use a stand-in recogniser. With a real microphone it has been checked by hand on one laptop and one phone.
- Models outside the catalog can't be planned. The comparison-only endpoints never enter a plan.
- A share link shows the standard scenarios, not your switches or test results.
- Benchmark workloads and sample exports are small and made up.

Not modelled:

- Image and OCR tokens worked out from a page count. Include them in your input tokens.
- A multi-step workflow as one unit. Enter its steps as separate calls.
- Embeddings and vector search.
- Human review time.
- Discounts you have negotiated with a provider. Meterline's committed capacity is modelled, as an assumed flat 20% off list on its own line.

## Credits

Flower and tree images are rendered from [Poly Haven](https://polyhaven.com) models (CC0): Gazania, Ursinia, Empodium and Jacaranda. The moon is from [NASA's Scientific Visualization Studio](https://svs.gsfc.nasa.gov).
