# K₅ Manim-Web stabilization — 8 December 2026

## Scope and evidence

This change set was made against an isolated extraction of `Oracle_Prototype_0.2.1_K5_Playback_UI_Fixes_2026-12-07.zip`, plus the user's exported `oracle-k5-construction(2).mp4`. It does not modify the GitHub-connected repository or the user's Windows source folder.

The inspected MP4 is H.264, 1280 × 800, 30 FPS, 1,365 frames and 45.5 seconds. Its sampled frames show the route indicators and accumulated facet emphasis described by the user.

## Decisions and self-review

### Markers

The square route markers were directly added to the scene before their reveal animations. That made them exist in the initial scene state. They are now introduced only by `GrowFromCenter` during the square-face stage. The pentagon marker is created through the same stage-local reveal path and fades out after its closed five-edge traversal. All path markers use a smaller radius and `glow: false`.

The yellow marker later traversing edges is not arbitrary: it is one of the two square-face paths, `v01 → v06 → v07`. The pink path is `v01 → v02 → v07`. Both are retained as mathematical content but are restricted to the square-face explanation and removed afterwards.

### Facet highlighting

The previous facet-highlighting behavior enlarged vertices and did not restore them. The new behavior pulses boundary vertices briefly, then restores their base radius and neutral colour. The original root vertex keeps its root styling, including when the learner selects a different vertex; a separate audit caught that the geometry object needed to retain the root ID for this invariant. Face fill and edge colours remain highlighted so the face remains identifiable without a cluster of enlarged spheres.

### Camera choreography and timing

Face-facing camera orientations are still computed from the canonical face normals for `f01` and `f04`. Added inspection offsets deliberately change azimuth and elevation to reveal parallax. The camera is moved with seekable `CameraFocus` animations; it does not use a separate time source.

The original 45.5-second duration was reconsidered because the 4.5-second square and 5.5-second pentagon stages did not leave enough time for face reveal, a readable camera arrival, an inspection turn, highlighting and a route trace. Those stages are now 7.5 and 8.5 seconds respectively, for a 51.5-second total. The K₅ geometry and the 13-second `e14` lesson remain unchanged.

### Explanations — initial pass

The synchronized learner-facing explanation is structured into a stage title, main explanation, key idea and mathematical record. The first in-video caption treatment used large typography and an opaque panel. User review of the 51.5-second export found that treatment too large and visually obstructive; it was superseded by the final presentation pass documented below.

### Developer export preview

The developer utility now starts in a paused state and exposes explicit Play/Pause and Restart controls. A status line reflects current preview state and time. The exporter saves the preview's previous time and play state, pauses for export, then restores that state in `finally`, including on failure. The preview viewport is capped at 760 px and rendered at a 1× device-pixel ratio to reduce live GPU work; the learner app retains its 1.5× cap. Export settings remain 1280 × 800, 30 FPS. The page clearly says an offline frame-accurate export can take longer than real time and is not a live-playback benchmark.

## Preserved invariants

- Canonical source model `assets/k5.json` unchanged.
- 14 vertices, 21 edges, 9 facets unchanged.
- All canonical coordinates and edge/facet boundaries unchanged.
- Separate `e14` lesson remains 13 seconds and retains `v08 → v09`.
- No runtime dependency added; `manim-web` remains pinned at 0.42.0.
- Main-app native Manim Player playback and 1.5× DPR cap are preserved.
- SVG structural fallback and screen-reader text panel remain.
- No GitHub or remote workspace mutation.

## Verification limits

The Node renderer/export suite passes 23/23 tests and the Python suite passes 75/75 tests. JavaScript syntax, JSON parsing, HTTP server endpoints, manifest integrity, HTML structure, CSS parsing and source-diff boundaries are checked in the isolated copy. The pinned Manim-Web browser bundle was not available in the authoring container; network access to the npm registry failed. Consequently the actual WebGL output, preview smoothness, camera composition, caption rendering and MP4 generated from this exact revision remain **not verified here**. The MP4 uploaded before this change is not evidence for the changed render.


## Final K₅ presentation pass — 8 December 2026

### In-video explanation hierarchy

- Added separate `video_title` and `video_caption` fields to all nine construction stages. Titles are limited to 32 characters and their supporting cue to 66 characters; the lesson contract rejects missing or oversized values.
- The renderer now asks `CaptionCard` for `backing: 'none'`, uses a 4.2-unit maximum width, an 18-point title and a 12-point supporting cue, and no longer sends the learner paragraph or footnote into the video overlay.
- The original `title`, `description`, `footnote` and `expression` fields remain intact for the learner reading area, accessible live-region updates and transcript. The mathematical explanation was shortened only in the video layer, not discarded.
- Corrected `showStageCaption` to play each reveal animation exactly once. Previously the same animation was passed to `scene.play` twice while the timing code accounted for one play.

### Camera refinement

- Reduced only the additional inspection offsets for the early network views, complete graph, square and pentagon inspections, and final orbit. The reductions are approximately 10–20% depending on the view.
- Left the canonical facet-normal calculations, base camera views, camera target, full-object fit, stage duration, geometry and coordinates unchanged. This is a restraint/pacing adjustment, not a camera redesign.

### Verification

- Node renderer tests: **25 passed**. Added checks for concise per-stage title/caption metadata, missing/overlong cue rejection, unboxed small overlay configuration, preserved detailed learner explanation content and single-play caption timing.
- Python test suite: **75 passed**. Additional source checks passed: six JavaScript syntax checks, 11 Python compile checks, both lesson-manifest validations, 89 unique learner-page HTML IDs, nine unique exporter-page HTML IDs, and CSS parsing (548 main rules, 27 exporter rules, no parser errors).
- Browser/WebGL output and a newly generated MP4 are not verified in this authoring environment because the pinned browser bundle is not present in the isolated source package and the local browser route is blocked. The user's new export remains the final visual acceptance check; no visual-render claim is made from static tests.
- `assets/k5.json`, all canonical K₅ coordinates and incidence relations, the 51.5-second construction timeline, the 13-second `e14` lesson, the export settings, the learner controls, and the SVG fallback are preserved.

### K₅ rewind/replay state correction — 8 December 2026

#### User evidence and diagnosis

The user supplied a fresh H.264 export (`oracle-k5-construction (2).mp4`, 1280 × 800, 30 FPS, 1,545 frames, 51.5 seconds) and a separate screenshot of the live Manim player showing later-stage yellow/pink route geometry remaining visible around 00:05 after replay. I sampled the uploaded MP4 at five seconds: that encoded frame contains only the opening edge and vertex, not the later-stage route geometry visible in the screenshot. The screenshot therefore points to a live player/preview scene-reset defect, rather than proving that the exported MP4 itself contains those persistent objects.

The renderer intentionally mutates mobjects through the lesson: edges change colours for the square/pentagon route traces, vertices are temporarily emphasized, and markers move through the graph. A backward seek or replay using the same scene can expose state from later timestamps. The correction is to replace the scene and its mobjects at the reset boundary, not to recolour selected edges by hand.

#### Changes

- `mountK5Manim()` accepts a validated `initialTime`, allowing a fresh Player/Scene to be positioned at zero or a committed backward-scrub target during construction.
- `playback-contract.js` resolves the initial time so an explicit zero takes precedence over a previous completed time; invalid negative or non-finite values are rejected.
- Learner backward seeks (including Home/previous-stage navigation and committed backward scrubs) dispose the old renderer and build a fresh scene. The range slider coalesces a backward drag and rebuilds once on `change`, rather than creating repeated WebGL contexts on every pointer movement.
- The learner Play action forces a fresh scene when replaying after completion and when a previously played scene is found at time zero. This also covers a player clock that has already moved to zero without going through Oracle's normal scrubber handler.
- Developer **Restart preview** rebuilds at zero; **Play preview** after completion uses that same reset path.
- Every video export now captures the preview timestamp/play state, creates a fresh canonical scene at time zero for frame rendering, and then restores the prior timestamp on another fresh scene. It resumes only when the preview had been playing; no export-mutated Player is sought backwards.

#### Verification

- Regression tests for learner replay, backward seek, developer restart, developer Play-after-completion and post-export preview restoration were run red against the old behavior before implementation.
- Node renderer/export suite: 31/31 passed after the changes.
- Python suite: 75/75 passed. JavaScript syntax checks passed for `app.js`, `animations/manim-web/k5-renderer.js`, `animations/manim-web/playback-contract.js`, `devtools/manim-export.js` and `devtools/export-contract.js`.
- The real browser/WebGL replay still requires a local check; this authoring environment cannot navigate Chromium to the local app (`ERR_BLOCKED_BY_ADMINISTRATOR`) and does not have the pinned Manim-Web browser bundle installed. This source/test verification is not a claim that the user's browser runtime was visually retested here.
