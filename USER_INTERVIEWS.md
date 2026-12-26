# User interviews

_The same notes as CUSTOMER_CONVERSATIONS.md, kept under both names. Notes from 3 real conversations, none of them live calls: a WhatsApp chat (conversation 1), voice notes from Francis (conversation 2) and an email exchange with Muhammad (conversation 3). Only Francis's long voice note comes close to 10 minutes._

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

## Conversation 2: Francis

**Voice notes (WhatsApp), 25 and 26 Dec 2026. One way, not a live call.**

- **Role:** [Varun: Francis's role, one line]
- **Company stage:** [Varun: …]
- **Monthly LLM spend:** [Varun: …]
- **Date and length:** 25 Dec, about 2:16 PM IST, three voice notes (26 seconds in total). [Varun: date of the long note], one voice note of about 9 minutes, transcribed by speech-to-text software.
- **Quoted with permission:** [Varun: confirm Francis is fine with his first name, or change it to initials]

**What he said** (quoted from the transcripts, filler words like "uh" removed):

> "Well see the thing is a normal person will not understand the use of this."

> "It's very difficult to describe a company's LLMs, their entire API billing."

> "I would say estimatedly about maybe 25 to 50 bots per company."

> "Open weight models are priced differently by different inference providers."

> "Just create a table with no borders, outside no borders, but inside it has borders."

> "It should have animations, it should have 3JS models, but at the same time, it has to be sleek and minimalistic."

**Most surprising thing:** [Varun: …]

**What we changed**

- `2e98364` and `e527098` (25 Dec): one typeface and a guide; the rebuild swapped the guide for short lines under each title and an FAQ.
- `f6071cb`: speak your workload instead of typing it, where the browser supports it.
- `e0adf55`: one open model compared across five hosts, with cached and batch prices, in a table with inside borders only.
- `1defdb9`: share by email, WhatsApp, LinkedIn or X, with their own icons.
- `51a4988` and the four restyle commits: subtle motion and a calmer results page.

**Not changed yet (backlog)**

- A voice agent, more hosts, Instagram or Facebook sharing.

## Conversation 3: Muhammad, AI product engineer

**Email, 24–26 Dec 2026. Written answers to three questions, not a live call.**

- **Role:** builds PDF extraction and LLM workflows in production (his description)
- **Company stage:** [Varun: …]
- **Monthly LLM spend:** [Varun: …]
- **Date and length:** asked by email on 24 Dec, replied 26 Dec
- **Quoted with permission:** [Varun: confirm Muhammad is fine being quoted by first name, or change it to initials]

**What he said** (copied from his reply):

Asked about his last switch to a cheaper model:

> "What surprised me afterwards was how much cheaper models varied on edge-case formatting and unit normalization, which quietly pushed up retry rates and human-review fallbacks."

Asked what he'd verify in a Safe recommendation, and how:

> "I'd want to verify the assumed cache hit rate or the claim that quality stays flat on real traffic, since production prompts are messier than clean averages."

> "replaying a sample of recent production traces (from Langfuse) through the proposed setup and comparing both total token spend and downstream validation pass rates."

Asked what calculators miss:

> "retries on malformed JSON or schema failures, fallback calls to a stronger model when confidence scores come back low, multi-step background workflows, and vision or OCR token overhead on PDFs."

**Most surprising thing:** [Varun: …]

**What we changed**

- `63bf92b`: redone calls are charged on every model change, with the redo rate at which it stops saving.
- `4f1820f`: the cache hit rate behind every caching saving is shown, and you can enter your own.
- `7120b4d`: test steps replay real traces and check schema pass rates.
- `3d3dba8`: the method page says what the estimate leaves out.

**Not changed yet (backlog)**

- Vision/OCR token estimates from page counts.
- Trace replay inside the tool.
