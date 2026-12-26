# User interviews

_The same notes as CUSTOMER_CONVERSATIONS.md, kept under both names. Notes from 3 real conversations. All three were in writing or voice notes, not live calls. The first two were shorter than 10 minutes: a chat exchange, and three voice notes that total 26 seconds._

## Conversation 1: a classmate (anonymous)

**Async chat (WhatsApp)**

[Varun: add one line on what this classmate builds with LLMs.]

- **Role:** classmate who uses LLM APIs in their own projects
- **Company stage:** [Varun: …]
- **Monthly LLM spend:** [Varun: …]
- **Date and length:** 2026-12-24, WhatsApp chat, 6:34–6:35 PM IST

**Opening reaction:** "crazzzyy stuff broo, mad website also."

**What they said** (copied as written):

Asked: [Varun: paste the exact question]

> "The last time I swapped models, the first thing I checked was time to first token and overall intelligence on pre-existing tasks my previous model was tackling."

Asked: [Varun: paste the exact question]

> "I would check it against API billing costs, but it still would just be a ball park figure."

Asked: [Varun: paste the exact question]

> "Honestly cached tokens, speculative decoding plan costs, several user setup, model routing costs."

Also in the chat:

> "you need to add the part where the actual calculation is being done"

> "as a user I want to visually see my cost going down"

> "sort of like a scroll effect with the price in huge bold text on the left and a set of calculations being done on the right and after the result of each calculation the overall cost reduces in real time"

**Most surprising thing:** [Varun: …]

**What we learned**

- Speed and quality on existing tasks decide a switch. We show neither.
- Our number is a ballpark, so we say to confirm on the invoice.

**What we changed**

- Commit `a333e5f` showed the bill coming down step by step.
- The 25 Dec rebuild replaced it with the "How it adds up" waterfall. The scroll effect is gone.

**Not changed yet (backlog)**

- Latency, multi-user setups, routing cost.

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

- The page assumed visitors know what an LLM bill is, and didn't say what each part does.
- Three typefaces were too many.

**What we changed**

- Commits `2e98364` (one typeface) and `e527098` (a guide page).
- The 25 Dec rebuild uses two typefaces and replaced the guide with short lines under the titles and an FAQ.

**Not changed yet (backlog)**

- A walkthrough of what each section does.

## Conversation 3: an AI product engineer (anonymous)

**Async email conversation, 24–26 Dec 2026**

- **Role:** AI product engineer who builds production PDF extraction and LLM workflows
- **Date and length:** 24–26 December 2026, by email

[Varun: waiting for permission to quote or paraphrase; add what they said once they agree.]

**Most surprising thing:** [Varun: …]

**What we learned**

- A cheaper model can fail more often. Its retries and fallbacks cost money that a list-price comparison misses.
- The cache hit rate is the number a buyer verifies first, so it can't be buried.
- A real check replays production traces and compares schema pass rates, not only answer quality.
- A bill includes retries, fallbacks, multi-step workflows and vision tokens, not only the calls you planned.

**What we changed**

- Commit `63bf92b`, "feat(plan): charge redone calls on every model change and show the break-even redo rate".
- Commit `4f1820f`, "feat(cache): show the hit rate behind every caching saving and let users enter their own".
- Commit `7120b4d`, "feat(plan): test steps that replay real traces and check schema pass rates".
- Commit `3d3dba8`, "docs(methodology): what the estimate leaves out, and a data-location note on provider switches".

**Not changed yet (backlog)**

- Estimating vision and OCR tokens from page counts.
- Running a trace replay inside the tool.
