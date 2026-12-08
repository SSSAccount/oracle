# Manim-Web integration — 6 December 2026

## Current design

Manim-Web is mounted inside the normal Math Lab Guided Scene. The npm dependency is pinned to `0.42.0`; the browser bundle is imported from the local `node_modules` directory. The app mounts the 3D player only after the Guided Scene is visible. It does not fetch a renderer from a CDN or send the K₅ model to a remote service.

`assets/k5.json` remains the only source for vertex coordinates, edges and facet boundaries. `animations/manim-web/lesson-contract.js` validates both lesson manifests against that model before a scene is mounted.

## Lessons

| Lesson | Duration | Scope |
|---|---:|---|
| Constructing the five-input associahedron | 51.5 seconds | One root vertex, sequential edge/vertex growth, all 14 vertices, all 21 edges, three quadrilateral facets, six pentagonal facets, convex hull and camera tour |
| One local associativity rotation | 13 seconds | `e14`, `v08 → v09`, `a(bc) → (ab)c` |

The construction uses `GrowAlongPath3D` for edge drawing, `GrowFromCenter` for vertex growth, `Create` for facet boundary tracing, `Create3D` for the convex hull, and seekable `CameraFocus` animations for its changing viewpoints. The polytope stays at its canonical coordinates throughout. The scene is now the primary animation surface: Manim-Web's built-in video-style bottom bar is hidden, and a single pink Oracle control drives the Player timeline. Stage text updates from the same Oracle lesson clock. The SVG projection is hidden while the renderer succeeds and is shown only as the non-WebGL fallback.

The construction root is `v14`, with parenthesization `((((ab)c)d)e)`. The vertex introduction order is a connected spanning tree of 13 edges. The remaining eight edges are added in the next stage. This distinction is explicit in the lesson narration and validated in tests.

## Local setup

From the prototype root:

```bash
npm install
```

The package manifest pins `manim-web` to `0.42.0`. Run Oracle with the existing Python launcher after the package has been installed. The install creates `package-lock.json`; retain that file in the project when it becomes available. A lockfile could not be generated in this authoring environment because npm registry DNS resolution failed.

## Verification

- `node --check app.js`, `node --check animations/manim-web/k5-renderer.js` and `node --check animations/manim-web/lesson-contract.js`: pass.
- `npm run test:lessons`: 11/11 pass on the source-contract suite (Node.js 22.16.0 in the authoring environment).
- `python -m unittest discover -s tests -v`: 73/73 pass.
- CSS parse: 539 top-level rules, zero parse errors.
- HTML ID audit: 88 IDs, all unique.
- Canonical model, both lesson manifests and npm manifest parse successfully. `assets/k5.json`, the focused `e14` lesson manifest and `package.json` are byte-identical to the preceding integration candidate.

## Not yet verified

The actual `manim-web` npm bundle is not installed in this authoring environment, so the changed scene has not been rendered in a real browser here. The user has confirmed that the previous integrated build rendered locally, but this refinement still needs local retesting. WebGL playback, final object framing, actual line/facet reveal appearance, camera movements, resize behavior, mobile performance and screen-reader interaction are **NOT VERIFIED** for this revision. The semantic stage text, transcript, inspector, keyboard routes, reduced-motion route and structural SVG fallback are retained in source and covered by contract checks; they are not a substitute for browser and assistive-technology testing.

The user's locally generated `package-lock.json` is not included in the overlay patch and should be preserved when applying it. The standalone source ZIP can regenerate it with `npm install`.

This remains an uncommitted v0.2.x review increment, not an official release. No v1.0.0 release, Phase 2 IR, Git operation, publication or deployment was performed.

## Temporary developer video export harness

The refinement review package includes a standalone page at `devtools/manim-export.html` with a local stylesheet at `devtools/manim-export.css`. The page is deliberately not linked from the learner application. Run the local Oracle server and open `/devtools/manim-export.html` to export either existing K₅ lesson as MP4 or WebM. It reuses the canonical K₅ fixture, lesson manifests and `mountK5Manim()` renderer; no scene data is duplicated and no package dependency is added.

The harness calls Manim-Web's `Scene.export()` API with a 30 fps, 1280 × 800 output, quality 0.9, the lesson's declared duration and an export-progress callback. The Manim-Web player delegates its own export operation to this scene API. MP4 encoder support depends on the browser; WebM is offered as a fallback. This export is for inspecting rendered frames and composition, not for measuring live playback smoothness or dropped frames. The `devtools/` directory must be excluded from production packaging.
