# Architecture

_To be completed: system diagram (Mermaid), data flow from plain-English input to report, stack rationale, LLM cost and latency bounds, and what changes at 10,000 reports/day._

## Cost engine: lever order

1. **Model strategy** (keep, switch or route; mutually exclusive). It sets the base price that everything else multiplies, so it goes first.
2. **Prompt caching**, priced on the chosen model(s), only on the repeated-prefix share of input.
3. **Batch**, on the deferrable share of the already-cached cost, respecting whether the provider lets the two discounts stack.
4. **Meterline committed capacity** (flat 20%), applied last and shown separately from the free savings.

Each lever's saving is the marginal drop from the previous stage, so lever savings sum exactly to current minus optimised.
