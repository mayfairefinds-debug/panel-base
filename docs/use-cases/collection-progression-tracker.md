# Collection and progression tracker

Status: proposed use case; not implemented. Spine integration pending review against current development branch. Do not interrupt existing release work.

## Intent
A user can track a collection against a catalog, see what is missing in the current context, and plan the least-cost path to completion. PokeMMO Johto is the pilot, not a core dependency. The user chooses panels, grouping and views; do not hardcode a workspace.

## Reusable capabilities
- Catalog records with stable IDs, aliases, attributes and provenance.
- Context-to-item relationships (many-to-many), ordered contexts, availability conditions and prerequisites.
- User-owned progress records separate from catalog: acquired, registered, current quantity, level, completed, unknown. One update propagates to every view referencing the same ID.
- Directed progression graph with branching paths, conditions, costs and optional alternatives. Rank by known remaining cost, never equate unknown cost with zero.
- Filter, search, sort, checklist, progress counts, detail flyout, queue and graph views. Reuse existing atoms and panel/flyout contracts before introducing new ones. Flyouts are panels and may contain other flyouts.
- Local persistence, versioned JSON import/export, validation, undo and explicit reset. Host owns storage and synchronization; embedded memory-only runtime must remain supported.

## Pilot: Johto completion companion
Views: route order, Pokédex, missing, evolution queue, item detail. Route records include encounter method, time of day, access requirements and source/version. Evolution records include target species, level, growth curve, friendship, trade, held item or stone requirements. Keep registered species distinct from currently owned specimens. Catching or evolving a specimen registers the resulting species without erasing previous registration. Do not infer prior catches from evolved forms. Sort evolution queue by remaining XP where known; show non-XP prerequisites separately. Support manual current level/XP entry. Route completion counts unique eligible species and exposes unavailable/unknown encounters separately.

Pilot seed from conversation: Rattata, Hoppip, Sentret, Hoothoot and Pidgey checked in the prototype. Treat screenshot-derived inventory as provisional and ask user to confirm. Dataset must be verified against PokeMMO-specific sources; ordinary HGSS data is not authoritative. No complete verified dataset is supplied by this document.

## Host and overlay boundaries
Start with standalone mobile-friendly manual companion; then reuse as a Panel-Base workspace or embedded addon. Optional OS overlay/context adapter is a separate future host capability, subject to platform permissions and game rules. No game injection, automated inputs, memory reading, or anti-cheat bypass. Manual context selection is sufficient for MVP. Screen/context capture is not authorized by this spec; assess separately before implementation.

## Delivery sequence
1. Audit existing atoms, catalog, selection, list, graph, persistence and panel contracts; map gaps to spine rather than duplicate features.
2. Implement only missing generic capabilities with fixtures unrelated to Pokémon as well as pilot fixtures.
3. Assemble mobile pilot using verified data and manual context selection; support offline progress and export/import.
4. Evaluate reusable host adapters and overlay integration separately; preserve current sellable website addon release scope.

## Acceptance checks
- Check an item in one context and observe it checked in every other context without duplicate progress records.
- Missing filter and counts update immediately; reload restores progress in a persistent host.
- Branching evolution and non-level requirements remain visible; unknown costs are not ranked as free.
- Import/export round-trip preserves IDs and progress; invalid records do not silently overwrite data.
- Catalog update preserves user progress by stable ID and reports unresolved IDs.
- Same capabilities support a trading-card collection and a generic prerequisite checklist without Pokémon-specific core code.
- Mobile controls remain usable beside a game; no game interaction required.

## Spine note
Cross-reference collection tracking, contextual relationships, progression graphs, host persistence and future OS overlay adapters. Assign canonical IDs only after inspecting the current spine and reuse audit. This document is a proposed use case, not a claim of implementation or verified game compatibility.
