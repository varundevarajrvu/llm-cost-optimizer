# Dev log

Running technical notes: decisions, commands, CI status. BUILD_LOG.md is the daily human summary.

## 2026-12-21

### Setup

- `create-next-app` gave Next.js 16.5, React 19.3, strict TypeScript, Tailwind 4 and ESLint 10. Added Vitest 5, Prettier, Zod 4 and tsx.
- Vitest 5 needs `@types/node` ^22 or >=24, but the scaffold pinned ^20, so `npm i -D vitest` failed with ERESOLVE. Bumped `@types/node` to ^24 (matches Node 24 in CI) instead of using `--force`.
- This Windows machine has `core.autocrlf=true`, which would make `prettier --check` fail locally on CRLF files. Added `.gitattributes` with `eol=lf`.
- CI (`.github/workflows/ci.yml`) runs lint, prettier check, `tsc --noEmit`, vitest and `check-docs` on every push and PR to main. It needs no secrets.

### Pricing research

All prices come from official pages, read as raw markdown/HTML on 2026-12-21. See PRICING_SOURCES.md.

- Several providers publish machine-readable docs (`.md` or `llms.txt`). These beat scraping JS-rendered pricing pages. Groq's and Mistral's marketing pricing pages have no prices in the HTML; their docs do.
- Gemini 3.8 Flash doubles in price on 2027-01-01, and Gemini 4 starts charging 1.25x for cache writes on 2027-01-12. Reports project spend forward, so the engine already uses the 2027 cache-write price for Gemini 4. Gemini 3.8 Flash is left out of the catalog because from January it costs the same as Gemini Hydrogen.
- DeepSeek has only two API models, with peak/off-peak pricing (off-peak is half). We use peak prices and mention off-peak.
- Groq: Llama models are now "Contact sales"; only gpt-oss is self-serve. Groq states that batch does NOT stack with caching.
- Together's batch discount covers two audio models only, so batch is "not available" for its LLMs.
- Mistral doesn't say whether batch and caching stack, so we assume they don't (conservative).

### Engine decisions

- Money is integer micro-dollars: `tokens × USD-per-1M` is exactly µ$. Each traffic slice is rounded once and everything after is integer maths, so lever savings sum exactly to the total.
- The engine takes a `Catalog` parameter. Tests use a round-number fixture catalog, so price updates don't break the maths tests.
- Automatic caching (OpenAI, Gemini 4, DeepSeek, Groq, Together) is already in the user's current bill. It is part of the baseline and never shown as a new saving. Only opt-in caching (Anthropic, Mistral, Gemini explicit caching) counts as a caching lever.
- A switch or route must be cheaper _before_ caching and batch. Otherwise the model lever could go negative and the chart would mislead.
- Reasoning overhead (1.5x output tokens) applies only to candidate models that think by default, never to the user's current model, whose numbers already include it.

### App build (same day)

- **Next 16 has Cache Components on by default.** `export const dynamic = "force-dynamic"` is a build error now. The home page is prerendered (env flags are fixed per deployment); `/r/[id]` awaits `params` inside `<Suspense>` so it gets a static shell with the report streamed in.
- Next flagged `Date.now()` during prerender: `defaultLine()` minted an id even when one was passed in. Fixed by only generating ids when none is given.
- The browser console also showed hydration warnings caused by a Chrome extension injecting `bis_skin_checked` attributes, not by our code. Worth remembering when reading console output.
- **CI caught what local didn't:** `tsc` failed on a clean checkout because `LayoutProps` is generated into `.next/` by `next typegen`. `typecheck` now runs `next typegen && tsc --noEmit`.
- **Routing bug found by sweeping every catalog model through the engine:** routing kept the current model for "hard" requests even when that model failed the quality bar (gpt-oss-20b on agentic work). Fixed with a regression test.
- **Landing example mislabelled:** the "Routing" lever card silently fell back to switch numbers. With today's tiers a full switch usually beats routing, so the example now uses a line already on a cheap mid-tier model, where routing genuinely wins.
- A check command piped through `tail` hid ESLint's exit code, so a commit ran despite lint errors. The errors were in a file not yet committed, but check commands are no longer piped.
- Supabase, Resend and the LLM key aren't configured yet. The production deploy runs with AI off and says sharing is unavailable rather than handing out links that would 404.
- Deployed to Vercel (`llm-cost-optimizer-tau.vercel.app`), GitHub repo connected so pushes to `main` deploy.

### Product film (evening)

- Three Gemini-generated films (hero 8 s, story 35 s 16:9, story 22 s 9:16) went into the site: the hero loop behind the live report card, a pinned section that scrubs the 35 s film with scroll (vertical cut on phones), and per-lever loops on the lever cards.
- Scrubbing needs dense keyframes: re-encoded with `-g 6` (a keyframe every 0.2 s). The 16:9 story is 1.9 MB, the 9:16 1.2 MB.
- Scene boundaries were measured by sampling the film's own captions every 0.25 s. The 3D scene changes about 0.5 s after its caption, so the batch and routing clips start 0.6 s later than the caption change.
- Checked the numbers in the films against the engine: $1,058 → $29/mo and $12,342/yr match. The vertical film counts up through $902 to $1,058 (it looked wrong in a single frame). The films show a routing drop that the real example doesn't have, so the page labels lever sizes as illustrative.
- The calculator's mobile action bar was fixed on screen everywhere; now it only shows while the form is visible.
- **Performance, measured honestly:** Lighthouse Performance dropped from 85 (earlier today) to 66, but a same-session A/B shows most of that is this laptop being slower tonight (Lighthouse warned about CPU). The pre-video commit scores 66 / TBT 3,620 ms now; with the film it's 66 / TBT 4,310 ms; removing only the story section changes nothing (4,400 ms). The film work costs about +0.7 s TBT under 4x throttling. Needs re-measuring on a quiet machine and the planned hydration work.

### Open items

- Tier placements are v0 judgment calls from provider model pages. Back them with benchmark links in MODEL_TIERS.md.
- Minimum cacheable length is unpublished for Mistral, DeepSeek, Groq, Together and Gemini Flash-Lite (TODO_VERIFY).
- Configure Supabase (run `supabase/migrations/0001_init.sql`), an LLM key, and Resend with a verified domain; then test the full flow on the live URL.
- Lighthouse on the local production build: Accessibility 100, Best Practices 100, SEO 100, Performance 85. FCP/LCP 0.9 s, CLS 0.004, but TBT 590 ms and ~82 KiB of unused JS. Likely causes: Zod and the whole engine and catalog hydrate with the calculator, plus Motion. Next step: lazy-load the results half of the calculator and check whether `zod/mini` is enough on the client.
- Vercel: the first CLI deploy built in 41 s; the next three sat in UNKNOWN with no logs and Vercel's status page showed no incident. Cause: commits were authored with an email that isn't on the GitHub account, so GitHub couldn't link them to a user (`author_login: null`), and Vercel's Hobby plan wouldn't deploy them from the private repo. Switched the repo to the RVU email (the one verified on GitHub) and rewrote the 23 commits' author email only: dates and messages are unchanged (diffed before and after). The next push deployed in under a minute.
- Screenshots and demo video for the README.
