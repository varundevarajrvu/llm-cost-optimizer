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

### Open items

- Tier placements are v0 judgment calls from provider model pages. Back them with benchmark links in MODEL_TIERS.md.
- Minimum cacheable length is unpublished for Mistral, DeepSeek, Groq, Together and Gemini Flash-Lite (TODO_VERIFY).
