# Metrics

> **25 Dec rebuild:** the site no longer captures leads or offers a call; this plan describes the partner gateway channel, not a feature of the current site.

<!-- Draft written 22 Dec. Nothing below is instrumented yet; "What to instrument first" is the plan. -->

## North Star: qualified reports per week

**A qualified report shows at least $1,000 a month in savings and was then saved by email or shared.**

Not DAU. Someone uses Tokenfloor a few times a year, when the bill surprises them, so daily usage would punish the product for doing its job quickly. A qualified report is the smallest event that is good for both sides:

- the visitor found real money;
- Meterline has a reason to talk to them;
- a shared report carries the next visitor in.

## Three input metrics

1. **Report completion rate:** visitors who reach a result. This measures whether the intake is easy enough, and it's the lever for the plain-English intake and the examples.
2. **High-savings share:** reports showing $1,000+/month savings. This measures whether we reach the right people, so it's the lever for GTM channel choice.
3. **Share-to-report rate:** new reports started by someone who arrived through a shared report link. This measures whether growth sustains itself, so it's the lever for the OG image, the share copy and the public report page.

## What to instrument first

Server-side counters only: no tracking pixels, and no personal data in events. Each event carries a savings band and whether the AI intake was used, never the workload text or an email.

| Event                  | When                                                     |
| ---------------------- | -------------------------------------------------------- |
| `report_computed`      | A result is shown (savings band, AI or manual intake)    |
| `report_saved`         | Email submitted                                          |
| `share_created`        | Public link minted                                       |
| `shared_report_viewed` | Someone opens `/r/[id]`                                  |
| `report_from_share`    | A report is started in a session that began on `/r/[id]` |
| `call_requested`       | The Meterline call option is chosen                      |

Ship `report_computed`, `report_saved`, `share_created` and `report_from_share` first. Together they give the North Star and the second and third input metrics. Completion rate also needs a daily visitor count, which Vercel's cookieless Web Analytics provides.

## What would make us change direction

- **Fewer than 10% of reports show $1,000+/month in savings after about 1,000 reports.** Either the audience is too small-spend or the engine is too cautious. First check the engine against a few real invoices; if it holds up, aim GTM at larger companies.
- **High-savings reports appear but fewer than 1 in 50 books a call.** The product works as a calculator but not as lead generation. Move the offer to what people do want, such as price-drop alerts or the gateway's free tier, rather than pushing calls harder.
- **The AI intake is used in fewer than 20% of reports.** Simplify it to a smaller feature and put the effort into the manual form.
- **Share-to-report stays near zero.** Fix the share page and its preview image before spending anything on acquisition, because each paid visitor is then worth only one report.
