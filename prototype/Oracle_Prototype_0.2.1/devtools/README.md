# Temporary Manim-Web export harness

This is a local development utility for reviewing animation renders. It is not linked from the Oracle learner interface and must be removed before production packaging.

Start Oracle with the normal local launcher, then open:

`http://127.0.0.1:8765/devtools/manim-export.html`

Select the complete K₅ construction or the focused `e14` lesson and export MP4 or WebM. The harness reuses the canonical `assets/k5.json`, existing lesson manifests and `mountK5Manim()` renderer. It checks the recorded Manim-Web player timeline against the manifest before exporting; a mismatch stops the export rather than forcing the manifest duration onto a different timeline.

Video files are encoded frame by frame with Manim-Web's `WebCodecsExporter`, at 1280 × 800, 30 fps and quality 0.9. This avoids MediaRecorder's wall-clock capture rate changing the duration when the browser display refresh rate is higher than the requested export rate. A browser without WebCodecs is rejected rather than producing a potentially shortened recording; use a WebCodecs-capable browser. MP4 codec availability varies, so choose WebM if MP4 encoding is unsupported.

The export harness checks the generated Blob and downloads it locally. It does not establish live playback smoothness, WebGL performance on another device, or assistive-technology compatibility.


## Live preview controls

The preview starts paused. Use **Play preview** / **Pause preview** and **Restart preview** to inspect the selected lesson without starting an export. The preview is rendered in a 760 px maximum viewport with a 1× device-pixel-ratio cap to reduce live GPU work while retaining the 30 FPS target. The learner-facing app retains its 1.5× cap. After export, the utility restores the preview's prior position and play/pause state; it does not automatically restart playback. The exported video remains 1280 × 800 at 30 FPS. Export performs frame-accurate offline rendering and can take longer than real time, so export duration is not a measure of live preview smoothness.

## Replay and post-export cleanup

Both **Restart preview** and **Play preview** after completion now create a fresh Player/Scene instead of seeking the already-mutated scene to zero. Export also walks the complete timeline, so its `finally` path rebuilds the preview at the saved time and resumes only if it was playing before export. These rebuilds intentionally replace all mobjects: route and facet animations mutate their colours and geometry over time, and replaying a stale scene can leave later-stage highlights visible at the beginning.
