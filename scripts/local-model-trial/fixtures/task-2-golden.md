## Workflows

| # | Action | Input / source | Intended result | Dependencies |
|---|---|---|---|---|
| W1 | Browse tabular data | Existing project dataset (descriptor tables) | Filtered/sorted view of rows | — |
| W2 | Query/filter data | User filter criteria on W1 view | Subset of matching rows displayed | W1 |
| W3 | Inspect a data row | Selected row from W1/W2 | Detailed preview of that record | W1 |
| W4 | Draw a flowchart | Empty canvas or existing graph | Visual flowchart with nodes and connections | — |
| W5 | Annotate flowchart node with data | Selected node (W4) + data reference (W1) | Node linked to a data row; visible link | W1, W4 |
| W6 | Take a structured note | Context from W1/W3/W4 | Note created, linked to source item | — |
| W7 | Review linked items | Selected note (W6) | See all data rows and flowchart nodes linked to this note | W6, W1, W4 |

## Derived tool candidates

| Requirement ref | Proposed capability | Purpose |
|---|---|---|
| W1, W2, W3 | Dataset browser/explorer | Browse, filter, query tabular data and inspect individual rows |
| W4, W5 | Flowchart editor | Create and edit flowcharts; annotate nodes with data references |
| W6, W7 | Connected notebook | Structured notes with links to data and flowchart items |
| W3 | Item preview | Show a detailed preview/summary of a selected item from any tool |

Note: W3 (inspect row) may be satisfied by an inline detail view inside the dataset explorer rather than a separate panel. W5 (annotate with data) is a linking feature within the flowchart, not a separate tool. The preview (W3) could serve both data rows and flowchart nodes.
