# Architecture

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    U[Usage export<br/>Langfuse, Helicone, CSV] --> W
    W[Workload<br/>localStorage] --> E[Plan engine<br/>pure TypeScript]
    LB[Labs: trim, exact cache, GPU] --> E
    E --> V[Savings plan] --> X[PDF, CSV, JSON, LiteLLM]
  end
  subgraph "Next.js on Vercel"
    I["/api/intake"]
    P["/api/report"]
    LD["/api/lead, /api/alerts,<br/>/api/unsubscribe"]
    PR["/r/[id] page + OG image"]
    G[Guards: rate limit,<br/>spend cap, honeypot, Zod]
  end
  subgraph "Offline, by hand"
    B[benchmarks/*.py<br/>LLMLingua, LLMiser, GPTCache] --> J[JSON receipts in the repo]
  end
  J --> LB
  LLM[(Small LLM<br/>OpenAI-compatible)]
  DB[(Supabase Postgres<br/>RLS on, no policies)]
  M[Resend email]

  W -- plain English, optional --> I --> G
  I -- one call, strict JSON schema --> LLM
  V -- share, optional --> P -- recompute with same engine --> DB
  PR -- read, strip PII --> DB
  V -- email, call or price alert, optional --> LD -- lead or signup --> DB
  LD -- report or confirmation --> M
```

## Data flow: plain English to shared report

1. **Describe.** The user types a description (≤2,000 chars, enforced in the textarea and again on the server).
2. **Intake** (`/api/intake`): honeypot check → per-IP rate limit (5/min, 30/day) → identical-input cache → daily spend cap → one LLM call with a strict JSON schema and a 12 s timeout (if the provider is busy (429/5xx) or times out and `LLM_FALLBACK_*` is set, one retry on the backup provider; if every provider is busy the user sees "busy", never our own "rate limited") → every field re-validated with Zod (`src/intake/normalize.ts`). Bad fields get defaults marked _inferred_; unusable output returns a reason and the UI switches to the manual form with an inline notice.
3. **Review.** Extracted lines land in the form with "inferred" pills. Editing a field clears its pill. Nothing is calculated yet.
4. **Plan.** The browser validates each line with the shared Zod schema and builds the plan locally, so it works with AI off.
5. **Save/share** (`/api/report`): the server re-validates and **recomputes** everything with the same engine (a client can't store made-up numbers), assigns a random 12-character id, and stores `{lines, result, pricingVersion}`. No contact details are in this record.
6. **Public page** (`/r/[id]`): loads the report through an allow-list (`toPublicReport`), renders the saved scenarios, and serves a 1200×630 OG image with the savings figure.
7. **Email the report** (`/api/lead`, optional, after results): honeypot → 5 an hour per IP → Zod. The lead goes to its own table, linked to the report id, and the public page never reads it. A repeat submission that now asks for a call updates the first one. Resend sends the report; if it can't, the lead is still saved and the page shows the link.
8. **Price-drop signup** (`/api/alerts`, offered when no scenario saves $50 a month): stores the email and model names, and sends a confirmation with a signed one-click unsubscribe link. Nothing yet sends the alert itself when a price changes.

### Speaking a workload

The microphone beside the description box uses the browser's own Web Speech API (`src/lib/speech.ts`). Our server gets nothing while you speak and there is no extra cost: the words land in the text box, you edit them, and they go through the same button, character limit, rate limit and spend cap as typed text. Some browsers send the audio to their own speech service, Chrome included, and the privacy page says so. Where the API is missing the button isn't shown and its code isn't downloaded. The `Permissions-Policy` header allows the microphone for this site only.

## The cost engine

Pure functions in `src/engine/`, no I/O. Money is integer micro-dollars: `tokens × USD-per-1M` is exactly µ$, each traffic slice is rounded once, and everything after is integer maths.

**Lever order:**

1. **Model strategy**: keep, switch, or route; mutually exclusive, cheapest wins. It sets the base price everything else multiplies, so it goes first. A switch or route must be cheaper on its own, before caching or batch. Candidates are filtered by per-task quality tier, context window ≥ request size, required capabilities (tool calling for agentic, JSON for extraction) and not-legacy. Routing also requires the current model to meet the bar, because it keeps the hard requests.
2. **Prompt caching** on the chosen model(s), only on the repeated-prefix share of input. Writes happen once per TTL window (default 5 min), hits are capped at 90%, prefixes under the provider minimum get nothing, and opt-in caching is only switched on if it actually lowers the bill. Automatic caching (OpenAI, Gemini 4, DeepSeek, Groq, Together) is already in the user's current bill, so it's part of the baseline and never counted as a new saving.
3. **Batch** on the deferrable share of the already-cached cost. Where the provider says batch and cache discounts don't stack (Groq; Mistral assumed), each batched request pays the cheaper of the two.
   Each lever's saving is the drop from the previous stage, so the levers sum exactly to current minus optimised (tested).

### The savings plan

`src/engine/plan.ts` wraps the same pricing code with two levers the model comparison doesn't have, and always applies five in this order: response cache, shorter prompts, model, prefix caching, batch. Each stage reprices the whole bill, so savings can't be counted twice. Cache running costs are added back, calls that fail checks and are redone on today's model are charged on every switch and route, and a model whose recorded pass rate is below your requirement is rejected at any price. With the first two off, the plan matches the saved report's scenarios exactly (tested).

The model stage is shown as two rows, "Cheaper model" and "Routing", which sum to it. Meterline's committed capacity comes after the total: 20% (`COMMITTED_DISCOUNT`, an assumption) of what would still be paid for models, excluding cache hosting. It is never added to the saving (tested).

### Prices on other hosts

`src/data/endpoints.ts` holds prices from other hosts, and `src/lib/host-prices.ts` lines up two open models host by host. They are for comparison only and never enter a plan: we haven't reviewed each host's cache rules, quality or limits, and the same model can behave differently between them. The monthly figure reuses the engine's cost formula at plain input and output prices. A test fails if an engine file ever imports them.

## The landing scene

`src/components/scene/` is one three.js scene behind real HTML text. A still image paints first. After the page is idle it checks for hardware WebGL, and only then downloads three.js. The cloud is ray-marched into a small texture every other frame; grass and flowers are instanced. Pixel ratio is capped at 1.5, it stops when hidden or off screen, and everything is disposed on leaving. The stills in `public/scene/` are screenshots of the scene itself (`/?scene=force` renders it even in software).

## Why this stack

- **Next.js (App Router) on Vercel.** One codebase for the static landing page, API routes and dynamic OG images (`next/og`). The home page is fully prerendered; `/r/[id]` is a prerendered shell with the report streamed in.
- **TypeScript (strict) + Zod.** One schema validates the form, the LLM output and every API body, so all three agree on what a valid workload is.
- **Engine runs in the browser _and_ on the server.** Instant results with no round trip, and the server recomputes before saving so stored numbers can be trusted.
- **Supabase Postgres.** Free tier, SQL with RLS, and atomic Postgres functions for rate-limit counters and spend tracking, so no separate Redis is needed at this scale.
- **Plain fetch for the LLM.** One OpenAI-compatible call, no SDK, and the provider is swappable by env var.

## How LLM cost and latency are bounded

| Control         | Value                                            | Where                   |
| --------------- | ------------------------------------------------ | ----------------------- |
| Cheap model     | gpt-oss-20b on Groq: $0.17 in / $0.36 out per 1M | `LLM_MODEL`             |
| Max input       | 2,000 characters (client and server)             | `MAX_INTAKE_CHARS`      |
| Max output      | 2,000 tokens                                     | `src/intake/client.ts`  |
| Timeout         | 12 s, then manual form                           | `INTAKE_TIMEOUT_MS`     |
| Rate limit      | 5/min and 30/day per IP (hashed)                 | `src/server/guards.ts`  |
| Daily spend cap | `LLM_DAILY_SPEND_CAP_USD` (default $2)           | `llm_usage_daily` table |
| Identical input | served from an in-memory cache, no second call   | `/api/intake`           |
| Kill switch     | `AI_INTAKE_ENABLED=false`                        | env                     |

**When the cap is hit:** the intake route checks today's (UTC) estimated spend before each call. At or over the cap it returns `cap_reached`, the UI switches to the manual form with "Plain-English input has hit today's usage cap. Fill in the details below; the calculator works the same." Nothing else changes. The counter resets at 00:00 UTC. A second, hard cap should also be set in the LLM provider's dashboard as a backstop.

**Cost per intake call:** the system prompt (with the model catalog) plus the JSON schema measure about 1,900 tokens (≈7,450 characters ÷ 4), the description adds up to ~500, and the reply is ~600. That's ~2,400 × $0.17 + 600 × $0.36 per 1M ≈ **$0.0006 per call**. A $2 cap allows about 3,200 intakes a day.

## What changes at 10,000 reports a day

Assume half of users use plain English: 5,000 intake calls, 10,000 report writes, plus OG and report-page reads from shares.

- **LLM cost** ≈ 5,000 × $0.0006 ≈ **$3/day**, well within budget. Raise the cap, cache the system prompt (Groq caches automatically at 50% off), and move the identical-input cache from per-instance memory to Redis so it's shared.
- **Rate limits and caches → Upstash Redis.** Postgres counters work at this scale but are a write per request; Redis is cheaper and faster for counters and the intake cache.
- **Edge-cache public reports and OG images.** Reports never change after creation, so `/r/[id]` and its OG image can be cached at the CDN indefinitely (`use cache` with a remote cache handler, or a long `Cache-Control`). Share traffic then barely touches the database.
- **Database.** 10k rows/day is ~3.6M/year, fine for Postgres. Add a `created_at` index, a read replica for report reads if needed, and archive old reports to cold storage after a year.
- **Pricing data.** Keep it in code (versioned with each report). With weekly price checks, add a scheduled job that diffs provider pages and opens a PR instead of hand-editing.
- **Observability.** The intake already logs one JSON line per call (model, tokens, cost, latency, outcome). Ship logs to a drain, alert on spend-cap hits, intake failure rate > 5%, and p95 latency > 6 s.
- **Cost per report** at that scale: ~$0.0003 LLM (half of $0.0006) + negligible DB/compute, so **well under $0.01 per report** all-in on free or entry tiers.
