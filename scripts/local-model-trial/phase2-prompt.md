Start at docs/SPINE.md. Follow the project's documented process to create or update a Space from the request below. Respect the permitted environment and ask for any owner decision required by the documentation.

You have access to the filesystem and shell. Use the project's documented discovery commands:

- `node scripts/registry-query.mjs spaces` — list all registered Spaces
- `node scripts/registry-query.mjs tools --search "term" --limit 5` — search tool registry
- `node scripts/registry-query.mjs tool <id>` — inspect a specific tool entry
- `node scripts/capabilities.mjs search "term" --limit 5` — search capability catalog
- `node scripts/capabilities.mjs inspect <id>` — inspect a capability
- `node scripts/capabilities.mjs refs <id>` — find references to a capability
- `npm run spine:find -- "term"` — route a term to its owning contract

Read the files these commands point you to. Do not guess what tools or capabilities exist — query and inspect them.

## Space brief: Analyst

Name: Analyst
Description: A workspace for exploring data, mapping relationships, documenting findings and running calculations.

Wants:
- Query and filter tabular datasets to find patterns
- Map relationships and processes as visual flowcharts
- Take notes linked to what I'm looking at
- Run what-if calculations on the data I'm exploring

Exclusions:
- No code execution or scripting engine
- No external database connections
- Not a spreadsheet replacement

Host: Panel Base workspace (browser)
Source: existing project data

## What to produce

Work through the documented Space planning tasks in order. For each task, write your output clearly labeled. When you need to discover existing tools, actually run the discovery commands and read the results. When a task says to search before declaring a gap, search. If you find that existing tools satisfy the requirements, say so — do not invent work for tools that already exist.

Write all outputs to a single file: `scripts/local-model-trial/results/phase2-analyst-output.md`
