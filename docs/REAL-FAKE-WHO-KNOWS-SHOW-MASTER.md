# Real, Fake, or Who Knows? — MayFaire Finds show master

**Source audit:** Adapted from `MayFaire_Real_Fake_or_Who_Knows_Show_Blueprint.docx` and `MayFaire_Real_Fake_or_Who_Knows_Template_Spec.md` (original conversation artifacts). Keep the original documents as archival sources; this is the repository-readable production specification.

> “We’re not here to be right. We’re here to find out.”

## Premise and disclosure
One mystery item per short episode. Examine, test, research, record and compare an opening hypothesis with the evidence-informed assessment. The host makes jewelry and collects/resells pieces but is not claiming to be a certified gemologist or appraiser. The point is learning, not proving someone else (or an AI) wrong. No result is forced into REAL or FAKE. “Unknown” is valid.

## Eight stages
1. **Who I am:** concise introduction; pilot can be longer.
2. **What we do:** observe, test and learn; set expectations.
3. **Today's mystery:** show the item, known facts, claims and a baseline estimate (only when researched); invite an initial prediction before testing.
4. **Today's tests:** show selected, available equipment; explain purpose and limitations.
5. **Run and record:** film close-ups, raw readings/units, instrument model/conditions and reference checks before interpreting.
6. **Evidence recap:** for each *named hypothesis* mark Supports, Contradicts or Unknown, with reasoning and limitations. Not performed / N/A are distinct.
7. **What changed:** compare baseline and final identity, confidence, sold-versus-asking evidence and value range. State unresolved questions.
8. **Prediction and next:** reveal the audience prediction only after voting; ask commenters for evidence and reasoning, tease another mystery.

## Episode template inputs
- Mystery number and item type: ring, necklace, bracelet, brooch, earrings, loose stone or other
- Optional inventory reference and item photographs; a saleable item is **not required**
- Initial claim, where/how obtained, what the seller or expert actually said (without presenting hearsay as verified)
- Optional private paid price and source identity, never sent to OBS unless explicitly approved
- Planned tests and their availability, observation and limits
- Frozen opening identification/value-range hypothesis plus research sources and confidence
- Final evidence-informed identification/value range and why/what changed
- Poll state, clipped timestamps and next mystery

## Ring test and shot preset
0. Beauty spin, top/side/inside-band images, stamp/macro and size reference
A. Visual/loupe: hallmarks, wear, soldering, setting, inclusions, photograph actual marks
B. Magnet: body/findings and verified reference; attraction/no/partial; non-attraction does **not** prove gold
C. Scale and calipers: grams and millimeters; zero and repeatability
D. UV, if confirmed appropriate: wavelength and fluorescence with conditions; response is not proof
E. Diamond tester, only after instrument/model/reference verification; readings are not definitive on their own
F. Acid, optional and destructive/hazardous: follow instructions, PPE/ventilation/surface/permission, and record tested location
G. Research: hallmarks, composition alternatives, comparable *sold* items and distinguish asking prices

## Core host script
- **Open:** “This is Mystery #[number]. I was told [claim]. I’m not saying that's wrong—let's see what the evidence shows.”
- **Baseline:** “Here’s what we know and our starting guess. Vote: Real, Fake, or Who Knows?”
- **Test:** “This checks [property]. We observed [raw reading]. It might [support/contradict] [hypothesis], but cannot tell us [limitation].”
- **Recap:** “Which explanations still fit, which got weaker, and what remains unknown?”
- **Finish:** “We started with [baseline]. The recorded evidence is [evidence]. The revised assessment is [assessment], with [uncertainty].”
- **Outro:** “Leave your reasoning, not just your vote. Next time, Mystery #[next].”

## OBS presentation
- Four **graphic** scenes: Mystery (1–3), Testing Bench (4–5), Evidence (6–7), Verdict/Poll (8).
- 1920×1080 transparent Browser Source above OBS camera sources; camera focus and tester digits always outrank decoration.
- Low-motion brass/teal/charcoal visuals. Optional portrait-safe center for Shorts cropped after recording; one recording is preferable to dual encoding on a slower PC.
- Keep private cost, acquisition identity, internal AI notes and unrevealed votes off-air. Clip markers should preserve stage/test and recording position without claiming automatic OBS timestamps until connected.
- The live OBS renderer and Studio layout editor are in `dist/merchant/`; original Whatnot Shows planner remains separate.

## Source documents and implementation scope
- `MayFaire_Real_Fake_or_Who_Knows_Show_Blueprint.docx` — original 10-page master blueprint
- `MayFaire_Show_Host_Desk_Sheet.docx` — original concise host reference
- `MayFaire_Real_Fake_or_Who_Knows_Template_Spec.md` — original feature template
- `MayFaire_OBS_Production_Kit/` — original graphics/scene examples and standalone browser HTML
- `docs/SHOW-HOST-DESK.md` — canonical host card copy in this repository
- `docs/SHOW-GRAPHICS-ASSETS.md` — graphics inventory and integration notes
- `docs/INVESTIGATION-STUDIO.md` — code architecture and development/acceptance log

**Not yet implemented:** linked inventory picker, official polling votes, verified AI research/price snapshots and sources, real OBS scene switching, live transcript transcription, automatic clip extraction. Do not present these as operational.
