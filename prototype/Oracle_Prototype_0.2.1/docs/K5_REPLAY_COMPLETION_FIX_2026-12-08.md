# K₅ replay completion-state correction — 8 December 2026

## Observed behaviour

After the K₅ animation completed, activating the learner playback control could restart at the beginning while retaining the yellow square-route edges and pink pentagon-route edge from the previous run. Direct progress-bar seeking to a chosen time displayed the expected state. The exported 51.5-second MP4 is clean at its five-second frame; the defect is in live player lifecycle handling, not the recorded export.

## Root cause

Oracle previously decided whether playback had completed by comparing its own `lessonTime` value with the manifest duration. The Manim-Web Player advances its own timeline and the learner interface samples that timeline asynchronously. The two clocks can therefore disagree briefly at the completion boundary.

When the Manim-Web timeline has finished but the learner clock/control state has not yet caught up, the click path can be treated as a normal resume. Manim-Web's `Player.play()` internally rewinds a finished timeline. The public `Player.seek()` path additionally renders the scene and updates its control UI. Re-entering playback on the already-mutated scene is the path associated with the stale route highlights.

## Correction

- Added `hasTimelineFinished()` in `animations/manim-web/playback-contract.js`; it reads the timeline's `isFinished()` method when available and uses recorded current/duration as a fallback.
- `syncManimLessonUI()` now snaps the learner clock to the exact manifest duration when the Player reports completion.
- `updateLessonControls()` considers the Player completion state, so the correct **Play Again** control is exposed even before another sampled clock value arrives.
- `playLesson()` detects completion from either Oracle's clock or the Player's timeline and awaits the existing fresh-scene rebuild before starting again.
- `toggleLessonPlayback()` uses `Player.isPlaying` as the authority when Manim-Web is mounted; the app-local flag is only used for the SVG fallback. Both the visible button and keyboard shortcut share this function.
- Normal forward playback, backward seek, and explicit time selection are unchanged.

## Regression coverage

The Node suite now covers:

- a completed timeline while the UI clock may not yet have reached the manifest endpoint;
- a timeline that is near its endpoint but has not reported completion;
- fallback duration comparison if `isFinished()` is absent;
- visible button and keyboard toggling based on `Player.isPlaying`;
- the existing fresh-scene replay path and direct backward seeking.

## Verification

- `npm run test:lessons`: **36 passed, 0 failed**
- `PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v`: **75 passed, 0 failed**
- `node --check`: `app.js`, `animations/manim-web/playback-contract.js`, `animations/manim-web/k5-renderer.js`, `devtools/manim-export.js`, `devtools/export-contract.js` — all passed

A real browser/WebGL session was not available in this environment. The exact learner completion → Play Again → zero-state transition therefore still needs confirmation in the user's local browser before this issue can be closed.
