# Project — development spine

Single development entry point. Track work items, term routing and branch state in this file. The Spine View space parses this structure to display a navigable development dashboard.

## Work index
States: idea, planned, active, candidate (code exists), verified (revision-bound acceptance evidence), integrated (accepted into shared development). Unknown is not success. Work IDs are not runtime capability IDs.

| ID | Work / aliases | State | Owning contract / evidence | Next gate |
|---|---|---|---|---|
| EXAMPLE | Example work item, hello world | Active | Docs, source | First verification |
| SETUP | Project setup, initial structure | Integrated | Architecture | Complete |

## Branch ledger

| Track | Branch | Inspected revision | State |
|---|---|---|---|
| Development | main | — | Current line |

## Term routing

Local deterministic lookup: `npm run spine:find -- "term"`. Remote agents can read the same table; no secondary registry or repository scan.
| Term | Owning contract | Source / discovery |
|---|---|---|
| Example, hello | Project docs | dist/app.js |
