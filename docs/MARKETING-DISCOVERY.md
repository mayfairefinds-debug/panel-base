# Business use and Pinterest discovery

Owner direction, 2026-11-24: business operations take priority. Use existing inventory, shows, stores, recording tools and social connections; let observed problems drive small software changes. Do not start another application/framework, marketing dashboard, MCP server or autonomous Guild run. Amazon Ads is deferred by the owner's subsequent instruction to start with Pinterest.

## Scope and evidence

Trigger: inspect current marketing access and the existing Pinterest campaign. Expected result: an account-grounded baseline, actual blockers and a bounded experiment for approval. This is discovery, not a new software requirement or a runtime change.

Invariants: read-only provider exploration; no campaign, budget, listing or publication changes; no credential disclosure; preserve original repositories, branches, unresolved tickets and authority boundaries. Affected systems are the existing connector boundary ([contract](CONNECTORS.md)), Shopify inventory/source ownership ([contract](INVENTORY.md)), user-owned capability composition ([direction](COMPOSABLE-WORKSPACE-DIRECTION.md)), and status documentation. Existing callers remain unchanged. No UI/atom changes or new architecture.

Process: **Connect → Explore → Use → Evaluate → Document → Integrate**. The last step waits for demonstrated reuse needs. Machine-readable findings: [marketing-capabilities.json](marketing-capabilities.json). This is a discovery inventory, not a runnable capability registry, universal schema or permission grant. `not_tested` with a documentation link means documented, unexecuted functionality. Do not classify missing access as a denied permission or unavailable account feature without testing it.

Account-specific read receipts are local and ignored: `.local/marketing/pinterest-2026-11-24.json`. No tokens, browser cookies or sign-in handoff links are saved there. Observations made November 24 America/New_York (November 25 UTC); repeat reads before acting because product/account settings can change.

## Verified baseline

Period: **October 25–November 23, 2026**, 30 completed dates. Shopify reports connected MayFaire Fire at `mayfairefinds.store`, canonical shop `0jtvzy-41.myshopify.com`, USD. Existing separate public Fire site is documented at `mayfairefire.store`; actual ad destinations must be inspected, not assumed from branding.

| Observation | Result | Meaning / limitation |
| --- | --- | --- |
| Metricool access | Mayfairefinds brand, Pinterest plus Facebook/Instagram/YouTube listed | Successful read; listed social connections do not prove Ads API scopes |
| Shopify Pinterest paid UTM | `Pinterest / PaidSocial / 626760374310`: 14 sessions, 1 cart-add session, 1 checkout-reached session, 0 checkout-completed sessions | Campaign value is a candidate ID to match in Ads Manager; labels alone do not verify ownership/objective/spend |
| Shopify Pinterest referrer | 13 sessions, 1 cart-add session, 1 checkout-reached session, 0 checkout-completed sessions | Different grouping from UTM; do not add the two counts |
| Shopify entire store | 181 sessions, 12 cart-add sessions, 11 checkout-reached sessions, 1 checkout-completed session; sales report: 0 orders, USD 0 total sales | Completion event is not verified paid revenue. Investigate tests/event definitions before claiming a purchase |
| Metricool account Pinterest report | 14 dated rows, Nov 10–23; sum of non-null impressions 76; reported non-null outbound clicks 0 | Requested 30 days; earlier dates absent and some returned values null. Coverage incomplete; zero is not a full-period ad-click verdict |
| Metricool Pin report | Six Pin rows; one Nov 16 Pin has 3 impressions / 1 save; Nov 10 Pin has 13 impressions; returned outbound clicks 0 | Different cohort/aggregation from account report; cannot reconcile with store paid traffic without source attribution and coverage checks |
| Scheduled content | No Metricool scheduled posts returned Nov 24–Dec 1 | No inference about content published elsewhere |
| Llanite product | `8444320579653`, variant `46544286318661`, DRAFT, USD 0.00, inventory 0 | Concrete sales-ad readiness blocker; no stock/pricing/publication changes made |
| Shopify Handmade collection | `321234468933`, 12 products, rule tag `made-by-mayfaire-fire`; bracelet membership confirmed by product+collection filter | Not proof of Pinterest product-group membership or successful catalog synchronization |

The earlier exact `title:llanite` search returned no matches. A broader `title:llan* OR title:quartz OR title:moonstone` search found the bracelet; the narrowed product/collection read confirmed identity and membership. Do not treat one empty title search as absence.

## Access and inspection remaining

No Pinterest/Amazon marketing implementation or credential-profile path was found in the searched project docs/source/filenames. This is limited local-search evidence, not proof that previous conversation work or a developer application does not exist. Existing Metricool is usable now. No third-party connector was installed or recommended.

Pinterest browser access was not listed as signed in. Owner requested opening its secure sign-in; handoff opened and is awaiting Save profile. This does not authorize creating an app, accepting terms or expanding scopes. A website session also does not create an API token. Direct API app ID, approval tier, granted scopes, expiry and role remain unknown.

After sign-in, inspect the existing campaign first and record:

1. Confirm account identity/role and match UTM `626760374310` to the actual campaign (or record mismatch). Read objective, status, date range/timezone, campaign/ad-group/ad IDs, optimization, placement, targeting expansion, current budget, lifetime limits, spend and schedule. Preserve current settings.
2. Export the same-date daily report: impressions, outbound clicks, spend/currency/units, attributed checkouts/purchases and value where available. Record actual columns, attribution windows and conversion-date basis. Calculate outbound CTR/CPC only from compatible delivery/click/spend denominators; leave CPA/ROAS unknown without verified conversions/value.
3. Inspect catalog/feed ownership, last processing result, errors, Pinterest Handmade product-group filters and actual item membership. Read item price/availability and destination URL; compare with Shopify product/variant IDs. Do not assume collection names or IDs transfer.
4. Verify domain claim for the actual destination, public product page, images, variant, price/stock, mobile navigation and checkout path. For this bracelet, owner pricing and available stock plus explicit publication must precede a sales experiment. No order/payment submission during discovery.
5. Inspect conversion tag/data-source status, recent event names, timestamps and diagnostics; distinguish browser tag from server conversion delivery. Check duplication and consent behavior before interpreting purchases. Compare Pinterest attribution with Shopify UTM/referrer evidence; differences alone do not prove broken tracking.
6. Inspect actual selectable interest IDs/names, keyword suggestions/availability, supported match types, placements and targeting controls for this objective/account. Look beyond jewelry: minerals/geology, Texas/natural materials, craft/silk knotting, handmade jewelry and meditation/mala. Record empty/denied responses honestly. Do not invent interests or assert demand from keyword suggestions.
7. Inspect existing developer app metadata without revealing secrets. If direct read access already exists, use it. Otherwise record the precise missing app approval/role/scope; do not build OAuth infrastructure before deciding whether Ads Manager plus current analytics is sufficient.

## Provisional experiment, not launch-ready

Question: does material/geology interest bring useful product visits compared with craftsmanship interest? Candidate phrases are research seeds, not verified selectable targets: `Texas geology`, `llanite`, `mineral collecting`; separately `silk knotting`, `hand knotted jewelry`, `handmade bracelet`. Keep meditation/mala as a later independent hypothesis rather than combining every angle into one audience.

First use the existing campaign review to decide whether a compatible isolated test can reuse it or whether a separate campaign is necessary. Do not replace it or overwrite its targeting during discovery. Keep product, creative, destination, placements, geography and measurement settings consistent between audience cells where the account permits. Test keyword audiences separately from restrictive interest filters; Pinterest documents that targeting types combine with AND. Record expansion/Performance+ behavior because it can blur the comparison. If controls cannot isolate the hypotheses, label the result exploratory.

Candidate spend envelope for later approval: **USD 30 total maximum media budget**, two cells of **USD 15 lifetime** each over seven scheduled days, only if current account minimums and lifetime-budget controls support it. Dates, objective, optimization, daily controls and treatment of existing campaign spend remain unapproved. Do not substitute daily-average budgets, raise the envelope to meet a minimum, or assume equal spend under automatic campaign allocation. If independent cell caps are unavailable, present a revised supported setup for approval. Concurrent cells reduce timing differences; sequential tests must disclose timing as a confounder.

Primary learning measures: outbound clicks, CPC, Shopify tagged visits and cart additions. Purchases and ROAS are secondary and only usable after tracking/value validation. Use one campaign identifier and distinct content/group identifiers in supported URL parameters; verify parameter retention through redirects and actual Shopify report dimensions. Pause/review after broken links/tracking, exhausted cap, unavailable stock or the approved end date; never automatically extend spend. With this small budget and current sparse traffic, no statistical winner or sales forecast is promised.

Approval packet must contain exact account/campaign, reviewed existing setup, supported targeting IDs/keywords, creative/URL previews, verified purchasable product, attribution settings, start/end dates, daily/total controls, existing-spend treatment, and stop conditions. Request approval only once that concrete packet exists. **No spend is approved now.**

## Use now; configure next; develop only if needed

- Use now: existing Shopify product/collection reads and store funnel/UTM analytics; Metricool Pinterest account/Pin analytics; current OBS production kit at `/home/finds/Projects/MayFaire_OBS_Production_Kit` and existing studio/recording work. Record a materials close-up and silk-knotting process during ordinary jewelry work for later YouTube/Pinterest reuse. Nothing was recorded, scheduled or published in this task.
- Configure next: Pinterest sign-in and read access; bracelet price, available quantity and explicit publication decision; actual campaign/catalog/domain/tag inspection. These are operational/access needs, not evidence that a new application is required.
- Development: none demonstrated as necessary yet. If repeated manual reports justify an adapter, expose small authorized read operations through the existing connector service. Preserve product/material/keyword/Pin/campaign/UTM relationships with explicit IDs and provenance; do not infer private business relationships or impose a workspace grouping. Keep platform trends separate from account advertising and shop purchases.

## Preserved development checkpoint

Read-only snapshot: PanelBase `feature/atom-capability-bridge` at `8c8d059a14130cac7b10c480ba934f679adc3653` was initially clean. Existing local branches include investigation/studio and test-atom-bridge; locally cached origin investigation/studio is one commit ahead of its local branch and includes OBS Smart Recording planning. No fetch, branch switch, merge, commit, push or worker run performed. Five AG-010 detached worktrees remain intact.

Guild `task09-live-training-xp` at `58076c1` has existing modified/untracked code, tests, roster and verification work. Its latest local `docs/DEVELOPMENT-STATUS-2026-11-24.md` records **AG-010 BLOCKED, Phi owner, receipt 18**, failed helper candidates and no integration into primary PanelBase. It records 105 passing infrastructure tests; this task did not rerun Guild or verify a live worker. Preserve source, receipts, checkpoints and unresolved acceptance/input-shape issues. Pulse remains a specification/partial cross-project direction in the reviewed PanelBase docs; no new Pulse implementation is claimed. Existing implementation and authority contracts remain intact; current business-first direction supersedes earlier immediate development sequencing, without deleting those plans.

## Documentation sources

- [Pinterest authentication and scopes](https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/): app/user authorization is separate from a browser session; prefer read scopes for discovery.
- [Ads overview](https://developers.pinterest.com/docs/work-with-ads/ads-overview/) and [targeting](https://dev.pinterest.com/docs/work-with-targets-and-audiences/set-up-targets-for-your-ads/): documented provider capabilities are not account-tested features.
- [Ads reporting](https://developers.pinterest.com/docs/analytics-and-reports/ads-reporting/): entity/targeting/time granularity, attribution and synchronous/asynchronous reporting; targeting analytics unavailable for product groups.
- [Catalogs and product groups](https://developers.pinterest.com/docs/work-with-catalogs/shopping-overview/): feed diagnostics, groups/items and domain-claim requirement.
- [Pinterest Trends](https://dev.pinterest.com/docs/analytics-and-reports/trends/): normalized platform search interest, not this store's audience or sales.
- [Campaign budgets](https://help.pinterest.com/en/business/article/set-up-campaign-budgets): lifetime and daily controls; Performance+ daily is an average and can vary by day.

## Verification

Successful live read operations and exact inputs/results are preserved in the local receipt; inventory JSON is parsed and checked for required discovery fields and valid related IDs. JavaScript syntax: 361 files passed. Full Node-suite results and browser/account acceptance are recorded in STATUS.md. No changed UI requires browser regression testing; Pinterest account inspection remains pending sign-in, not passed.

## UC-20 read-only access and reuse audit — 2026-11-28

This follows completed UC-17/19 and reconciles PR #4's staged marketing proposal with the newer business-first discovery above. Trigger: resume the queue, refresh actual connected read access, and decide whether new infrastructure is justified. Expected result: current source evidence, preserved unknowns and a narrow next step. Affected systems: existing connectors, workspace connection ownership, existing display presets and documentation. No runtime, registry, credentials, provider permissions, campaign/product settings, publication or spending changes.

### Refreshed evidence

Requested interval: **October 25–November 27, 2026**, 34 completed dates, excluding the current partial date. Metricool requests used explicit start/end offsets across the daylight-saving transition; brand timezone is America/New_York. Shopify query results identify the connected shop and USD but do not return reporting timezone. Do not assume matched day boundaries for a future cross-provider join.

| Source/read | Observation | Limit or decision |
|---|---|---|
| Metricool brand | Existing Mayfairefinds brand remains connected with Pinterest and the previously recorded social networks | Connection metadata does not verify direct Pinterest Ads access |
| Metricool Pinterest metric discovery | 29 fields, only evolution and posts connectors; no spend, campaign or revenue fields returned | Use existing analytics for account/Pin activity; a paid-report adapter cannot be claimed from these fields |
| Account evolution | 18 dated rows, Nov 10–27; 15 known impression/click values. Sum of known rows: **3,971 impressions, 25 outbound clicks, one save** | Oct 25–Nov 9 absent; Nov 10/26/27 impression/click values null. These are partial known sums, not full-period totals or paid delivery |
| Exact earlier interval requested again | Oct 25–Nov 23 now returns known sums **2,135 impressions / 14 outbound clicks**; Nov 23 alone is 2,059 / 14 where the Nov 24 receipt had null | Historical source values have been revised. Keep both retrieval snapshots; the difference is not newly dated activity. Cause and freshness SLA unknown |
| Pin report | Six supplied Pin rows, known impression sum 60, outbound-click sum zero; one save | Cohort/window semantics differ from evolution. Do not subtract or join by label; Pin URL is not a product destination URL |
| Shopify tagged sessions | Candidate Pinterest/PaidSocial campaign label remains in store traffic, with no completed-checkout session in that group | UTM candidate still not matched to an actual Pinterest campaign/account |
| Store sales vs sessions | Sales report returns zero orders and USD zero total sales; session report still includes a checkout-completed event | A checkout-session event does not establish payment or revenue. CPA/ROAS and paid purchases remain unknown |
| Bracelet listing | Previously DRAFT/zero-price item is now ACTIVE with a public onlineStoreUrl, positive price, and public page showing Available | Current inventory tracking is false. A zero inventory count alone is not a sold-out verdict. No cart/order/payment or stock commitment verified; no product change made |
| Saved browser access | No Pinterest sign-in is recorded in returned saved-browser metadata; user sign-in choice requested | No Ads Manager run attempted, no denial established. Account ID/role/app approval/scopes, actual minimums and campaign spend remain unknown |

Exact inputs, ordered Metricool field IDs, returned rows, Shopify queries/readiness projection and public-page read are saved in ignored `.local/uc20-2026-11-28/read-receipt.json`. The original `.local/marketing/pinterest-2026-11-24.json` and initial findings above are retained unchanged as historical observations. The public landing page was read through the existing browser fetch tool after the ordinary web reader could not access it; no form/cart action was taken.

### Reuse decisions from inspected source

| Existing owner | Inspected behavior | UC-20 decision |
|---|---|---|
| `core/connectors.js:connectorDefinition/connectorData/connectorTools` and `server/connectors.mjs:ConnectorService` | Bounded copied metadata/JSON; one UI/AI executor, injected trusted authorizer, default-disabled providers/writes, repeat authorization, cancellation/deadlines and safe failure | Reuse for any demonstrated future report operation. Do not register imaginary live marketing handlers or create another executor/MCP |
| Existing Merchant workspace connections and marketplace manager, documented in CONNECTORS.md | Private connection ownership, authenticated host scope and exact preview/approval binding are existing responsibilities | Keep provider credentials/access in that host. Metricool's connected app is not automatically an application-side tenant credential or authorized browser endpoint |
| `presets/business.js` and the canonical Ads and growth checklist group | Campaign status, budget pacing, efficiency tiles, audience/creative/chart/date configurations already exist | Compose supplied data and visible provenance; no new marketing atom set, dashboard framework or duplicate registry |
| `core/format.js`, `display/values.js`, `display/renderer.js` | Missing-value display and explicit typed formatting, descriptors and existing table/card/data-state views | Preserve null/absent values before formatting. Never turn missing spend/purchases into zero or synthesize a successful campaign state |
| Existing account/Pin analytics tools | Authorized reads work now, with explicit metric/cohort limits | Use them directly for present business work. No duplicate Metricool fetcher or automatic recurring retrieval is justified by this audit |
| UC-19 sharing | Visitor-controlled public link handoff only | Organic publishing and marketing account operations stay in trusted connectors, not public share controls |

The registry entries are reusable configurations, not proof of live provider wiring. No new implementation is currently justified by access metadata alone. A future read operation should be selected only after the actual Pinterest account/report shape and a repeated manual need are observed. Source period, retrieval time, time basis, entity identity, currency/units, attribution and coverage must remain attached to displayed facts; this is an audit constraint, not an implemented new universal report schema.

### Current provider documentation, separately from account verification

- [Pinterest access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/) documents ads reads in both Trial and Standard access. An approved app, appropriate grant and account role still need actual verification; lack of a local/browser connection is not evidence of rejected app approval.
- [Campaign analytics](https://developer.pinterest.com/docs/api/v5/campaigns-analytics/) requires authorized ads reads, entity/date/column/granularity parameters and explicit attribution/time basis. Fields named MICRO_DOLLARS use the advertiser's currency in millionths, not necessarily USD. Missing columns can be omitted. Preserve request settings and absent values rather than infer monetary units or default attribution.
- [Campaign creation/budget guide](https://developers.pinterest.com/docs/work-with-ads/create-campaigns-and-ad-groups/) distinguishes lifetime, flexible average-daily and fixed-daily controls; campaign schedule can constrain child schedules. This is documentation, not permission to create a draft or change an existing campaign.
- [Campaign budgets](https://help.pinterest.com/en/business/article/set-up-campaign-budgets) explains that Performance+ daily is an average and campaign allocation can distribute spend unevenly among ad groups. Account/objective-specific minimums are still unverified. Do not treat a divided lifetime envelope as an approved strict daily cap or equal audience allocation.
- [Shopify sessions](https://shopify.dev/docs/api/shopifyql/2026-10/schemas/sessions_and_behavior/sessions) and [sales](https://shopify.dev/docs/api/shopifyql/2026-10/schemas/sales_revenue/sales) remain different reporting sources. Current aggregate reads were successful through the connected Shopify tools; no raw order/customer data was requested.

PR #4's illustrative **$21 total/seven days** and the earlier provisional **$30 split-cell envelope** are both unapproved proposals, not active budgets or standing permissions. Neither is silently selected, raised to a provider minimum or applied. Resolve exact account/objective/currency/date/daily-total controls and existing-spend treatment in a concrete reviewed approval packet only after account access, supported targeting, destination and measurement checks. Stage A is read-only, Stage B a local nonspending preview, and Stage C separately approved execution; even provider-side DRAFT creation is a remote write and was not attempted.

### Next step and verification

The source/reuse audit and available-source refresh are complete. Direct paid account/campaign/catalog/tag/targeting inspection remains pending the user's Pinterest sign-in choice; no account capability is labelled denied merely because sign-in was not recorded. After connection, first match existing campaign candidate 626760374310, read its current objective/status/budget/schedule and obtain the same-period spend/currency/attribution report. Do not create a replacement, edit settings, submit an order or enable spend. The product's public availability label resolves earlier draft/price concerns but does not replace owner stock, physical-device or checkout acceptance.

Only documentation/evidence changed. Discovery JSON, capability references, date/row/null arithmetic, retained earlier receipt and unchanged implementation source hashes are checked locally. Existing connector/layer tests passed **12/12**, 11 discovery entries/related IDs/statuses and null-aware arithmetic passed validation, prior discovery facts/document were preserved and **79 implementation hashes** matched the completed UC-19 receipt; full application/browser/package tests are not rerun because no runtime/UI/package source changed. Prior UC-17/19 test/package receipts remain intact.
