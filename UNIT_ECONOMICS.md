# Unit economics

> **25 Dec rebuild:** the site no longer captures leads or offers a call; this plan describes the partner gateway channel, not a feature of the current site.

<!-- Draft written 22 Dec. Every figure here is a planning assumption, not data; they're labelled so a reader can swap in their own. -->

Tokenfloor is free. It earns money only when a report turns into a Meterline committed-capacity customer. So the questions are what that customer is worth, and what it may cost to find one.

## Value of a converted customer

| Assumption                           | Value                       | Basis                                                                                                                                          |
| ------------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Customer's monthly LLM spend at list | $6,000                      | Middle of the $2k–$30k target (GTM.md); a call is only offered when savings exceed $1,000/month, which needs several thousand dollars of spend |
| Meterline price                      | 20% below list              | The discount shown in every report                                                                                                             |
| Meterline revenue per customer       | $4,800/month ($57,600/year) | $6,000 × 0.8                                                                                                                                   |
| Meterline's cost of capacity         | 32% below list (assumed)    | Committed-use deals buy below what they resell                                                                                                 |
| Gross margin                         | 15% of revenue              | (0.80 − 0.68) ÷ 0.80                                                                                                                           |
| Gross profit per customer            | $720/month                  | $4,800 × 15%                                                                                                                                   |
| Average lifetime                     | 24 months (assumed)         | 12-month commitments, renewed once on average                                                                                                  |
| **Lifetime gross profit (LTV)**      | **$17,280**                 | $720 × 24                                                                                                                                      |

At 3:1 LTV to CAC, **Meterline can spend up to $5,760 to acquire a customer**. A 12-month payback caps it at $8,640.

## Funnel

| Step                                | Rate (assumed) | Per 10,000 visitors |
| ----------------------------------- | -------------- | ------------------- |
| Visitor → completed report          | 35%            | 3,500 reports       |
| Report → savings above $1,000/month | 15%            | 525                 |
| High-savings report → call booked   | 10%            | 52                  |
| Call → paying customer              | 15%            | 8                   |

That is about **0.22% of reports, or 440 reports per customer**. The middle two steps dominate the result. A report under $1,000 of savings never sees a call offer, so traffic quality matters more than volume.

## CAC by channel

Founder time is valued at $50/hour. Every customer also needs about 5 sales calls at $150 each: **$750 of sales cost per customer**.

| Channel                                                                                           | Monthly cost      | Reports/month | Customers/month | CAC incl. sales |
| ------------------------------------------------------------------------------------------------- | ----------------- | ------------- | --------------- | --------------- |
| Community launches (HN, Reddit, Product Hunt)                                                     | $2,000 (40 hours) | 1,000         | 2.3             | $1,640          |
| Bill-teardown content and SEO                                                                     | $1,500            | 600           | 1.4             | $1,860          |
| Paid newsletter slot (assumed $3,000 a send; check the rate card)                                 | $3,000            | 400           | 0.9             | $4,080          |
| Meterline gateway reports (assumed 1% report-to-customer: a warmer audience than the 0.22% above) | $500 (upkeep)     | 300           | 3.0             | $920            |

All four are under the $5,760 ceiling. Paid newsletters are the only marginal one, so they wait until the free channels have measured the real conversion rates.

## What must be true for $1M ARR in 18 months

ARR here means Meterline revenue, which is how resellers report it.

| Requirement                                       | Number                                 |
| ------------------------------------------------- | -------------------------------------- |
| Paying customers at month 18                      | 18 ($1,000,000 ÷ $57,600)              |
| Customers to sign, allowing for ~2% monthly churn | about 22                               |
| Reports needed at 440 per customer                | about 9,800, or 540 a month on average |

So the following must hold:

1. **Calls convert at 15% or better.** At 10%, the report count rises by half.
2. **The gateway channel works.** It is the cheapest channel and the one competitors can't copy.
3. **Converted customers average $6,000/month of spend.** If they average $3,000, the company needs 35 customers instead of 18.

## The honest caveat

**$1M of reseller ARR is only about $150,000 of gross profit.** That isn't a business on its own. Tokenfloor is worth running because its acquisition cost sits far below the LTV ceiling and its reports compound through sharing. The real prize is the larger accounts: one $30,000-a-month customer is worth five of the average.
