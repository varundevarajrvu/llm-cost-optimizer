# Customer conversations

_Notes from 3 real conversations with people who pay for LLM APIs. Full notes are in USER_INTERVIEWS.md._

## Conversation 1: a classmate (anonymous)

**Async chat conversation (WhatsApp), 24 Dec 2026**

[Varun: add one line on what this classmate builds with LLMs.]

- **Role:** classmate who uses LLM APIs in his own projects
- **Company stage:** [Varun: …]
- **Monthly LLM spend:** [Varun: …]
- **Date and length:** 2026-12-24, WhatsApp chat, 6:34–6:35 PM IST

**Opening reaction:** "crazzzyy stuff broo, mad website also."

**What he said** (copied as written):

Asked in chat: [Varun: paste the exact question]

> "The last time I swapped models, the first thing I checked was time to first token and overall intelligence on pre-existing tasks my previous model was tackling."

Asked in chat: [Varun: paste the exact question]

> "I would check it against API billing costs, but it still would just be a ball park figure."

Asked in chat: [Varun: paste the exact question]

> "Honestly cached tokens, speculative decoding plan costs, several user setup, model routing costs."

Also in the chat:

> "you need to add the part where the actual calculation is being done"

> "as a user I want to visually see my cost going down"

> "sort of like a scroll effect with the price in huge bold text on the left and a set of calculations being done on the right and after the result of each calculation the overall cost reduces in real time"

**Most surprising thing:** [Varun: …]

**What we learned**

- When he switches models he checks speed (time to first token) and quality on his existing tasks, but Tokenfloor shows neither speed nor task-level checks.
- He sees our number as a ballpark next to his real bill, so the "confirm on your invoice" framing fits.
- He wants costs we don't model yet: speculative decoding, setups with several users, and the cost of routing itself.

**What we changed**

- Commit `a333e5f`, "feat(results): watch the bill come down, step by step, with the real maths", built in direct response to the last three quotes above.

**Not changed yet (backlog)**

- A time-to-first-token or latency column.
- Multi-tenant setups.
- The routing gateway's own cost.

## Conversation 2: TODO

[Varun: not held or written up yet.]

## Conversation 3: TODO

[Varun: not held or written up yet.]
