# LLM Cost Optimizer (working title)

A free tool that tells an engineer or founder exactly how much their LLM API bill could drop. Describe your workload and see current vs optimised monthly spend, which cheaper models still meet your quality bar, and which pricing levers (prompt caching, batch, routing) you're leaving on the table. Built as the Credex Round 1 take-home for "Meterline".

> Status (Day 1, 2026-12-21): the deterministic cost engine, pricing catalog and tests are in. The UI, AI intake, sharing and deploy land on Days 2–3. Screenshots, the demo video and the live URL will be added here.

## Quick start

```bash
npm install
npm run dev               # http://localhost:3000
npm test                  # engine tests (no API keys needed)
npm run lint && npm run typecheck
npm run gen:pricing-doc   # regenerate PRICING_SOURCES.md from src/data/pricing.ts
npm run check-docs        # required docs present (add -- --strict before submitting)
```

Environment variables: see `.env.example`. None are needed to run the engine or its tests.

## Where things live

- `src/data/pricing.ts`: every price, with its source URL and checked date (single source of truth)
- `src/data/tiers.ts`: quality tier per model per task type
- `src/data/assumptions.ts`: every non-price number the engine uses, with the reason
- `src/engine/`: pure, deterministic cost engine (no I/O, no AI)
- `tests/`: Vitest suite

## Decisions

_Five trade-offs and why. To be written as the build progresses._
