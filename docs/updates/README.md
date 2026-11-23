# Updates: short, specific and linked

**One update = one coherent change**, not a rewrite of every document. The detailed documentation under `docs/` remains accessible, but this folder is for **new updates only**, not a bulk copy of old status history.

When work changes behavior, create `YYYY-MM-DD-short-subject.md` with at most these five headings:

```md
# YYYY-MM-DD — One-line change
Part: [Workspace](../parts/02-WORKSPACE.md)
Changed: paths of the changed code
Why / behavior: observable result and invariant
Verified: exact commands and outcomes; include skipped/live limits
Follow-up: remaining issue, or none
```

If the change modifies a stable contract, update **one owning part** and its linked detailed contract in the same PR. Put dates/evidence here, not repeated into every part. Prefer editing an existing update in the same change rather than creating five tiny duplicate updates.

Historical evidence remains in [STATUS](../STATUS.md). Do not mark older documents 'obsolete' without comparing their claims against the current code.
