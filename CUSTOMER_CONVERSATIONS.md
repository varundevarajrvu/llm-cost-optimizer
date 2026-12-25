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

## Conversation 2: anonymous

**Voice notes (WhatsApp), 25 Dec 2026**

[Varun: add one line on who this is and what they build.]

- **Role:** [Varun: …]
- **Uses or pays for LLM APIs:** [Varun: …]
- **Company stage:** [Varun: …]
- **Monthly LLM spend:** [Varun: …]
- **Date and length:** 2026-12-25, about 2:16 PM IST, three voice notes (26 seconds in total)

**What they said** (transcribed from the audio by speech-to-text software):

Asked: [Varun: paste what you asked]

> "Well see the thing is a normal person will not understand the use of this."

> "So what you should do is uh first of all add some onboarding things, onboarding pages, explaining what each section does. That is something which is important."

> "Next, uh get rid of the font, there's too many different type of font."

**Most surprising thing:** [Varun: …]

**What we learned**

- The page assumed the visitor already knows what an LLM bill is. Someone outside that group couldn't tell what the tool is for.
- Nothing said what each part of the page does.
- A serif, a sans and a monospace read as too many fonts.

**What we changed**

- Commit `2e98364`, "style: one typeface across the site".
- Commit `e527098`, "feat(onboarding): a plain-English guide and one line saying what each section is for".

**Not changed yet (backlog)**

- The animations still contain their own lettering in a different typeface.
- A guided walkthrough inside the calculator; for now it's a separate guide page and short help text.

## Conversation 3: TODO

[Varun: not held or written up yet.]
