# Dataset Explorer panel-tool

Inherits [PANELBASE.md](../PANELBASE.md), [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md) and [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md). Status: bounded implementation candidate; independent admission and shared-development acceptance pending.

## 1. Purpose and trigger
Open an independent Dataset Explorer, supply a dataset or sets of datasets, inspect and analyze them, and optionally expose results to other tools. A conventional searchable data view is a primary use, not dependent on Flowchart. The owner chooses what information and operations to use.

## 2. Required behavior
- Select explicitly available datasets or import supported files through the host. Inspect source identity, revision, fields, types, row counts, units, null/unknown and provenance. Report unsupported formats and malformed records rather than fabricate values.
- Browse, search, filter, sort and select records; choose compatible existing table/chart/matrix/other displays without losing source or selection. Show missing, empty, loading, error and partial states distinctly.
- Relate multiple sources by explicit mappings/keys; expose duplicates, unmatched records, ambiguous joins and incompatible units. Never silently guess identity or turn unknown into zero.
- Define a question or analysis operation; show parameters, sources, assumptions, method, results and exclusions. Support descriptive, comparison, conditional calculation, coverage, correlation, combination search and optimization as staged requirements. Distinguish exact computation from heuristic/AI inference; show search bounds and whether exhaustive.
- Negative analysis is a first-class request against inputs, method or results: identify missing fields/sources, gaps in coverage, confounders, counterexamples, invalid assumptions, untested combinations, contradictory results and sensitivity. Separate proven defects, suspected gaps and unknowns; provide evidence and suggested next checks. Do not claim absence of unseen data without a reference universe.
- Display results as records, charts or matrices; make structured results reusable as input to another analysis or Flowchart. Preserve lineage, source revisions, parameters and status. No source mutation by default.

## 3. Optional / conditional
AI-assisted questions, external connectors, large-data streaming, scheduled refresh, advanced simulations, editable data and export formats depend on existing host capabilities and separately authorized requirements. Manual exploration works without AI/network. Users may choose named pools of inputs/results; use existing collection or source constructs if suitable. Analysis may be run directly or as an explicit Flowchart operation, not a mandatory graph. No automatic cross-context joins or paid calls.

## 4. Inputs, outputs and ownership
Inputs: supplied scoped source descriptors, records or collection references, explicit mappings, analysis parameters and constraints. Output: structured result dataset or view with stable identity, lineage, method/assumptions, coverage, warnings, and completeness. These are conceptual requirements, not a replacement descriptor or universal schema. Host owns import, permissions, storage and writes; core owns pure deterministic rules/calculation; existing display and components own UI. Analysis may be reusable independently of panel housing. Preserve independent instance state and explicit shared context.

## 5. Reuse evidence and gaps to investigate
Canonical checklist already contains Table/List/Tree, renderer and layout switching, descriptor, chart resolver/shell, heatmap, scatter, flow link, Sankey and export. Extensions include collection-query, collection-search, item-collection, record-comparison, collection-builder, collection-completion and conditional-calculation. Inspect related-records/list-matching, discovery/invocation and existing DataChannel/source contracts. Use exact typed IDs and known/unknown handling. No-match is not a gap decision; inspect source/tests and document why composition is insufficient before any reusable addition. General join/combinatorial execution and negative analysis contracts not yet audited exhaustively.

## 6. Failure, lifecycle and access
Validate imports and operations; preserve original data and drafts on failure. Explicitly report resource limits, truncated results, invalid mappings, unauthorized/unavailable sources and cancellation. Bind results to captured source revisions; stale responses cannot replace newer selection or another instance. Host decides persistence and dirty rebind behavior; use existing scoped context contracts. Closing, grouping or selecting a panel never runs analysis or changes authorization. Dispose owned listeners/workers/requests; no assumed background execution.

## 7. Acceptance and delivery
DE-01: ordinary source browser with search, filtering, typed display, chart/matrix selection, two independent instances and visible errors. DE-02: explicit multiple-source relationships and reusable derived results. DE-03: bounded deterministic calculation/combination analysis, provenance and result display. DE-04: negative analysis, with known gaps and planted counterexamples; optional AI separately. FC/DE integration uses explicit source and capability bindings, not grouping as transport. Verify with two unrelated synthetic domains, desktop/mobile, keyboard, lifecycle and permission boundaries; no implementation/test claim.

First use case: PokeMMO Pokémon, move, learnset, ability, item, usage and battle-rule datasets. Find legal stacking/multiplying effects, resource loops, action compression, passive damage, uncommon synergies and counterexamples; compare setup cost, legality, coverage and opponent matchups. Data completeness, current mechanics, bans and usage must be verified rather than assumed. Preserve low-usage candidates; popularity is optional weighting, not exclusion. Second use case: inventory products/costs/sales with missing fees and counterexamples to margin estimates. Domain mappings/rules remain outside universal tools.

## 8. Open decisions
Initial file types, source adapter shape, joins and relationship UI, calculation and search limits, AI provider/consent, result persistence, export and cross-source permissions. Determine reuse before specifying APIs or introducing services.

## Current bounded DE-01 candidate

`components/dataset-explorer.js:createDatasetExplorer(source,{onSelect})` consumes a host subscription carrying `{scopeId,revision,datasets}`; datasets have unique explicit IDs and use existing descriptors. Scope is required; duplicate record/source IDs reject visibly. Search and typed sorting reuse queryRows/table; explicit field filtering, record inspection and compatible chart selection use the same filtered record set. Table view state persists through representation/source updates. `partial:true` is host-supplied coverage evidence, not a new descriptor state. Descriptor loading/error/missing/empty states are reused. Selecting reports `{scopeId,sourceId,recordId,revision}` and writes no records. Scope replacement clears selection/query; independent instances retain their own state. Disposal detaches the supplied subscription.

The game host projects existing project records into descriptors. Pokémon and inventory are synthetic fixtures of the same portable composition, not verified game data. Native scenarios cover desktop/mobile query/filter/sort/selection, representations, scope replacement, errors, independent lifetimes and disposal. Actual revision-bound outcomes are in STATUS. No registry entry, advanced analysis, arbitrary import, implicit joins or source writes. Independent reusable composition admission remains pending; implementation is not accepted shared development.
