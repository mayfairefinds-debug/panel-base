# Documentation maintenance rules

The reader path is **[OVERVIEW](OVERVIEW.md) → one [part](parts/01-KIT.md) → the specific existing contract → the specific [update](updates/README.md)**. Keep the overview around two readable pages. Avoid parallel 'master plans', copied API descriptions and dated status pasted across multiple files.

1. **Source of truth:** code and executable tests determine implemented behavior; existing contracts declare intended behavior; dated status is historical evidence. Mark conflicts as needing verification, never silently guess.
2. **Single owner:** every stable fact belongs to one part or detailed contract. Other files link to it. Reuse existing docs, don't create a second explanation.
3. **Distinguish states:** `implemented`, `tested in fixture`, `observed live`, `planned`, `deprecated`; never collapse them into 'done'.
4. **Change with code:** update an API/contract when its behavior changes and append one concise update with files, tests, and limits. Keep migration instructions alongside breaking changes.
5. **Examples must work:** reference real exports and runnable scripts, not invented functions or outdated commands. When adding public interfaces, include inputs/outputs, errors, lifecycle and at least one tested example.
6. **Agents:** use root [AGENTS.md](../AGENTS.md), start with overview, then read only the owning part and linked contracts. Run relevant tests. Never auto-publish, delete historical docs, or modify merchant records as 'documentation cleanup'.
7. **External docs:** use up-to-date, version-matched vendor docs (including Context7 when available) to validate external APIs; PanelBase's own code remains the authority for its internal APIs.

Useful methodology: [Diátaxis](https://diataxis.fr/) separates tutorials, task guides, reference and explanation. [Write the Docs](https://www.writethedocs.org/guide/) recommends user-focused, maintainable documentation. This organization applies their principles without requiring a disruptive file renaming.
