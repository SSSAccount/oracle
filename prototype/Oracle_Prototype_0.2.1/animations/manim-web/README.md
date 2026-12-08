# Manim-Web integration

Oracle uses the pinned `manim-web` npm package as its browser-side 3D renderer. The package is loaded locally from `node_modules/manim-web/dist/manim-web.browser.js`; there is no runtime CDN import.

## Install

From the prototype root:

```bash
npm install
```

Then start Oracle using the existing `run_oracle.bat`, `run_oracle.sh` or `python run_oracle.py` launcher. The local Python server serves the installed browser bundle from the prototype directory.

If the package is not installed or WebGL is unavailable, the semantic lesson text and structural SVG projection remain available.

## Scene source

- `k5-renderer.js` creates Manim-Web mobjects from the canonical `assets/k5.json` data.
- `../k5-construction.lesson.json` defines the progressive 51.5-second construction.
- `../k5-associativity/lesson.json` defines the focused 13-second `e14` rotation.
- `../k5-construction.transcript.md` and `../k5-associativity/transcript.md` provide the readable narration.

## Construction animation

The renderer uses `TubeFromPoints` and `GrowAlongPath3D` to draw each graph edge continuously. Each newly reached `Dot3D` grows from its centre. `Create` traces the polygonal facet boundaries after their edges exist, and `Create3D` reveals the convex hull last. `CameraFocus` moves between deliberate three-quarter, side and elevated views on the same seekable Player timeline. In the full K₅ construction, each camera move targets the complete convex hull and uses a conservative bounds-based fill, so later camera turns frame the whole polytope rather than only its origin.

The square `f01` stage traces both two-edge routes from `v01` to `v07` with separate markers. The route-to-edge mapping is resolved from the canonical graph at runtime, so the lesson does not maintain a parallel edge-ID list. The pentagonal `f04` stage continues to trace its five-edge boundary with one marker.

The Manim-Web container is a keyboard-focusable semantic group labelled by the current lesson metadata and described by the existing lesson instructions. Each construction-video stage uses a compact `video_title` and `video_caption` cue with no backing panel; the full `title`, `description`, `footnote` and `expression` remain synchronized in the learner reading area. The full transcript remains available outside the canvas; the canvas is not treated as a substitute for nonvisual structural inspection.

The nine stages are declared in `../k5-construction.lesson.json`. Its `duration_ms` and each `hold_ms` are the lesson clock used by Oracle's stage descriptions, progress indicator and playback. Do not change the timeline without updating the renderer's stage sequence and its tests together.

The Manim-Web Player is retained as the animation/timeline engine, but its video-style control bar is hidden. Oracle supplies the single pink start/pause/replay control. The fallback SVG is not displayed while WebGL rendering succeeds.

The K₅ geometry is not animated into different coordinates: all vertices are placed using their canonical affine 3D coordinates. The animation changes visibility, camera orientation and emphasis only.


## Temporary video export review

The developer-only exporter lives in `../../devtools/` and is not linked from the learner application. It validates the recorded Player timeline against the lesson manifest, then uses Manim-Web 0.42.0's `WebCodecsExporter` for frame-accurate MP4/WebM output. This avoids refresh-rate-dependent timing from the real-time MediaRecorder path. A browser without WebCodecs is rejected instead of generating a potentially shortened file. See `../../devtools/README.md` for use and limitations. Remove `devtools/` before production packaging.

## Rewind and replay lifecycle

The construction intentionally mutates mobjects in place during later stages (route-edge colours, facet emphasis and marker positions). A backward seek therefore disposes the current Player/Scene and builds fresh mobjects from the canonical K₅ model at the requested timestamp. The learner range input coalesces a backward drag and performs one fresh-scene rebuild when the drag is committed, avoiding repeated WebGL teardown during pointer movement. The learner Play control also forces a clean scene when replaying a completed lesson or when a scene that has already played is found back at time zero. Forward seeks continue to use the current timeline.

The learner player now treats `Player.timeline.isFinished()` as the authoritative completion signal. The UI's sampled clock can lag the Manim-Web render loop by one sync interval; replay controls therefore read `Player.isPlaying` and the timeline completion state directly before deciding whether to pause, resume or rebuild from zero. This prevents a completed but fractionally unsynchronised lesson from taking Manim-Web's in-place replay path over already-mutated mobjects.
