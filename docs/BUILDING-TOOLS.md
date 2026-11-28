# Building a tool in Panel Base: a guide for people and AI

Inherits [PANELBASE.md](../PANELBASE.md), [AGENTS.md](../AGENTS.md) and [USE-CASE-DEVELOPMENT.md](USE-CASE-DEVELOPMENT.md). This is a worked guide, not a separate development process.

Reviewed November 20, 2026 against the local source. This is an implementation guide and proposed extension workflow, not an implemented natural-language builder. The example illustrates how the inherited process applies to an idea such as “I want to watch stocks.”

## Start with the idea

A person should be able to describe the whole idea in ordinary language. They should not have to identify atoms, API endpoints or chart field names first. An AI or developer translates that description into a short brief, checks the existing kit, researches only the external capabilities needed, and identifies actual missing behavior.

Example request:

> I want a panel where I can search companies, keep a watchlist, see prices and daily changes, and open a price-history chart. When minimized, show the selected company’s price and change.

The response should distinguish existing reusable UI, new tool composition, data/service work, and unresolved decisions. “We have a chart” does not establish that we have a market-data connection, saved watchlists or background monitoring.

For a first conversation, establish the outcome, who uses it, where its data comes from and whether anything must happen while the page is closed. Ask only about unresolved decisions that affect the next implementation. In particular, a price watchlist, a manually maintained investment portfolio and a brokerage-linked account tracker are different tools.

## What is already here

The [master registry](../dist/checklist.js) contains 194 baseline entries, including grouped variants. [Additive extensions](../dist/extensions.js) cover later work. Browse `/library.html` for working examples; [KIT-API.md](KIT-API.md) maps modules to exports. Registry coverage is not proof that every possible application interaction is finished.

| Need | Reuse | Remaining application responsibility |
|---|---|---|
| A place to put the tool | `base-panel`, `PanelWorkspace`, `base-content.mount()` | Construct/register the tool and choose its initial placement |
| Search or choose an item | `combobox`, `collectionSearch`, `itemCollection` | Supply real search results, stable identities and selection behavior |
| Watchlist rows and details | `itemCollection`, tables/cards, `richCell`, tabs | Define the watchlist, add/remove actions and selected item |
| Price, change and recent trend | `value`, `stat`, `delta`, `sparkline` | Supply currency, precision, comparison basis and samples |
| Historical chart | `renderChart`, `chartShell`, line/area/candlestick renderers | Supply dates, series, intervals and appropriate domains |
| Range and refresh controls | Buttons, selects, date/range inputs | Bind actions to requests and preserve user selection |
| Loading, missing or failed data | Skeleton, banner, empty state, `dataState()` | Decide when data is stale/partial, retain useful last-known values, offer retry |
| Useful minimized/docked panel | `panel.summary`, summary atom and previews | Explicitly choose the important values and update them from the same source |
| Several views of one dataset | `DataChannel`, `dataDescriptor`, `dataView` | Fetch/map data, subscribe views and own scheduling |
| Call an external service | `connectorDefinition`, trusted `ConnectorService` | Implement/register the provider, host endpoint and authorized connection |
| Save placement | Existing panel layout repository/settings | Store tool configuration and user data separately from geometry |

Stock monitoring should begin by composing these pieces. Add an atom only when a small general responsibility is actually missing; follow [CREATING-ATOMS.md](CREATING-ATOMS.md). A complete stock tracker belongs in application composition, with domain rules and services outside UI atoms.

## What the existing extension points mean

`base-content.mount(node, {dispose})` already hosts a trusted custom tool. `embed()` hosts a permitted website, and `runHTML()` hosts isolated HTML. These are different content paths with framing/sandbox limits; they do not automatically authorize access to the host’s accounts or connectors. See [RECIPES.md](RECIPES.md).

`compose(spec)` is a small declarative renderer for groups, selected readouts, charts and other listed kinds. It is not a complete tool schema: it does not define general data bindings, forms/actions, tool installation or persistence. Passing arbitrary API JSON to it will not produce a working application.

`dataDescriptor()` describes rows, fields, roles and basic states. It helps views choose representations. Field types cannot establish business meaning: a number could be a price, count or percentage. Declare units and mappings explicitly. Its current states are `ready`, `loading`, `error` and `missing`; richer freshness/partial-result behavior needs an application model or a separately reviewed contract extension.

`ConnectorService` already gives UI and future AI callers one execution path with validated inputs/outputs, host authorization, deadlines and cancellation. It needs real registered adapters and an authenticated host. Its tool descriptors are not an implemented AI/MCP transport. Merchant has application-specific Shopify/Whatnot integrations; those do not automatically connect accounts in the standalone Base program. See [CONNECTORS.md](CONNECTORS.md).

## Applying the inherited workflow to a tool

Use AGENTS and USE-CASE-DEVELOPMENT for mandatory steps and reuse evidence. The following adds tool-specific considerations.

1. **Write the brief.** State the outcome, users, essential interactions, data ownership, persistence, refresh needs and acceptance examples. Record unknowns instead of inventing requirements.
2. **Resolve capabilities.** Use the [shared discovery interface](ATOM-CAPABILITIES.md), inspect actual exports and callers, and produce a reuse/missing table like the one above. A search miss is not evidence of a gap.
3. **Research the source if needed.** Consult current official provider documentation. Verify the required operations, fields, coverage, timestamps, authentication, limits, costs and permitted use. Compare providers against this brief; do not select one just because it has a familiar name. Local/manual tools may require no external API.
4. **Define the data contract.** Choose stable record IDs, types, units, timestamps, source attribution, missing values and failure states. Specify any calculations and which layer owns them.
5. **Compose a labeled fixture.** Bind representative data to real kit components. Exercise empty, error, stale, partial and narrow-panel cases. Demonstration data must remain visibly identified.
6. **Implement the smallest real adapter.** Normalize provider responses outside the UI. Reuse the trusted connector executor when credentials/authorization are involved. Keep provider secrets on the trusted host. Reuse one source for full views, summaries and any AI reads.
7. **Bind lifecycle and storage.** Define activation/disposal, cancellation, refresh policy, cache scope and persistence. Late responses must not overwrite a newer selection. Minimizing a panel keeps its content mounted; it does not automatically stop its requests. Decide what should keep running.
8. **Verify and document.** Check actual interactions, source failures, request cancellation, reload and cleanup. Record fixture versus live-provider evidence separately. Update the owning contract and status; publishing remains a separate operation.

Recommended AI handoff format:

```text
User outcome:
First usable version:
Existing components and source files:
Missing UI behavior, with reason existing pieces cannot supply it:
Required data and proposed normalized records:
Provider research and official sources, if applicable:
Ownership, storage and connection decisions still needed:
Refresh, errors, freshness and lifecycle:
Implementation layers/files:
Acceptance scenarios and verification limits:
```

## Worked example: stock watchlist

The following is a proposed first implementation, not an installed tool or selected provider.

Use a searchable watchlist and selected-symbol detail panel. Supply price, currency, daily absolute/percentage change, quote timestamp, feed coverage/delay and recent history. Changing the selected instrument updates the detail view and summary together. Start with explicit refresh and an agreed update policy; continuous streaming can follow if the actual use requires it.

| Work | Existing foundation | New implementation |
|---|---|---|
| Find instruments | Combobox/search controls | Symbol search adapter and stable instrument IDs including venue where needed |
| Read latest prices | Connector dispatcher, readouts | Read-only quote operation; normalized price/currency/time/source fields |
| Read price history | Chart shell and SVG marks | Historical-data operation; normalized timestamps/OHLC/volume and range mapping |
| Keep a watchlist | Collection UI, buttons | Watchlist model and chosen persistence/ownership |
| Handle refresh/failures | Source subscriptions, feedback atoms | Shared request/cache controller, cancellation, rate-limit handling and stale status |
| Monitor conditions | Form controls, thresholds, banners | Rule model/evaluator and notification delivery, only if requested |

A quote record should distinguish instrument identity, price currency, provider quote time, fetch time, comparison price/session and feed mode. A price-history record should state its interval, timezone and adjustment basis. An API’s `2.5` change percentage must be normalized if the display expects `0.025`; the existing percent formatter consumes fractions. Missing prices are missing, never zero.

Potential kit improvements should come from the fixture. Two code-level details already deserve acceptance checks: `dataView()` currently represents percentage fields with a meter, which may be unsuitable for signed market changes; the legacy metric/summary currency formatter uses whole units, while `formatValue()` supports fractional precision. Stock-price displays should choose the appropriate formatter and test precision across full and minimized views. Candlesticks exist, but trading-terminal-scale performance and interactions have not been established; chart domains, time gaps and data volume need testing.

Market-data research matters before promising “live stocks.” For example, [Alpaca documents different IEX and consolidated market feeds](https://docs.alpaca.markets/us/docs/about-market-data-api), while [Alpha Vantage documents quote entitlements and delayed data](https://www.alphavantage.co/documentation/). Verify current coverage, limits, pricing and distribution terms for the intended personal or shared product. These are research examples, not a provider recommendation or enrollment.

Watching while the tab is open can use an application controller. Alerts that must fire while the computer/tab is closed require an always-running service plus stored rules and a delivery channel. Drawing a threshold on a chart does not provide that service. Account balances, transactions and portfolio returns would add their own data/model work beyond this watchlist.

## A future “Add a tool” field

A useful product flow would be:

```text
Describe what you want
  → AI/developer checks the component catalog and asks necessary questions
  → inspect a proposed tool, required connections and unresolved capabilities
  → preview with labeled example data or an authorized real source
  → add the reviewed tool to the workspace
  → edit its configuration later
```

The text field and preview can use existing atoms. The substantial new work is the contract and controller behind them:

- A tool registry identifying trusted implementations, versions, configuration schemas and capabilities.
- A validated tool specification describing instances, selected views, declared source bindings, permitted actions and summary mappings.
- A host that mounts registered tools, routes actions through authorized services, and disposes their subscriptions and requests.
- Persistence for installed tool instances/configuration, separate from panel geometry and domain records. Choose local versus account/workspace storage explicitly.
- An AI planning path that produces inspectable specifications and reports unsupported capabilities. API research and new adapter implementation are development steps, not something the existing connector definitions already perform.

This is a proposal. Existing data-only descriptors and `compose()` can inform it, but they should not be presented as a finished runtime plugin system. Distinguish configuration of registered capabilities from installing newly generated code; source installation needs its own reviewed lifecycle.

The stock example remains a proposal, not an active development task. The current spine selects actual work; existing addon recipes and discovery interfaces are documented separately.

## Evidence for this review

Read the source contracts, registries, composition/descriptor/rendering modules, connector dispatcher and summary behavior. Ran `node --test tests/connectors.test.mjs tests/foundation.test.mjs tests/layers.test.mjs tests/summary.test.mjs`: 30 passed, zero failed. These establish the tested foundations; no stock adapter, tool builder, persistent watchlist, live market feed or background alert service was implemented or tested in this review.
