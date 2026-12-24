# Phone configuration — what to fix when it renders

Work ID APK. Inherits [ANDROID-PACKAGING](ANDROID-PACKAGING.md), [PANELS-FLYOUTS](PANELS-FLYOUTS.md), [REGISTRY](REGISTRY.md). Start at [SPINE](SPINE.md).

The existing panel system — panels, flyouts, docking, states, responsive percentages — carries over to phone. This document tracks what actually needs fixing once the runtime renders on a phone-sized viewport. Not a pre-planned layout architecture; a list of real problems found by looking at it.

## Known concerns before testing

These are the things the owner identified as likely problems. Confirm or dismiss each one by loading a Space in a narrow viewport.

### 1. Knowing it's on a phone

The runtime needs a flag: is this an APK or a phone-sized viewport? Panels already have states and know how to arrange themselves. They just need to know the constraint.

**Options:** WebView host sets a flag on the window, or `matchMedia` detects a small viewport, or the Space entry carries an `apk` tag. Probably the simplest one that works.

### 2. Sizing

Things built for a desktop monitor may be too small on a phone screen. Text, icons, panel chrome, workspace controls. The responsive %-based layouts help but may not be enough for every tool.

**Approach:** Load it, see what's too small, fix those things. Not a system-wide scaling layer — specific fixes for specific tools if needed.

### 3. Touch targets

Buttons, tabs, flyout handles, panel controls — designed for mouse pointers, not fingers. Need to be large enough for touch.

**Approach:** The existing code already has some touch-target handling. Test with actual fingers on an actual phone. Fix what's too small. Standard minimum is 44×44px for touch targets.

## Per-Space notes

Fill these in after testing each Space in a narrow viewport. What works, what breaks, what needs fixing.

### Music
*(not tested yet)*

### Draw
*(not tested yet)*

### Game Developer
*(not tested yet)*

### Library
*(not tested yet)*

### Features
*(not tested yet)*

### Notes
*(not tested yet)*

## Owner ideas to revisit after first version

These came up during planning. Not current scope — revisit once a bad version runs.

- **Split snap like Terminator/Windows Snap** — opening multiple tools splits the screen, but smart. Color swatch takes a bar, not half. Transport is a strip. The tools know what they are.
- **Mini panels** — compact persistent widgets for things like transport controls or brush preview.
- **Landscape-specific arrangements** — different split behavior in landscape vs. portrait.
- **Tablet layout** — more panels visible at once on a larger screen.

## Verification

Load each Space at 375×812 in a browser. Record what works and what doesn't in the per-Space notes above. Phone-specific fixes go through the normal panel/flyout code — no separate phone composition layer.
