# Declarative conditional calculation — UC-05 v1

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This is the owner-approved, additive pure calculation capability, not a collection engine, executable formula language, application pricing policy or required host arrangement. Current observed verification/review status belongs in SPINE/STATUS.

## Trigger, ownership and reuse

A caller supplies a declarative configuration and typed values; independently callable pure execution returns exact decimal-string/boolean results and explicit eligibility/reasons. Unknown, invalid, ineligible and valid states remain distinct. No source is mutated. The core has no clock, randomness, locale, DOM, network, storage or application imports. Auction eligibility, tiers, fees, bidding and provider actions stay in the existing Merchant application.

Discovery search/inspect/refs covered `extension-collection-builder`, `extension-reference-comparison`, `foundation-utilities-2`, `ui-inputs-2`, measures, record comparison, general composition and presets. Collection evaluation supports known-ID positive whole quantities and fixed constraints, not conditional expressions. Reference comparison supports differences/ratios with presentation-only rounding; measures render/clamp displays; formatting is presentation. Merchant auction calculations embed application policies. None supplies the approved typed expression graph, exact arithmetic, eligibility states and rounding stages. The owner explicitly approved this one new pure capability. Only extension `conditional-calculation` is added; all previous identities and the 194 baseline entries remain.

`copyFieldValue` is reused for supplied scalar/literal checks where its contract aligns. Existing descriptor copying is private and permits Date values, so it is not broadened or copied into a public validator; calculation-specific bounded data/schema checks stay private to this capability. Existing native input/select/field/button/toggle/layout and keyValue/formatValue displays supply the optional composition. No new atom or dependency.

## Independent core API and schema

Import from `core/conditional-calculation.js`:

- `conditionalCalculation(config)` validates, copies and deeply freezes a configuration. Malformed configuration throws before execution.
- `evaluateConditionalCalculation(config, suppliedValues={})` independently evaluates it and returns a deeply frozen JSON-compatible snapshot. Runtime input/domain failures return `invalid`, never fabricated values.
- `CONDITIONAL_CALCULATION_LIMITS` is the single frozen implementation safety-bound definition. Configuration cannot raise its limits.

Top-level required keys: `version:1`, `id`, `label`, `rounding`, `inputs`, `definitions`, `eligibility`, `outputs`. Unknown keys reject throughout. IDs match a letter followed by letters/digits/underscore/hyphen. Input and definition IDs share one unique namespace; output IDs and eligibility IDs each have their own unique namespace. References are exact IDs, not selectors, dotted paths or prototype lookups. Inputs and definitions alone can be referenced. All definitions, including unused ones, must be acyclic and valid.

Input variants:

- Decimal: `{id,label,type:'decimal',dimension:{unit,currency},min,max,maxPlaces}`. Bounds are decimal strings; precision is an integer 0–6.
- Boolean: `{id,label,type:'boolean'}`.
- Choice: `{id,label,type:'choice',options:[{id,label}]}` with unique exact option IDs.

Decimal dimensions explicitly contain both `unit` and `currency`, each string or null. Currency syntax is uppercase three letters. `{unit:null,currency:null}` explicitly denotes a scalar. No conversion, inferred currency or physical-unit algebra.

Expressions are exactly one of:

```json
{"ref":"inputOrDefinitionId"}
{"literal":{"type":"decimal","value":"1.005","dimension":{"unit":null,"currency":null}}}
{"literal":{"type":"boolean","value":false}}
{"literal":{"type":"choice","value":"cash"}}
{"op":"add","args":[{"ref":"amount"},{"ref":"adjustment"}]}
```

Definitions: `{id,expression}`. Eligibility: `{id,test,reason}`. Outputs: `{id,label,type,expression,dimension?,rounding?}`. Output types are decimal or boolean; decimals require a dimension, booleans prohibit one. Definition types are inferred from their fully validated expressions; output declarations must agree. All branches validate before any execution, including unselected branches and unused definitions.

Calculation rounding requires `{places,mode,stage}`. Optional output `rounding` may override `places` and/or `mode` only; it inherits unspecified fields. **Output overrides affect final-output rounding only.** They cannot override stage or change eligibility/intermediate calculations. This refinement was explicitly confirmed by the owner. Definitions therefore evaluate/cache once per invocation under one calculation-level intermediate policy.

## Numerical and structural safety bounds

| Limit | v1 bound |
|---|---:|
| Absolute input/literal/intermediate magnitude | 1,000,000,000 inclusive |
| Input/literal/output fractional places | 0–6 |
| Reduced rational numerator and denominator | 256 bits each |
| Inputs / definitions / eligibility checks / outputs | 32 / 64 / 16 / 1–16 |
| Expression depth, including expanded reference chains | 16 |
| Total expression nodes / operator nodes | 512 / 256 |
| Per-invocation visited nodes / executed operators | 512 / 256 |
| Configuration or supplied-data UTF-8 JSON size | 32,768 bytes |
| ID / label / reason / unit characters | 64 / 200 / 500 / 80 |
| Choices per input / variadic arguments | 1–16 / 2–8 |

The central implementation bounds also cap data nesting at 64, copied data nodes at 8,192 and decimal token characters at 18. These bound structural validation around the expression limits. Accessors are rejected without executing them; functions, symbols, exotic prototypes, sparse/custom arrays and cycles reject. Arrays must contain exactly the canonical own indices from `0` through `length - 1`, plus their native `length` property. Extra string/symbol properties and noncanonical index names reject; malformed arrays are never compacted or renumbered. Empty arrays remain valid where the schema permits them. Cumulative text is bounded before copying/serialization; the final byte check uses UTF-8. Only data properties are copied; there is no eval, code callback, source-code string execution or dynamic operator registry.

Decimal tokens are strings matching plain signed decimal notation: no whitespace, plus sign, grouping or exponent. Leading integer zeros reject except zero itself; negative zero is accepted and canonicalizes to unsigned zero on output. More fractional digits than declared reject even if trailing zeros. Native JS numbers are not silently coerced into decimal inputs. Missing or null inputs remain unknown; explicit undefined is invalid. Every supplied input ID and non-null value validates before eligibility, including inputs not needed by the selected branch. Unknown supplied IDs reject as invalid. Zero and false remain present values.

Native BigInt rational arithmetic is private. Fractions reduce after operations; reduced complexity and magnitude limits are checked before rounding. Overflow cannot be hidden by a later subtraction/minimum. Small exact values do not underflow: an explicitly rounded zero has `rounded:true`. No BigInt or internal rational object appears in public results.

## Operators and conditional rules

- `add`, `sub`, `mul`, `div`: two decimal arguments. `min`/`max`: 2–8 decimals.
- Add/sub/min/max and ordered comparisons require identical exact dimensions.
- Multiplication requires at least one scalar and retains the other dimension.
- Division by a scalar retains numerator dimension; identical dimensions cancel to a scalar. Other dimension combinations reject. Effective zero divisors are invalid.
- `eq`/`neq` require compatible types/dimensions. Decimal equality is exact rational equality; choices compare exact IDs; booleans remain booleans. No epsilon or coercion.
- `lt`, `lte`, `gt`, `gte`: two compatible decimals.
- `not`: one boolean. `and`/`or`: 2–8 booleans.
- `if`: boolean condition, then branch, else branch; branch types/dimensions must match statically.

Strict arithmetic/comparisons evaluate all operands. Invalid outranks unknown; known zero division is invalid even with unknown numerator. Otherwise unknown propagates; multiplying by zero does not erase unknown.

`if` evaluates the condition and only the selected runtime branch. Unknown/invalid conditions return that state without executing either branch. `and`/`or` evaluate left-to-right, stop on decisive false/true respectively, and propagate an encountered invalid operation. Unknown continues looking for a decisive value; without one the result remains unknown. Thus a skipped arithmetic error is not executed, but an invalid configuration branch always rejects validation.

All eligibility checks run in declared order with the calculation-level policy. Empty eligibility means eligible. Combined precedence: invalid, then any failed test means ineligible, then unknown, otherwise eligible. Outputs do not execute until eligible. Failed tests retain configured reasons; unknown/invalid checks retain diagnostics. A calculated boolean false is valid, not an eligibility failure.

When eligible, outputs retain their individual results; one invalid output does not erase an independent valid output. Overall status is invalid before unknown before valid. Definition caches, budgets and values are new for every invocation; references do not recompute a shared definition or reuse a previous call's values.

## Exact rounding and result representation

Modes: `halfEven`, `halfAwayFromZero`, `towardZero`, `floor`, `ceil`; signed ties are exact. At two places, 1.005 rounds to 1.00 half-even or 1.01 half-away; -1.005 rounds to -1.00 half-even or -1.01 half-away/floor. Floor/ceil mean mathematical directions, including negatives.

`stage:'output'` preserves exact intermediates. `stage:'operation'` quantizes every decimal arithmetic/min/max operation with the calculation policy. Inputs/literals/references are not implicitly pre-rounded; comparisons observe the effective arithmetic values. Each final decimal output is then rounded with its inherited/overridden final policy. For example, operation-stage 1/3 at two places stays 0.33 when a final override requests four places: 0.3300, not 0.3333.

Snapshot fields:

- `status`: valid, unknown, invalid or ineligible.
- `rounding`: calculation-level policy.
- `eligibility:{status,checks}`: eligible/unknown/invalid/ineligible; ordered checks include ID, pass/fail/unknown/invalid status, reason, diagnostics and rounding flag.
- `outputs`: ID, declared type, decimal dimension/final-rounding metadata, status, canonical fixed-place decimal string or boolean (null on failure/unknown/ineligible), `rounded`, and `{code,path,message}` reasons.
- `execution:{operations,nodes,definitions}`: bounded invocation counters for inspection, not a second execution API.

Formatting never feeds execution. Existing keyValue/formatValue displays show the canonical string with explicit configured currency/unit labels, preserving the exact result and chosen fractional places.

## Composition and demonstrations

`components/conditional-calculation.js:createConditionalCalculation(config,{values={},automatic=false}={})` is optional and independently mountable. It composes existing controls and displays, with an explicit Calculate submit action and an existing automatic-recalculation toggle. Mode is component state, never core configuration. Editing clears a stale result; automatic mode immediately reevaluates using the same pure function. Empty controls map to null; native bad input stays invalid rather than becoming zero. Unknown initial input IDs, wrong initial scalar types, accessors and decimal text that native controls cannot retain reject rather than silently changing meaning. Missing inputs use own-property lookup. Native form submission uses core typed validation so manual and automatic modes expose the same states.

The section exposes copied `.snapshot()` with values/mode/result and idempotent `.dispose()`. Disposal aborts owned event handlers and clears controls/results. The host owns content placement and disposal; existing panels preserve the same controls/results through movement/dock/minimize/restore. No persistence, provider action or source mutation.

`presets/conditional-calculation-examples.js` supplies three fictional domains to the same evaluator/composition: retail capped cash/credit estimate (60.00 USD), manufacturing material allowance (280.000 g), and education weighted practice score (86.0 points plus boolean threshold result). All rates, eligibility, terminology and rounding choices are configuration. No separate domain calculators. The existing extension demo selects these configurations; no new runtime, visual formula editor, registry family or required panel arrangement.

## Verification and review

UC-13 optionally composes this unchanged evaluator with existing DataChannel events in `components/conditional-calculation.js:createConditionalSubscriptions`. [Subscription configuration, consent, bounds and lifecycle](CONDITIONAL-SUBSCRIPTIONS.md) own transition/deduplication/delivery state; none belongs in the pure evaluator. The original manual/automatic calculation composition remains independently usable and unchanged.

`tests/conditional-calculation.test.mjs` covers exact decimal/rational limits, signed ties/modes/stages/overrides, unknown propagation, conditional branches, incompatible dimensions, eligibility precedence, reference cycles/depth, caching and invocation isolation, 512-node/256-operation boundaries, UTF-8 byte bounds and accessor/data-only rejection. Array regressions cover the `4294967295`/`4294967296` property reproduction, leading/interior/trailing holes, noncanonical names, extra string/symbol properties, accessor indices without invocation, valid dense/frozen/nonenumerable-index arrays and schema-permitted empty arrays. Existing library DOM checks cover all three domains, manual/automatic modes, instance isolation, stale-result clearing, disposal and housing continuity. The existing merchant browser runner invokes `scripts/conditional-calculation-scenarios.mjs` for native desktop/phone number/select/button/touch interactions and all result states. Full Node/layer/discovery/distribution regressions remain required. Protected independent review uses revision-bound reuse evidence; no automated check self-approves admission. No protected baseline/enforcement change is authorized.


## Authoring controls ownership correction

`components/conditional-calculation.js` also owns `createCalculationInputsEditor(value, changed)` and `createCalculationExpressionEditor(value, changed)`, returning `{root, read}`. These existing typed input/AST authoring controls were relocated unchanged from the game application root after independent architecture review. They edit draft data only; host validation, source binding, Apply and persistence remain with the caller. Existing decimal/boolean controls, Rule labels, operator choices, 32-row add bound and depth-12 UI choices are preserved. This correction adds no expression operator or evaluator, persistence or game mechanic. `game-fields.js` projects the existing game schema through them. Independent review/admission evidence belongs in the recovery packet.
