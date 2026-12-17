# Studio Smart Recording — capture once, edit less

Status: design specification only, not implemented. Must test actual Linux/OBS setup.

## Problem
The host cannot repeatedly reshoot close-ups or spend hours editing long recordings. Studio should recognize the current investigation stage, cue the appropriate shot, mark interesting moments, and make a non-destructive rough edit afterward. The show is conversational; never force a wizard or fixed timeline.

## Recommended two-camera capture
- Main/host camera: holding jewelry, speaking.
- Close-up/overhead: gemstone, stamps, loupe, instrument face.
- Default performance-safe mode: a single OBS recording of the currently composed scene with accurate time markers. OBS does not automatically retain both raw camera feeds just because both sources exist.
- Optional separate camera source files (ISO recording): requires tested compatible OBS plugin and adequate disk, USB bandwidth, and encoder resources. Only then may the editor select a previously unshown camera angle after recording. Never imply angle recovery from a one-camera composite.
- Low-load alternative: record a split screen at adequate resolution, then crop afterward; detail may be limited.

## Workflow
1. Select an investigation and open the Studio layout, keeping the host cue flyout pinned.
2. Start OBS recording. A local authenticated OBS WebSocket bridge reads recording status and elapsed time. No access token or socket password in the client overlay or Supabase.
3. When a show stage changes, Studio records a marker and optionally adds an OBS chapter. Stage cues suggest host/close-up/overhead views but never force a camera switch.
4. Simple live annotations: Close-up, Keep, Redo, Start test, End test. Record a pre/post-roll window to keep hand movement and spoken context.
5. After recording, Studio compiles chapter/time markers into an edit decision list (EDL), linking the exact local source file(s) and time ranges.
6. Review a rough cut: reorder, swap angles where separately recorded, trim, exclude a redo, choose a 9:16 crop for Shorts.
7. Export full episode or shorter clips using a local FFmpeg job. Preserve raw recordings and a portable EDL manifest; never auto-publish.

## OBS compatibility checks
OBS WebSocket 5.x supports GetRecordStatus, SplitRecordFile, and CreateRecordChapter. OBS chapter markers require supported Hybrid MP4 format; verify installed version and container first. Persist a local sidecar JSON with OBS-relative timestamps even if embedding chapters fails. Paused recording, stop/restart and reconnection require resynchronization. A chapter is not a cut. Do not split files unless the host explicitly enables it.

## Data model
RecordingSession: episode_id, workspace_id, local output path, OBS version/format, start/end, status, timebase.
SegmentMarker: stage, timestamp, test_id, shot, note, pre/post-roll, keep/redo status.
CameraSource: source_id, local file, frame rate, duration, sync offset, angle.
EditClip: source reference, in/out, framing/angle/overlay, enabled, order.
RenderJob: target path, format, progress, error; original files immutable.

Local source paths remain on the user's recording machine; Supabase may hold safe session metadata and edit plans, never private file content by default.

## Phased development
A. Single-master recording + accurate OBS stage/shot markers and sidecar file.
B. Marker-based rough-cut assembly with FFmpeg and non-destructive timeline.
C. Optional simultaneous source recording if machine load permits.
D. Speech-to-text alignment and suggested highlight selection after timestamps are stable.

## Acceptance
Marker alignment survives pauses, restarts and disconnected OBS; clip exports have synchronized audio and picture; selected angles exist in actual saved footage; private notes do not leak to OBS or captions; source recording never deleted; performance impact measured with both cameras; no editing or publishing is irreversible.
