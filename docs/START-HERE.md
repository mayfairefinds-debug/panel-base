# Project map

For current work and the next narrow task, read [SPINE.md](SPINE.md). Capability development and delivery acceptance proceed independently.

Current product/site brief: [Panel Base and the linked shops](PRODUCT-DIRECTION.md). The Base workspace now introduces capabilities and provides an Apply-driven sample made from shared display atoms.

This repository contains two independent programs: Panel Base at `http://127.0.0.1:4174` (`npm start`) and Merchant’s Square at `http://127.0.0.1:4173/merchant.html` (`npm run start:merchant`). `npm run start:all` starts both. Shared kit changes reach both programs from the same files. Read [program boundaries](PROGRAMS.md) and [general grouping/function slots](PANEL-GROUPS.md).

[SPINE](SPINE.md) is the development entry point; the root [Panel-Base contract](../PANELBASE.md) governs all work. This page is a navigation guide. The live acceptance list is [Atom library master checklist.md](<Atom library master checklist.md>); its machine-readable source is `dist/checklist.js` (194 entries, seven layers).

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

Follow [AGENTS.md](../AGENTS.md) and the [use-case development process](USE-CASE-DEVELOPMENT.md); select the owning contract through SYSTEMS.md.

## Commands

`npm start` serves `http://127.0.0.1:4174`; no build or dependency installation is required. `npm run check` checks JavaScript. `npm test` runs pure contracts and the dependency graph test. `/library-checks.html`, `/atom-checks.html`, `/verify.html` run real-browser contracts. Optional `npm run test:browser` also drives real keyboard/page scenarios; see VERIFICATION.md for development-tool configuration.

## Boundaries

See [PANELBASE.md](../PANELBASE.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [PROGRAMS.md](PROGRAMS.md). Demonstration data and saved geometry are not authoritative business sources.

Future platform direction: [customer sites, portable exports and inherited updates](PLATFORM-SITES.md) records the 2026-11-14 proposal and implementation boundaries.

Research: [React, portability, complete installers, performance and inherited updates](PLATFORM-RESEARCH.md) compares official documentation and existing projects before framework/export implementation.
