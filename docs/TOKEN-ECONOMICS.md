# Testing the 50-cent token price

The selected unit is one token for an item draft plus one successful rerun. Another paid token buys the next pair. Tokens belong to the purchasing user and may also be earned. Pack quantities, grant amounts, cash refunds and public launch are not configured by this analysis.

Read-only source-database aggregate on 2026-11-16: 563 recorded AI usage events over 173 research jobs and 124 items; estimated total **$6.0663**. Mean estimated cost per job **$0.0351**, 90th percentile **$0.04169424**, maximum **$0.04281760**; no usage events lacked a job ID. Per-item cumulative costs, including recorded repeats, averaged **$0.0489** with a 90th percentile **$0.08286752** and maximum **$0.18679720**. The current Merchant database has no active usage events; these are source estimates, not reconciled provider bills or a forecast for future categories/models.

Budgeting two runs at the observed mean gives **$0.0702** per fully used token. At $0.50 gross and the currently documented 2.9% Shopify processing fee, that leaves **$0.4153** per paid token before infrastructure, support, refunds, taxes and any applicable revenue share/regional fees. Shopify's standard eligible tier currently has 0% revenue share on the first $1 million of lifetime app revenue from 2025 onward and 15% above that, with eligibility/aggregation rules. [Official fee policy](https://shopify.dev/docs/apps/launch/distribution/revenue-share).

Assuming 100 paid tokens ($50 gross), every paid/earned token fully used for both runs, and the observed mean run estimate:

| Earned tokens used in addition | AI estimate | After 2.9% processing and AI | Also deducting 15% revenue share |
|---:|---:|---:|---:|
| 0 | $7.02 | $41.53 | $34.03 |
| 100 | $14.04 | $34.51 | $27.01 |
| 300 | $28.08 | $20.47 | $12.97 |
| 500 | $42.12 | $6.43 | −$1.07 |

These are contribution scenarios, not profit: infrastructure/support/refunds and taxes remain outside the table. At 10 cents per run instead, the two-run allowance costs 20 cents before earned-token usage. The code's `tokenEconomics` helper accepts explicit cost, earned-use, processing, revenue-share and other-cost inputs; its per-item cost must include **both** runs.

The 50-cent idea is worth a measured pilot on this evidence. Reward budgets should be adjustable against actual paid-token revenue and completed-run cost. Verified useful feedback/help can receive meaningful grants while submission count or a browser level counter cannot mint tokens by itself. No automatic grant amount is selected. Historical XP and monetary tokens remain separately auditable even when an approved contribution rewards both.
