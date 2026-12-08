# Oracle 0.2.1 — pre-Phase-2 review candidate

**Candidate updated:** 5 December 2026

**Base:** Oracle Prototype 0.2.0

## Added and revised

- Unified Math Lab navigation with **Math Lab**, **Diagram Input** and **Help** as the three primary destinations.
- Merged the former K₅ Lab and Learning workspaces into Math Lab, with Explore and Guided Scene views of the same five-input Stasheff associahedron.
- Added a bounded A₂ quiver-representation lesson over ℝ: the directed graph `1 → 2`, ℝ² assigned to both vertices, and zero, projection and identity linear maps. Matrix columns are source-basis coordinates and rows are target-basis coordinates; the lesson exposes basis-vector images, rank, nullity, kernel and image.
- Added local lesson data at `assets/quiver-a2.json` and automated coverage for the graph, vector spaces, maps, mathematical invariants, topic wiring and static serving.
- Added optional ManimCE 0.22.1 authoring files for the K₅ associativity lesson. Manim remains separate from the learner runtime.
- Updated project continuity and Phase 1 records to distinguish the mathematical concept of quiver representations from unrelated diagram-editor software.

## Preserved boundaries

- Oracle's runtime remains deterministic and local; DEC-006 excludes an AI model from the product runtime.
- The Python standard-library server and vanilla HTML/CSS/JavaScript remain in place. No framework or runtime dependency was added.
- The TikZ-CD parser remains limited to its documented rectangular subset. Parsing and fixture parity do not establish commutativity.
- The A₂ lesson is one authored example, not arbitrary quiver input or a general representation-theory engine.
- K₅ continues to mean the five-input Stasheff associahedron, not the graph-theoretic complete graph.
- No canonical intermediate representation or Phase 2 work has been started.

## Verification

- `python -m unittest discover -s tests -v`: **64 tests passed**.
- `node --check app.js`: passed.
- `python -m compileall -q oracle run_oracle.py tests animations`: passed.
- CSS parsing: 503 qualified rules, zero parse errors.
- HTML structural check: 85 IDs, no duplicates.
- Chromium DOM/render smoke harness: passed for A₂ topic navigation, all three maps, basis-vector images, rank/kernel/image values, return to K₅, primary workspace switching, and desktop/mobile layouts. The harness used the actual HTML/CSS/JavaScript, locally read lesson JSON and stubbed application API responses. It is not a full browser end-to-end test against the live local server.

## Not verified or included

- ManimCE has not rendered an MP4; final caption synchronization is pending.
- The Python server health/API smoke checks pass, but Chromium navigation to the running localhost server is blocked in this authoring environment (`ERR_BLOCKED_BY_ADMINISTRATOR`); no live-server browser E2E pass is claimed.
- No screen-reader, Braille-display or blind/low-vision participant evaluation has been performed.
- No general quiver parser/representation engine, Phase 2 canonical IR, framework migration, remote parser, database or AI runtime is included.
- No commit, push, pull request, merge, public release or deployment has been performed.


## K₅ animation refinement — 7 December 2026

- Added synchronized `CaptionCard` explanations to the existing 45.5-second construction timeline. The square stage explains the two independent rewrite orders on `f01`; the pentagon stage traces the five-edge boundary of `f04`; the final stage explains why synchronized visual, symbolic and navigable representations matter to Oracle.
- Replaced the construction's generic orbit with deliberate views: a stable construction view, a modest depth view, face-on views of `f01` and `f04`, and a three-quarter overview of the completed solid.
- Kept the focused 13-second `e14` lesson and canonical `assets/k5.json` unchanged. The construction remains 45.5 seconds. No package dependency or learner-facing navigation change was made.
- Updated the developer-only exporter to use Manim-Web 0.42.0 `WebCodecsExporter` with a manifest-duration check. A shortened recorded timeline is rejected rather than stretched; after a successful export the paused preview resets to the beginning and plays. A failed export restores the previous position.
- Further refined the square `f01` explanation: two concurrent markers now trace `v01 → v02 → v07` and `v01 → v06 → v07`. Their edge IDs are derived from the canonical K₅ model and validated by a regression test. The Manim-Web canvas now has explicit group semantics linked to the lesson heading and instructions. The separate `e14` lesson, canonical model, stage timeline and pinned dependency remain unchanged.

### Current source-level verification

- `node --check` passed for the renderer, renderer tests and developer exporter.
- `npm run test:lessons`: **16 tests passed at that historical checkpoint**.
- `PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v`: **74 tests passed**.
- A live browser/WebGL run has **not** been performed in this environment. Caption rendering, actual face-on composition, post-export preview playback and browser WebCodecs output still require local validation. The previously uploaded 45.53-second video predates this refinement and is not evidence that the revised animation works.


### K₅ playback and lesson-panel correction — 7 December 2026

- Replaced Oracle's per-frame Manim-Web `Player.seek()` calls with Manim-Web's native `Player.play()` / `Player.pause()` lifecycle. The 3D scene now has one animation clock and one scene-render loop; Oracle samples the Manim timeline every 100 ms only to update the learner-facing scrubber, time readout, step explanation and play-state controls. Explicit user scrubbing and initial scene positioning still use one-off `seek()` calls. The accessible SVG fallback retains its independent lightweight animation loop.
- Added cleanup for the UI synchronization interval, pending fallback animation frame, and renderer remount lifecycle. A remount now preserves the prior timeline position and stops the previous renderer before replacing it.
- Applied the intended 1.5× device-pixel-ratio ceiling through Manim-Web's public WebGL renderer accessor and reapply it after container resizes. This avoids relying on a `pixelRatio` property that is not part of the Player/Scene option contract.
- Moved the play/pause button and scrubber directly below the 3D/SVG stage. Replaced the passive progress bar with an accessible keyboard-operable range input. The current time and accessible value text remain synchronized.
- Reworked the lesson explanation into a separate structured panel with a clear stage heading, readable explanatory copy, a distinct mathematical-expression treatment, and an expandable lesson-context/transcript section. The stage's accessible description remains visible and associated with both render surfaces.
- Preserved the canonical K₅ model, both lesson manifests, the 45.5-second construction, the 13-second `e14` lesson, the SVG fallback, and the separate developer export workflow.

#### Verification performed for this candidate

- `node --check app.js`: passed.
- `node --check animations/manim-web/k5-renderer.js`: passed.
- `node --test animations/manim-web/*.test.js`: **17 tests passed**, including regressions that prohibit `seek()` in the playback frame loop and scene presentation path, check native Player playback/timeline synchronization, assert the renderer pixel-ratio cap, and verify stage/control/explanation ordering.
- `python -m unittest discover -s tests -v`: **74 tests passed**.
- The live local HTTP API suite is included in those Python tests. A real Chromium navigation/browser smoke test could not run in this authoring environment because browser navigation is blocked by its execution policy (`ERR_BLOCKED_BY_ADMINISTRATOR`). Installing the pinned `manim-web@0.42.0` package also timed out here. Therefore the actual WebGL runtime, GPU frame pacing, long-playback stability and on-device appearance still require the user's local test; they are not claimed as verified.


### K₅ Manim lesson stabilization — 8 December 2026

- Corrected the route-marker lifecycle: square-route indicators are now introduced by their `GrowFromCenter` animations at the square-face stage instead of being inserted into the scene before playback. The pentagon traversal marker is similarly stage-local and fades out immediately after its five-edge cycle. Marker glow was removed and marker radius reduced to avoid obscuring vertices.
- Changed facet emphasis from a cumulative vertex enlargement to a temporary pulse. Boundary vertices return to the normal radius and neutral colour after each face explanation; the canonical root vertex retains its distinct root treatment. The face and boundary-edge emphasis remains as the mathematical reference.
- Added deliberate face-parallax camera inspections around the square and pentagon views, with a more sustained final camera turn. Camera directions remain derived from the canonical face normals; no vertices or coordinates are changed.
- Extended the square-face inspection from 4.5 s to 7.5 s and the pentagon-face inspection from 5.5 s to 8.5 s. This deliberate six-second pacing extension gives the camera and route explanation enough time to be read. The complete construction is now 51.5 s. The K₅ model remains 14 vertices, 21 edges and 9 facets; the separate 13 s `e14` lesson is unchanged.
- Increased the in-video caption typography and the learner-facing explanation hierarchy. The HTML explanation distinguishes the stage explanation, key idea and mathematical record rather than presenting another row of small text cards.
- Reworked the developer preview controls: the preview starts paused, offers explicit play/pause and restart actions, shows a live time/state readout, and restores its prior position/play state after export. Export no longer auto-starts playback from time zero. The visible preview is limited to 760 px with a 1× device-pixel-ratio cap, while the learner app keeps its 1.5× cap and video output stays 1280 × 800 at 30 FPS.
- Clarified the distinction between a live preview and a frame-accurate offline export. Export remains a compute-intensive render and is not a benchmark of live playback performance.

#### Verification boundary

- The 51.5-second lesson manifest remains contiguous and is checked against the renderer timing contract.
- `npm run test:lessons`: **23/23 passed**.
- `PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v`: **75/75 passed**.
- JavaScript syntax checks passed for the changed runtime and developer-export modules; the canonical JSON manifests and model parse successfully.
- Source-level marker, highlight, root-vertex persistence, camera, UI, reduced preview pixel ratio and exporter regressions are covered by Node tests; the Python suite covers model, API, server, lesson and workspace contracts.
- Real Chromium navigation to the local app remained blocked in this authoring container (`ERR_BLOCKED_BY_ADMINISTRATOR`), and the pinned `manim-web@0.42.0` bundle is not installed in this isolated copy because npm registry access failed (`EAI_AGAIN`). Therefore actual WebGL frame pacing, camera/caption composition and a freshly rendered MP4 are not claimed as verified.


### K₅ final presentation pass — 8 December 2026

- Replaced oversized boxed in-video explanations with short, unboxed stage cues. Each cue has its own compact video title (maximum 32 characters) and supporting sentence (maximum 66 characters).
- Kept the fuller stage explanation, key idea, mathematical record and transcript in the learner-facing experience rather than compressing or deleting the teaching content.
- Fixed a duplicated caption reveal call that replayed the same animation while the stage timing accounted for it once.
- Reduced the added camera inspection offsets slightly; retained the canonical face-facing views, base camera positions, 51.5-second timing, markers, K₅ geometry and separate `e14` lesson.
- No dependency, runtime architecture or Phase 2 scope change.

### K₅ rewind/replay cleanup — 8 December 2026

- Backward learner seeks and replay from a completed or zero-time previously played scene now dispose the old Player/Scene and construct fresh mobjects at the requested timestamp. This prevents square/pentagon route highlights from remaining visible after a replay reset.
- A backward range-slider drag is coalesced and triggers one rebuild on commit, avoiding repeated WebGL teardown while the thumb moves. Forward seeking remains on the current timeline.
- Developer preview Restart, Play-after-completion and post-export position restoration now use a fresh scene. Each export itself starts at time zero on fresh canonical mobjects. Export resumes only if the preview was playing before export.
- Added regression coverage for replay-at-zero, committed backward seeks, developer restart/play replay and post-export preview restoration.
- Node suite: 31/31 passing; Python suite: 75/75 passing. JavaScript syntax checks pass for all changed runtime/export modules. A real WebGL browser replay remains the final local visual acceptance check.

### K₅ replay completion-state correction — 8 December 2026

- Corrected the learner replay decision boundary: the Manim-Web timeline's `isFinished()` state is now authoritative, rather than relying only on Oracle's asynchronously sampled millisecond clock. When the Player completes between UI samples, the lesson clock snaps to the exact manifest duration and the control correctly exposes **Play Again**.
- The learner play button and keyboard shortcut now read `Player.isPlaying` when the Manim-Web Player exists, falling back to Oracle's local state only for the SVG renderer. This avoids a stale UI flag misclassifying a completed Player as still playing.
- Replay still uses the existing awaited fresh-scene rebuild at time zero; normal forward playback and explicit progress-bar seeking retain their existing paths.
- Added regression tests for the Player completion signal, near-end-but-still-running timelines, the authoritative control toggle, and the shared button/keyboard path.
- Verification: `npm run test:lessons` **36/36 passed**; `PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v` **75/75 passed**; five JavaScript syntax checks passed. Real browser/WebGL completion-and-replay still requires local confirmation.
