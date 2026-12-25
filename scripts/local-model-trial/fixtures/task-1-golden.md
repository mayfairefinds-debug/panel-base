## Space brief: Research Station

**Proposed key:** `research`
**Display name:** Research
**Description:** A workspace for exploring datasets, building flowcharts and taking connected notes alongside a preview of the selected item.

### Original wants
1. Browse and query tabular data with filtering
2. Draw flowcharts with nodes and connections
3. Take structured notes linked to data or flowchart nodes
4. See a preview/summary of the selected item

### Workflows
- Data exploration: open dataset → filter/query → inspect row → take notes
- Flowchart authoring: create flowchart → add/connect nodes → annotate with data references
- Note-taking: create note → link to data row or flowchart node → review linked items

### Host
Panel Base workspace (browser)

### Source / data ownership
Existing project data and user notes. No external import.

### Exclusions
- No code execution or scripting
- No external data import (use existing project data)
- Not a full IDE or database admin tool

### Unknowns
- Whether note-to-flowchart linking uses existing DataChannel or needs a new binding
- Whether "preview of selected item" is a separate panel or inline in each tool
- Exact dataset format expectations (existing descriptor tables vs. custom sources)
