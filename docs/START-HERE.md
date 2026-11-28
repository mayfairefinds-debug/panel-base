# Project map

For current work and the next narrow task, read [SPINE.md](SPINE.md). Capability development and delivery acceptance proceed independently.

Current product/site brief: [Panel Base and the linked shops](PRODUCT-DIRECTION.md). The Base workspace now introduces capabilities and provides an Apply-driven sample made from shared display atoms.

This repository contains two independent programs: Panel Base at `http://127.0.0.1:4174` (`npm start`) and Merchant’s Square at `http://127.0.0.1:4173/merchant.html` (`npm run start:merchant`). `npm run start:all` starts both. Shared kit changes reach both programs from the same files. Read [program boundaries](PROGRAMS.md) and [general grouping/function slots](PANEL-GROUPS.md).

Read this first. The live acceptance list is [Atom library master checklist.md](<Atom library master checklist.md>); its machine-readable source is `dist/checklist.js` (194 entries, seven layers).

| Want to… | Open | Read / edit |
|---|---|---|
| Turn an idea into a tool, including a stock watchlist | `/library.html` for reusable pieces | [Building tools: people and AI guide](BUILDING-TOOLS.md); current capabilities, missing bindings/services and a proposed Add a tool flow |
| Inspect/publish the live Base program | https://panel-base.site; `npm run publish:status` | [Explicit local-to-live publishing](PUBLISHING.md); `prepare:deploy`, authorized `deploy:base`, `verify:live` |
| Package Panel Base for download/static hosting | `npm run package:base`; artifacts in `releases/` | [Standalone distribution](DISTRIBUTION.md), `scripts/package-panel-base.mjs`; `npm run verify:package` |
| Continue the Merchant’s Square rebuild | `/merchant.html`: account, inventory/photos, Add inventory, Queue & review | [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md), [existing workflow migration](WORKFLOW-MIGRATION.md) |
| Preview tokens, packs and future monetization | Appearance & header → Token & pack preview | [MONETIZATION.md](MONETIZATION.md) |
| Add a profile/player shell or communication methods | Workspace top-right icons | [PROFILE-COMMUNICATIONS.md](PROFILE-COMMUNICATIONS.md) |
| Review integrity / connector direction | `/library.html#extensions` | [INTEGRITY-REVIEW.md](INTEGRITY-REVIEW.md), [CONNECTORS.md](CONNECTORS.md) |
| Add information/editing to a field or atom | `/forms.html` | [INPUT-INFORMATION.md](INPUT-INFORMATION.md), `components/input-information.js` |
| Take versatile notes | `/notes.html` | [NOTE-WIDGET.md](NOTE-WIDGET.md), `core/notes.js`, `components/note-widget.js` |
| Test camera, mic or pen | `/peripherals.html` | [PERIPHERALS.md](PERIPHERALS.md), `platform/peripherals.js`, `atoms/ink.js` |
| Create an atom correctly | `/library.html#extensions` | [CREATING-ATOMS.md](CREATING-ATOMS.md), `extensions.js`, `extension-demos.js` |
| Inspect every entry | `/library.html` | `dist/checklist.js`, `library-demos.js` |
| Understand the layers | `/layers.html` | [LAYERED-KIT.md](LAYERED-KIT.md), `layers.js` |
| Test small information / flyouts | `/atoms.html`, `/system.html` | [INFORMATION.md](INFORMATION.md), [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md) |
| Use a part elsewhere | Individual module | [KIT-API.md](KIT-API.md) |
| Add / change a system | Its contract | [SYSTEMS.md](SYSTEMS.md), [AGENTS.md](../AGENTS.md) |
| Check current facts | — | [STATUS.md](STATUS.md), [VERIFICATION.md](VERIFICATION.md) |

## Work loop

1. Find the owning layer and read its contract. Inspect callers and tests.
2. Write the trigger, expected result, invariant, and failure behavior. Ask about material missing behavior; do not invent data ownership or permissions.
3. Change that owner. Dependencies point toward earlier layers. Presets remain data.
4. Add an example to the registry/demo factory. Preserve existing IDs; grouped variants stay one original sheet entry.
5. Run syntax, pure tests and relevant browser contracts. Update status with observed evidence and limits.

## Commands

`npm start` serves `http://127.0.0.1:4174`; no build or dependency installation is required. `npm run check` checks JavaScript. `npm test` runs pure contracts and the dependency graph test. `/library-checks.html`, `/atom-checks.html`, `/verify.html` run real-browser contracts. Optional `npm run test:browser` also drives real keyboard/page scenarios; see VERIFICATION.md for development-tool configuration.

## Boundaries

`core` is browser-independent. `platform` owns browser I/O and lifecycle hooks. `atoms` own general UI semantics. `display` owns general data representations. `charts` consume those parts. `components` compose workspace tools. `effects` are optional. `presets` contain configurations. Root page modules connect sources, state and the kit.

Accounts, authorization and real business feeds are future service layers. Local layouts store geometry; they never replace note inputs. Demonstration numbers are sample data.

Future platform direction: [customer sites, portable exports and inherited updates](PLATFORM-SITES.md) records the 2026-11-14 proposal and implementation boundaries.

Research: [React, portability, complete installers, performance and inherited updates](PLATFORM-RESEARCH.md) compares official documentation and existing projects before framework/export implementation.
