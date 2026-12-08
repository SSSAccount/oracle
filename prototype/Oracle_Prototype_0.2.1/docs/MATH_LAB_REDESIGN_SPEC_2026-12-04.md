# Oracle Math Lab — approved design specification and review implementation

**Date:** 4 December 2026

**State:** User-approved design; implemented in an uncommitted review candidate; visual sign-off remains with the user.

**Baseline:** Oracle Prototype 0.2.1, pre-Phase-2; no framework migration.

## Purpose

Unify the former K₅ Lab and Learning workspaces into one quiet, accessible-first Math Lab. The interface should help a learner move between a mathematical explanation, a manipulable object and its structural description without making them navigate multiple competing workspaces.

## Product and visual decisions

- Primary navigation is **Math Lab · Diagram Input · Help**. Product principles remain secondary/help content, not a competing top-level workspace.
- Preserve the established *Serial Experiments Lain*-inspired atmosphere at the level of mood only: subdued near-black surfaces, muted blush, quiet technical/editorial typography and thin dividers. Do not copy protected imagery, logos, characters or graphic assets.
- Use warm off-white text instead of pure white; raise body and control text sizes; retain clear contrast and keyboard focus.
- Avoid card grids, nested panels, repeated section frames and dense documentation walls. Use progressive disclosure for detail that is not needed for the current task.
- The Math Lab composition uses a compact topic rail, a single central mathematical stage and a contextual inspector. Structural tables are disclosed when requested.
- One K₅ data model is used for the interactive object, guided lesson, selection inspector and text index.

## Learning interaction

Math Lab currently offers two coordinated views of the same five-input Stasheff associahedron:

1. **Explore:** direct rotation, zoom, graph/solid view, vertex/facet selection, neighbour traversal and inspection.
2. **Guided scene:** a Manim-Web 3D scene driven by shared lesson manifests and the canonical `assets/k5.json` data. The main construction draws edges, grows vertices, traces facets and reveals the solid, while the lesson text follows the same timeline. Learners can start, pause and resume the animation, orbit the scene and select vertices through the structural inspector. A structural SVG projection is retained as a fallback when WebGL or Manim-Web cannot start.

The default lesson constructs the complete five-input associahedron from the single point `v14`. A second lesson demonstrates the local associativity rewrite `a(bc) → (ab)c` along edge `e14`, from `v08` `((a(bc))(de))` to `v09` `(((ab)c)(de))`. It preserves the ordered leaves. K₅ means the five-input Stasheff associahedron, not the graph-theoretic complete graph K5.

The first bounded representation-theory example is the A₂ quiver over ℝ, with ℝ² assigned to each vertex and three explicit linear-map examples. This is lesson content only, not general quiver support. Category theory remains marked as in development.

## Manim-Web animation boundary

- Manim-Web is the browser-side 3D renderer integrated into the normal Math Lab guided scene. Its npm dependency is pinned and loaded locally; runtime CDN imports are not used.
- The canonical `assets/k5.json` remains the only source of K₅ vertices, edges, facets and affine coordinates. Separate lesson manifests define construction order and narration.
- The primary nine-stage 45.5-second lesson progressively draws the complete associahedron; the focused 13-second `e14` associativity rotation remains a second lesson.
- Edges are revealed with `GrowAlongPath3D`, vertices with `GrowFromCenter`, facet boundaries with `Create`, the hull with `Create3D` and camera moves with seekable `CameraFocus` animations.
- One minimal pink Oracle start/pause/replay control drives the Manim-Web Player timeline; its built-in video-style control bar is hidden.
- The semantic HTML lesson text, transcript, structural index and SVG fallback remain available when WebGL or the Manim-Web package is unavailable.
- ManimCE is not included in the current prototype runtime or authoring workflow. No Python scene is executed in the browser.

## Accessibility and non-claims

The implementation includes semantic controls, keyboard routes, visible focus, reduced-motion behaviour, a text transcript, structural text and no autoplay. These are implementation provisions, not proof of accessibility. Screen-reader/Braille interoperability and blind/low-vision user evaluation remain untested. The draft WebVTT is not attached to a non-existent/unreviewed MP4; captions must be synchronized after a final render.

## Verification snapshot

Verified for this review candidate on 4 December 2026:

- `python -m unittest discover -s tests -v`: **52 tests passed**.
- `node --check app.js`: passed.
- Manim-Web browser rendering is not verified in this execution environment; the package install and WebGL playback require a browser with the npm dependency installed. The user has confirmed the previous integration rendered locally, and this visual refinement is awaiting a fresh local review.
- `tinycss2` parse of `styles.css`: 465 top-level rules, zero parse errors.
- Local server smoke check: `/api/health` responded with status `ok`, version `0.2.1`; K₅ data and lesson manifest endpoints returned successfully.

Browser-level visual and interaction verification could not be run in this environment: Chromium navigation was blocked by the execution environment and no `agent-browser` binary was installed. Two static layout renders are supplied for visual review; they are not browser screenshots and do not exercise JavaScript controls.

## Approval and release boundary

The design direction is approved by the user. The exact implementation is now presented for visual review; the user retains final sign-off. This review candidate remains uncommitted and unpushed. No PR, merge, release, deployment or Phase 2 canonical-IR work has been performed or authorized.
