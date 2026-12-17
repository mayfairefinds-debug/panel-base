# Real, Fake, or Who Knows? — Show document and feature audit

Audit date: 2026-11-22 (current development branch). Source documents existed in the user's ChatGPT conversation assets; this audit checks their topics against the repository. **Source DOCX files and original OBS PNG files are not being claimed as GitHub binaries.** Repo-readable companions were created in Markdown.

| Source artifact | Audit | Repository counterpart |
|---|---|---|
| `MayFaire_Real_Fake_or_Who_Knows_Show_Blueprint.docx` | 10-page show design read; eight stages, gear, test limitations, data architecture and four OBS scenes preserved | `docs/REAL-FAKE-WHO-KNOWS-SHOW-MASTER.md` |
| `MayFaire_Show_Host_Desk_Sheet.docx` | Host open/close, raw/interpretation separation, controls, stage prompts and filming checklist checked | `docs/SHOW-HOST-DESK.md` |
| `MayFaire_Real_Fake_or_Who_Knows_Template_Spec.md` | Ring preset, episode and test records, opening/final, polls and clips checked | Show master + `dist/merchant/investigation-episode.js` |
| `MayFaire_OBS_Production_Kit.zip` | Four OBS frame PNGs, lower thirds, evidence/comparison blanks and standalone HTML exist in conversation artifact; old static HTML is not live Merchant's Square | `docs/SHOW-GRAPHICS-ASSETS.md`; new live vector assets `dist/merchant/brand/*.svg` |
| `production_board.png` | Original illustrated direction reviewed: dark teal, gold filigree, crystals, ornate title, rings/magnifier, test cards | Current vector branding is newly authored and intentionally lightweight; **not** a pixel-for-pixel copy of the original mood board |
| `docs/SHOWS.md` | Existing Whatnot/eBay plan is distinct and should remain intact | Links to Studio documentation |
| `docs/INVESTIGATION-STUDIO.md` | Development architecture and limitations checked; historical notes retained with current-status header | This audit, master show doc and host desk |

## What is now represented in code
- Four independent Studio graphic layouts, editable by drag/resize, right-click context actions or a Layers list with inline settings
- Gemstone/compass mark, brass corner frame, evidence panel embellishments, branded series title and motto as controllable layers in the OBS renderer
- Separate Supabase Investigations library, with search/sort, editable item story, planned tests, snapshots, save-as-template and create-from-template
- Separate pinnable private Host Information panel; stage cues, raw reading, units, test conditions, reference checks, separate interpretation/hypothesis/confidence/follow-up and manual clip markers
- Honest result statuses including not tested, unavailable, inconclusive and not applicable
- Workspace access controls and local presentation-only OBS bridge

## Gaps and do-not-claim items
- The original DOCX/PNG binaries are not committed to GitHub; Markdown companions and SVG replacements are there
- No automatic photos/inventory-link picker, AI research/comps, immutable research snapshot provenance, live poll vote counts, transcript transcription, OBS WebSocket camera/scene control, automatic recording time, cloud image uploads, or post-production clip exports
- Physical OBS/browser acceptance and full npm tests are not executable via the GitHub connector; run on the local machine before merging
- Existing Supabase layouts preserve prior saved geometry; new frame/title layers appear automatically for **new/default** layouts, while an older custom layout can add them via + Add layer or reset a scene

## Local validation sequence
1. `npm run check` and `npm test`; `node --test tests/investigation-episode.test.mjs tests/studio-layout.test.mjs tests/studio-bridge.test.mjs`
2. Sign in; open Investigations flyout, create a Mystery, save, refresh, search/sort and use/save a template
3. Pin Investigations and Host Information simultaneously while Studio canvas remains visible
4. Record a non-conclusive test; verify raw reading/condition/reference/interpretation remain separate and private
5. Add and hide brand/frame/text layers; test dragging, resizing, context delete and workspace persistence
6. Open `http://127.0.0.1:4173/merchant/studio-overlay.html` in OBS at 1920×1080; verify transparent overlay, safe areas and camera legibility
7. Sign out and confirm access and presentation state clear. Verify other workspace isolation.

**Result:** Documentation is consolidated and implementation covers a usable first production setup, but it is not yet production-certified. The source binary files are retained in the conversation artifacts, not silently recreated or overwritten.
