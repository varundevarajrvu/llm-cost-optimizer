# Go-to-market

> **25 Dec rebuild:** the site no longer captures leads or offers a call; this plan describes the partner gateway channel, not a feature of the current site.

<!-- Draft written 22 Dec. Check every claim against the three customer conversations before submitting, and click every community link. -->

## Who it's for

**The founding engineer or CTO at a seed to Series A SaaS company spending $2k to $30k a month on LLM APIs.** They shipped one or two AI features on whichever frontier model was best at launch, and nobody has looked at the bill since. They own the API key, so the invoice lands on them, but they have no time for a pricing spreadsheet across six providers.

Second in line: the platform engineer at a Series B+ company who has just been handed a FinOps mandate for "AI spend".

Not for: hobbyists under $200 a month (Tokenfloor will honestly tell them they're already efficient), or enterprises on negotiated contracts.

## The moment they need it

Something just happened to the bill:

- **The invoice jumped.** Usage grew, or a feature went from beta to everyone.
- **Finance asked** "why is the OpenAI line up 40% this month?" and they need an answer by Friday.
- **Startup credits ran out** (cloud or model-provider credits), and list price is suddenly real money.
- **A cheaper model launched**, and they wonder whether switching is worth a week of re-testing prompts.
- **A board or investor asked** about gross margin on the AI features.

What they type into search: "reduce OpenAI API costs", "LLM cost calculator", "prompt caching savings", "Claude vs GPT price per million tokens", "batch API discount".

## Where they are

- **Hacker News:** Show HN, and the comment threads on every model-pricing launch.
- **Reddit:** r/LLMDevs, r/OpenAI, r/LocalLLaMA (the open-weight angle), r/SaaS.
- **Newsletters:** Latent Space, TLDR AI, Ben's Bites.
- **Communities:** the Latent Space Discord, the OpenAI Developer Community forum, Indie Hackers.
- **X:** engineers posting screenshots of their API bills.

## First 100 users in 30 days, $0 budget

The product is the marketing: every saved report has a public link whose preview image shows the savings, so each share is an ad with a real number on it.

| Week | Action                                                                                                                      | Target     |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1    | Send it personally to 20 engineers (the interviewees, college and startup networks), asking each for one honest reaction    | 15 reports |
| 1    | Post "I priced four common LLM workloads across six providers; here's where the money goes" to r/LLMDevs, with report links | 25 reports |
| 2    | Show HN on a weekday morning, US time. The founder answers every comment for the first 6 hours                              | 40 reports |
| 3    | Publish 3 short bill teardowns (support bot, RAG, nightly tagging), each ending in a shared report                          | 10 reports |
| 3–4  | Reply to Reddit and HN threads where someone complains about their bill, with a prefilled report rather than a pitch        | 10 reports |
| 4    | Launch on Product Hunt                                                                                                      | the rest   |

The one rule throughout: never post a link without a specific number in the same post. "Your support bot could run for $38 a month instead of $338" travels; "check out my calculator" doesn't.

## The channel only Meterline has

**Meterline's gateway already sees its customers' real traffic.** It can run the Tokenfloor engine on each customer's last 30 days and email a monthly "here's what this would cost under committed capacity" report. Nobody has to fill in a form, and the numbers are actual usage, not estimates. Prospects who sign up for the gateway's free tier get the same report on day 30.

The Credex angle widens this. Companies buying discounted cloud credits on Credex's marketplace are, by definition, cost-conscious and already spending on cloud. A Tokenfloor report in the post-purchase email ("you're saving on AWS; here's your LLM line") reaches qualified buyers that no competitor can reach.

## Good week-1 numbers

| Metric                                | Good | Why                                       |
| ------------------------------------- | ---- | ----------------------------------------- |
| Reports generated                     | 100+ | Proves the cold-traffic hook works        |
| Reports showing $1,000+/month savings | 15+  | The only reports Meterline can sell to    |
| Reports saved by email                | 10+  | Intent, not curiosity                     |
| Share links created                   | 10+  | The loop that makes it grow without spend |
| Calls booked                          | 2+   | The business case in miniature            |

Visitor counts are vanity. If week 1 shows 1,000 visitors and no high-savings reports, the audience is wrong, and that's worth knowing on day 7.
