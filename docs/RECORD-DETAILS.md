# Supplied record display recipe

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Phase 1, local only, 2026-11-27. Trigger: the caller supplies a record or chooses a fictional record in the existing library/addon installer. Result: existing value, list and dated-chart primitives render the supplied attributes, reference comparison, history, read-only source options, evidence and events. No provider, account, persistence, commerce action or live timer is added.

## Ownership and reuse

- `core/reference-comparison.js`: the one genuinely new capability, `compareReference(observed,reference)`. Registered once in `extensions.js` as `reference-comparison`. `core/statistics.js` compares binomial proportions; existing Merchant pricing code owns domain-specific price/approval snapshots. Neither implements this strict quantity comparison.
- `core/record-details.js`: bounded data validation/copy for the recipe; no DOM, I/O or domain labels.
- `components/record-details.js`: composition of existing `keyValue`, `stat`, `delta`, `status`, `list`, `table`, `dataDescriptor`, `renderChart`, `relativeTime`, native disclosures and safe links. This recipe does not register those capabilities again or introduce a new atom.
- `presets/record-examples.js`: fictional card, jewelry and equipment configurations. All industry details stay here. The three fixtures use the same neutral record schema and renderer.
- `extension-demos.js`: existing library example mechanism with a native sample selector. `library-checks.js` exercises shared behavior.
- Existing `embed/manifest.js`, `runtime.js`, `builder.js`, `package-embed.mjs`: additive support for optional `feature.record`. Same panel/flyout type, canonical panel ID, runtime, instance lifecycle, editor, export, loader and dependency-closure packager. No alternate systems or registry.

The completed PB-EM-001–006 baseline is preserved in STATUS.md and `.local/hobby-baseline/` (source hashes, original ZIP and verification logs). Earlier text/link manifests remain valid and the 51 addon checks remain in the expanded runner. Local new artifacts are prepared separately so the baseline ZIP remains available.

## Quantity comparison

```js
import { compareReference } from './core/reference-comparison.js';
const result = compareReference(
  { value: 24, currency: 'USD', unit: 'item' },
  { value: 30, currency: 'USD', unit: 'item' },
);
// {available:true, reason:'', difference:-6, ratio:-0.2}
```

Both values must be finite numbers. Numeric strings, booleans, null and missing values are unavailable; never zero by coercion. Currency codes (if supplied) must be uppercase three-letter codes; units/currencies must match exactly, with at least one dimension supplied. No unit conversion or exchange rate is inferred. Incompatible or overflowing inputs return `{available:false,reason,difference:null,ratio:null}`. Signed difference is observed minus reference. Relative difference is difference/reference only for a positive reference; zero/negative references retain the absolute difference and return a null ratio with an explicit reason. Results are frozen. Rounding is presentation through existing `formatValue`, not binding quote or accounting math.

Favorability is a caller choice. No direction is inferred from a shop, price or domain. The recipe uses existing colored `delta` only for explicit `favorable:'up'|'down'`; otherwise it shows a neutral signed percent. Source, as-of and the required source-supplied stale flag remain visible. The addon never declares an old reference current or checks an external source.

## Neutral record contract

`recordDetails(input)` returns a defensive normalized copy; `createRecordDetails(input)` validates, returns a native section and exposes idempotent `.dispose()` for chart listeners. The caller owns its removal. No source is changed. Unknown configuration fields fail explicitly.

Required `fields` and `values` supply an ordered list of `{key,label,type,currency?,unit?}` and matching primitive values. Supported types are text/category, number/currency/percent, boolean and date. Currency fields require an explicit currency. At most 24 unique ASCII-letter-led keys, each up to 64 characters; labels up to 200 characters, text values up to 2,000. Incorrect primitive types normalize to null and render as an em dash; zero and false retain their actual meanings. No HTML or executable expression is accepted.

Optional sections:

| Key | Supplied data and behavior |
|---|---|
| `asOf` | Snapshot timestamp or null. Explicit, static reference for approximate relative event timing; no clock assumption or interval. |
| `comparison` | `observed` and `reference` each `{label,value,currency?,unit?}`; `source`, `asOf`, required boolean `stale`, optional `favorable` (null/up/down). Source/as-of may be null and display Unknown. |
| `history` | `{label,type,currency?,unit?,rows:[{date,value}]}`; at most 120 chronological timestamped rows. Missing/invalid numeric values remain null; no interpolation or fabricated zero. Original timestamps remain in the accessible sample table, including offsets. An all-missing series shows No numeric samples. |
| `inspection` | Optional bounded image references, single/compare view and explicit initial selections; existing image/native-control composition with Fit/Zoom/Reset, native scrolling and cleanup. [UC-06 contract](IMAGE-INSPECTION.md). |
| `completion` | Optional `{label,mode?,targets?,present?}` for exact unique-ID or explicit count-quantity completion. Same `collectionCompletion` validation; no percentage/progress for an empty target, separate missing/unrelated/surplus and duplicate diagnostics. [Full UC-08 contract](COLLECTION-COMPLETION.md). |
| `variants` | `{fields,rows:[{id,values,available}]}`; at most 24 unique source IDs with availability true/false/null. Comparison only: explicit unavailable/unknown states and source identity, no selection, reservation or cart state. |
| `assessment` | `issuer`, `method`, `result`, `reference`, `date`, `verified` (true/false/null), optional HTTPS `url` without credentials. Unknown stays unknown; verification is explicitly source-supplied. No certification lookup or star rating. |
| `events` | Up to 24 `{label,start,end,timeZone,status}` entries. `status` is scheduled/cancelled/unknown, timezone is explicit and validated with Intl. Start/end may be null; an end requires start and cannot precede it. Render full date/time/zone, cancellation and unknown timing in native lists. |

Configuration timestamps require a valid ISO date and time with explicit Z/offset; ambiguous local strings and invalid days are rejected. Nullable dates do not become the Unix epoch. Date field values that are invalid normalize to missing. Event display uses the supplied Intl-supported zone (the examples use IANA zones); exact history/source timestamps retain their supplied offset. Relative timing is approximate and labeled “at snapshot”; cancelled events stay cancelled. No countdown capability is registered.

## History and isolated addon styles

The dated chart uses existing `renderChart` with a date x-field, preserving irregular spacing and null gaps, plus existing `table` in a native disclosure. `chartShell` was audited but not used: its context menu can create body portals, and its Copy link action assumes `layers.html` on the host. Adapting that shell is unnecessary for this display-only recipe. Chart listeners are disposed on replacement, failed setup and addon disposal. Ordinary panel move/resize/dock/minimize retains the mounted recipe.

Existing library styles are derived into `embed/record.css` inside a CSS `@scope ([data-record-details])`. The packager regenerates this scoped stylesheet from canonical `library.css` without its root imports. It is loaded only inside the owned outer shadow root. This prevents library resets/reduced-motion rules from changing panel chrome or the merchant site. Existing derived tokens remain authoritative; no new shared control or copied hand-maintained stylesheet is introduced. CSS `@scope` support is required for the embedded recipe styling; current Chrome is verified here, other engines/physical devices are not newly certified.

## Using the existing addon

```js
import { mount } from './embed/loader.js';
const instance = await mount({ target: document.body, manifest: {
  version: 1, theme: 'light', features: [{
    id: 'details', type: 'flyout', catalogId: 'workspace-panels-3',
    title: 'My supplied record', text: 'Public information only.', placement: 'right',
    record: suppliedPublicRecord
  }]
} });
// Existing instance.update(nextManifest) and instance.dispose() apply unchanged.
```

The existing native **Supplied record recipe** selector on `/embed/index.html` chooses clearly labeled sample configurations; Apply preview, JSON download, HTTPS installation code and removal use the already implemented mechanisms. Owners choose fields by editing the exported public schema; there is no additional industry editor. Omit `record` for the original text/link addon. The existing 32 KiB manifest limit still applies, including all recipe data. Updating validates before replacing content; an invalid record preserves the old mounted instance. Never put private inventory, costs or user data in public configuration. State stays in memory; the site/source owns data and any future secure transport.

## Verification and next boundary

`tests/reference-comparison.test.mjs`: strict dimensions/values, overflow, zero/negative references, normalized/copying/bounded schema, timezone/URL rejection and addon roundtrip. `library-checks.html`: the three-domain recipe, missing history gaps and honest reference states. `npm run verify:embed`: all original checks plus actual extracted-package preview/export/remount, source options, lifecycle retention, zero/incompatible references and narrow layouts for each domain. Full suite and extracted Base-package regressions remain required; exact receipts are in SPINE.md and STATUS.md.

Native Shopify product options and hidden variant form IDs remain authoritative (`snippets/product-options.liquid`, `snippets/product-buy.liquid`). Source inspection is not live commerce acceptance. No Shopify source or provider was changed. Square/site delivery acceptance proceeds independently; it does not block the next universal capability audit. UC-08 is now implemented additively through the [approved two-mode collection completion contract](COLLECTION-COMPLETION.md). UC-06 now adds the owner-approved [read-only inspector](IMAGE-INSPECTION.md) after its reuse audit. UC-09 now supplies optional `matching` through the [quantity-aware list contract](LIST-MATCHING.md), reusing this same recipe and addon flow. Next: queued UC-15–18 reuse/ownership work in [CAPABILITY-QUEUE.md](CAPABILITY-QUEUE.md). Provider actions, persistence, countdowns and live installations remain outside Phase 1.

Optional `builder` configures the [UC-15 ordered collection draft](COLLECTION-BUILDER.md) through the same record validator/renderer and addon pipeline. The renderer owns builder disposal and keeps existing inspection/history content order intact. Public JSON/export contains configured initial entries, not silently saved transient drafts. Apply snapshots are session-only unless a host explicitly supplies saving; no storage or original-source mutation.

Optional `recordComparison` adds [UC-16 mapped record comparison](RECORD-COMPARISON.md) without changing the earlier `comparison` reference-math schema. Its renderer is appended after existing content and owns inspection cleanup. The original `recordDate` export remains compatible; its unchanged implementation now lives in shared core/record-date.js. Existing record/addon validation, source update and configured export remain authoritative.

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
