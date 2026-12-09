# ORACLE — Local Mathematical Structure Prototype

**Version:** 0.3.0 (Phase 2)

**Date:** 7 December 2026

**Status:** Working local prototype; not a deployed release.

This review candidate unifies the former K₅ Lab and Learning workspaces as **Math Lab**. It uses a restrained near-black and muted-blush palette, warmer off-white text, larger typography, a compact topic rail, one mathematical canvas, one inspector and progressively disclosed structural data.

The prototype contains two primary technical capabilities:

1. **Math Lab** — an interactive 3D projection and graph view of the five-input Stasheff associahedron, selectable vertices, adjacency inspection, facet selection, keyboard-operable indexes and two guided Manim-Web lessons: a progressive construction of the complete associahedron and a focused local associativity rotation.
2. **Diagram Input** — a local Python parser for a deliberately limited `tikz-cd` subset. It reads the project's D-01 and D-02 pullback examples, retains raw node labels and source locations, creates object/arrow/path records, preserves parallel arrows as distinct identities, and compares the known examples with their hand-authored expected structures.

**Help** replaces the former dense Documentation workspace with progressive disclosure for setup, usage, parser scope, privacy boundaries, Manim-Web setup and fallback behavior and troubleshooting.

The Math Lab also includes a bounded A₂ representation-theory example: two vertices, one directed arrow, two real two-dimensional vector spaces and three explicit linear maps. The lesson displays each map's matrix, basis-vector images, rank, kernel and image; it does not claim support for arbitrary quivers.

The guided K₅ lessons use Manim-Web as the browser-side 3D renderer. The package is pinned in `package.json` and loaded from the locally installed `node_modules` directory; no CDN request is made by the learner runtime. The default lesson progressively reveals one vertex, all 14 vertices, all 21 rotation edges, the three quadrilateral and six pentagonal facets, and finally the complete convex hull. A second lesson retains the focused `e14` transition from `v08` to `v09`. Both lessons and the structural fallback read the canonical `assets/k5.json` model.

Install the optional animation dependency from the prototype root with:

```bash
npm install
```

Oracle's local Python server continues to use the standard library. If Manim-Web is not installed or WebGL is unavailable, the lesson timeline, transcript, vertex index and structural SVG projection remain usable. ManimCE is not included in this prototype's runtime or authoring workflow.

This is a local site served by the Python app, not a public hosted deployment. The application does not send K₅ data or learner interactions to an external service.

## 1. Requirements

- Python 3.10 or newer.
- A modern browser (Firefox, Chrome, Edge or Safari).
- Node.js and npm for the one-time Manim-Web package installation.
- No `pip install` step is required. The Python application uses only the standard library.

Install the pinned browser renderer from the prototype root before using the Manim-Web scene:

```bash
npm install
```

This requires internet access once. After installation, Oracle serves the renderer locally from `node_modules`.

## 2. Run Oracle on Windows

1. Download and extract the ZIP file to a normal folder, for example `Desktop\Oracle_Prototype_0.2.1`.
2. Open the extracted folder.
3. Run `npm install` once from this folder to install the Manim-Web browser renderer.
4. Double-click `run_oracle.bat`.
5. A terminal window should display a local address similar to `http://127.0.0.1:8765/`.
6. Your browser should open the Oracle interface automatically. If it does not, copy that address into your browser.
7. Keep the terminal window open while using Oracle. Closing it stops the local program.
8. When you finish, return to the terminal and press **Ctrl+C**.

If the `py` launcher is unavailable, install Python 3.10+ from python.org, reopen the folder, and run this command in Command Prompt:

```bat
python run_oracle.py
```

## 3. Run Oracle on macOS or Linux

Open a terminal in the extracted `Oracle_Prototype_0.2.1` folder. If you have not installed the animation dependency yet, run `npm install` once, then start Oracle:

```bash
npm install
python3 run_oracle.py
```

To use another local port:

```bash
python3 run_oracle.py --port 9000
```

To prevent the browser from opening automatically:

```bash
python3 run_oracle.py --no-browser
```

Then open the URL printed by the terminal. Stop the program with **Ctrl+C**.

## 4. First demonstration: Math Lab

The Math Lab opens first. Its available topics are the K₅ associativity lesson and a bounded A₂ quiver-representation example. Category theory remains in development.

### Explore the mathematical object

Choose **Explore** for the interactive polytope or graph view. Choose **Guided Scene** to follow the authored lesson timeline. Both views use the same canonical K₅ data and update the same inspector when a vertex is selected.

### Explore the three-dimensional polytope

- Drag inside the polytope to rotate it.
- Use the scroll wheel to zoom.
- Use the rotate, tilt, zoom-in, zoom-out and reset controls as alternatives to pointer dragging.
- Alternatively, focus the SVG diagram and use the arrow keys to rotate, `+` / `-` to zoom and `0` to reset.
- Turn **Show facets** on or off.
- Turn **Show vertex labels** on or off.
- Select a vertex in the drawing, or use the **Vertex index** buttons below it.

### Inspect a vertex

Selecting a vertex updates the inspector on the right. It shows:

- its stable vertex ID (for example `v01`);
- the full parenthesization of five inputs;
- its four Loday coordinates and three-dimensional affine chart;
- its three adjacent vertices and the edge IDs joining them;
- the facets containing that vertex.

Selecting one of the adjacent vertices follows one associativity rotation. Selecting a facet highlights its polygon in the polytope view.

### Use the nonvisual/keyboard route

The canvas is not the only way to explore K₅. Tab to **Vertex index** and activate any of the 14 normal HTML buttons. The selected structure is exposed in the inspector and in the visible edge/facet tables. The `READ SELECTION ALOUD` button requests the browser's built-in speech synthesis, if the browser and operating system provide it. The interface exposes the vertex index as ordinary HTML buttons and provides headings, tables and text-based inspection alongside the SVG. However, compatibility with specific screen readers, Braille displays and assistive-technology combinations has not yet been tested; this prototype must not be treated as a validated accessible product.

### Switch to GRAPH view

The graph view places the same 14 vertices on a circular layout and draws the 21 adjacency edges. It deliberately removes the polytope's geometric embedding. It is a view of the graph, **not** another geometric realization of the associahedron.

## 5. Guided K₅ lessons

The default lesson starts at `v14` and introduces the remaining vertices through a spanning tree of the rotation graph. It then adds the remaining edges, reveals the nine canonical facets and displays the convex hull. On the square `f01`, two independently animated markers trace the distinct two-edge routes from `v01` to `v07`; on the pentagon `f04`, a marker traces the five-edge cycle. The lesson selector also provides the focused `e14` reassociation from `v08` to `v09`. Playback controls sit directly below the stage; the scrubber, time readout and step explanation follow the Manim-Web timeline. The exported construction video uses a short, unboxed cue at each stage; fuller explanations, key ideas and mathematical records remain in the synchronized learner reading area and transcript. The 3D player owns its render loop, while Oracle samples the timeline at 10 Hz for learner-facing UI updates. Both timelines retain the SVG structural fallback and readable transcript. The Manim-Web scene is a labelled and described keyboard-operable group, while the synchronized stage text remains a polite live region.

## 6. Second demonstration: import a `tikz-cd` diagram

1. Select **DIAGRAM INPUT** in the main navigation.
2. The labelled pullback example D-02 is loaded by default.
3. Select **PARSE DIAGRAM**.
4. Confirm the status reads **PASS / D-02 EXACT MATCH**.
5. Select an object in the left-hand object list to inspect its position, incoming/outgoing arrows and source location.
6. Select an arrow to inspect its direction, style, label, original source command and source span.
7. Select a path to inspect its object traversal and edge IDs.
8. Choose D-01 from the example selector and select **LOAD**, then parse it to test the hook-arrow example.

### Try your own source

- Paste one supported `tikzcd` environment into the source box, or select **LOAD .TEX FILE**.
- Select **PARSE DIAGRAM**.
- A custom source is parsed without an expected-fixture comparison. The parser reports whether the structure can be read; it does not invent a comparison result.

The prototype accepts only a single rectangular `tikzcd` environment and the arrow forms listed below. It rejects constructs outside its grammar rather than silently discarding them.

### Supported parser subset (grammar version 0.2.1)

- One `\begin{tikzcd} ... \end{tikzcd}` environment.
- Rectangular rows/cells separated by top-level `\\` and `&`.
- Node labels retained as raw TeX source text.
- `\arrow[...]{r}`, `{l}`, `{d}` and `{u}` for one-cell horizontal/vertical grid moves.
- Optional `hook` style.
- Optional single quoted arrow label, e.g. `\arrow["p_2"]{r}`.
- A trailing apostrophe after a quoted label, e.g. `\arrow["t"']{d}`, recorded as swapped label placement.
- A warning or explicit failure when simple path expansion reaches a cycle or exceeds its limit.

The parser does not expand macros or execute TeX. It rejects environment options, shorthand commands such as `\rar`, diagonal arrows, arbitrary options such as `bend left`, `to` paths, `\matrix`, nested TikZ pictures and malformed grids. These constructs are not imported. Node labels remain raw TeX; only a few common symbols are converted for display.

Object IDs (`n0`, `n1`, …) and arrow IDs (`e1`, `e2`, …) are deterministic in row-major/source order. They are not promised to remain unchanged when a source is reordered or edited; source-span-anchored identity is a later design decision.

The source offsets and line/column positions are references into the input text. The raw source is preserved for each parsed cell and arrow command. Basic common symbols such as `\cap` are displayed as Unicode in the interface, but the underlying stored label remains the original TeX text.

## 6. Math Lab and Help workspaces

The primary navigation has three destinations: **Math Lab**, **Diagram Input** and **Help**. The former K₅ Lab and Learning areas are one Math Lab; Documentation has become a progressive-disclosure Help area. The project principles are secondary material rather than a fifth workspace.

Math Lab is a single mathematical learning environment with a compact topic index, one central stage and one contextual inspector. It provides two coordinated views of the same K₅ object: **Explore** (direct manipulation) and **Guided scene** (a timed mathematical explanation). Selecting a vertex in either view updates the same inspector. The structural index and tables remain available without duplicating the main explorer.

The Math Lab includes the five-input Stasheff associahedron and one local associativity rotation, plus an A₂ quiver-representation example over ℝ. The A₂ example assigns ℝ² to each vertex and compares zero, rank-one projection and identity maps; it is a bounded teaching example, not a general quiver-representation engine. Category theory remains in development. See `docs/MATH_LAB_REDESIGN_SPEC_2026-12-04.md` for the approved layout and design contract.

### Manim-Web guided lessons

Manim-Web is integrated into the normal Math Lab guided-scene view. The exact npm dependency is pinned to `0.42.0` in `package.json` and is loaded locally from `node_modules`; the learner runtime does not fetch the renderer from a CDN. Run `npm install` once from the prototype root to install it.

The default lesson constructs the complete five-input associahedron from `v14`: it introduces all fourteen vertices through a connected spanning tree, adds the remaining edges to reach 21, reveals the three quadrilateral and six pentagonal facets, and finally reveals the convex hull. A separate lesson retains the local rotation `v08 → v09` along `e14`. Both lessons use the canonical `assets/k5.json` coordinates and explicit lesson manifests.

The guided-scene HTML timeline, transcript, vertex index and structural SVG projection remain available if the local package is missing or WebGL cannot start. ManimCE is not included in the current prototype runtime or authoring workflow. The browser scene is authored in TypeScript-compatible JavaScript for Manim-Web; no Python scene execution is involved.

The transcript and semantic controls are not a substitute for accessibility evaluation. Screen-reader/Braille interoperability and blind/low-vision user testing remain outstanding.

## 7. What Oracle does — and does not — conclude


The K₅ validator checks the bundled combinatorial and geometric fixture: 14 vertices, 21 edges, 9 facets (six pentagons and three quadrilaterals), dimension 3, degree 3 at each vertex, connectivity, facet-edge incidence and Euler's formula. It independently derives all five-input binary trees, local rotation adjacency and Loday coordinates, then checks those against the stored data. Version 0.2.0 introduced an exact integer supporting-plane test: it enumerates the 364 triples of the 14 integer Loday points, recovers nine supporting facet sets, and checks that they match the stored facet memberships and edge incidences. This certifies the finite point set and stored combinatorial boundary, not a general associahedron theorem, and it does not turn the display projection into an exact renderer.

The diagram importer extracts **syntax and graph structure**: objects, grid positions, arrows, directions, style/labels, source locations and simple path traversals. It does **not** verify that a diagram commutes. In the returned model, semantic status is `not-evaluated` and commutativity is `not-checked`. Two paths with the same endpoints are not thereby equal.

K₅ is a geometry/graph-navigation example. It is not itself a `tikz-cd` diagram and is not a test of categorical path equality.

## 8. Tests

The current review candidate has 102 automated Python tests and 47 Node tests. The Python suite covers the mathematical, parser, server, workspace and lesson contracts. The Node suite covers the Manim-Web lesson renderer, deterministic mathematical speech and speech playback controller. GitHub Actions runs the Python suite on Python 3.10 and 3.14 and the Node suite on Node.js 22 and 24. The Node suite additionally checks the 51.5-second construction timeline, caption content, camera views derived from the canonical square and pentagonal facet normals, facet-boundary edge IDs, full-hull framing, developer-export duration validation, preview-state restoration, the separate 1× GPU preview cap, speech parsing, and playback state transitions.
From the extracted folder:

```bash
python -m unittest discover -s tests -v
npm test
```

The Python suite is dependency-free; the Node lesson-contract suite runs with `npm run test:lessons` after Node.js is available. The tests check:

- K₅ counts, dimension, graph degree/connectivity, facet sizes/incidence, Euler characteristic, coordinate rule and local-rotation adjacency;
- exact integer supporting-plane enumeration and agreement with all nine stored facets;
- D-01 and D-02 exact comparison against hand-authored fixture structures;
- parallel arrows retaining separate IDs;
- source provenance being present;
- unsupported options, shorthand arrows, diagonal directions and ragged grids failing explicitly;
- empty-cell positions and comments preserving grid structure;
- whitespace around arrow syntax;
- explicit rejection of loop-style options, duplicate style tokens, multiple labels and unclosed quoted labels;
- cycle diagnostics without treating cycles as simple paths;
- parser output not asserting semantic commutativity.

No third-party Python packages are required for the Oracle runtime or Python test suite. Manim-Web is an npm dependency required for the interactive 3D animation layer; the structural lesson fallback does not require it. The one-time install creates `package-lock.json`, which must be retained for a reproducible build.

## 9. Local privacy and safety

The server binds only to `127.0.0.1` / `localhost`; the launcher refuses a remote bind address. Diagram source submitted to the parser remains inside this local Python process and is not sent to a remote service. The app imposes a 100 KB source limit and does not invoke TeX, shell commands or macros.

Do not expose the development server to a public network. This is an undergraduate research prototype, not a security-audited production service.

## 10. Attribution and project status

- The D-01 and D-02 example sources are adaptations of diagrams from Tom Leinster, *Basic Category Theory*, arXiv:1612.09375, under the arXiv edition's CC BY-NC-SA 4.0 licence (see `THIRD_PARTY_NOTICES.md` for the exact scope and conditions). See `THIRD_PARTY_NOTICES.md`. Manim-Web integration evidence and remaining runtime checks are recorded in `docs/MANIM_WEB_INTEGRATION_2026-12-06.md`.
- The K₅ Loday coordinate construction is based on Jean-Louis Loday's associahedron realization; references are listed in `THIRD_PARTY_NOTICES.md`.
- The repository's project licence was recorded as undecided at the inspected baseline. This standalone prototype therefore does not invent a licence for the whole Oracle project.

This Phase 2 Math Lab redesign extends the Phase 1 0.2.1 prototype. It is committed on `phase2/canonical-ir-and-math-voice`, but has not been merged into GitHub `main` or deployed. Its limited parser and K₅ fixture are not evidence that Oracle supports arbitrary diagrams, can prove commutativity or has been evaluated with blind/low-vision participants. Keyboard-operable controls and transcript provisions are implementation features, not a substitute for screen-reader and user testing.
