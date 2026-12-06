# ORACLE â€” Local Mathematical Structure Prototype

**Version:** 0.2.1
**Date:** 5 December 2026
**Status:** Working local prototype; not a deployed release.

This review candidate unifies the former Kâ‚… Lab and Learning workspaces as **Math Lab**. It uses a restrained near-black and muted-blush palette, warmer off-white text, larger typography, a compact topic rail, one mathematical canvas, one inspector and progressively disclosed structural data.

The prototype contains two primary technical capabilities:

1. **Math Lab** â€” an interactive 3D projection and graph view of the five-input Stasheff associahedron, selectable vertices, adjacency inspection, facet selection, keyboard-operable indexes and one guided five-step associativity lesson with play/pause, seek, previous/next, playback speed and selectable mathematical vertices.
2. **Diagram Input** â€” a local Python parser for a deliberately limited `tikz-cd` subset. It reads the project's D-01 and D-02 pullback examples, retains raw node labels and source locations, creates object/arrow/path records, preserves parallel arrows as distinct identities, and compares the known examples with their hand-authored expected structures.

**Help** replaces the former dense Documentation workspace with progressive disclosure for setup, usage, parser scope, privacy boundaries, optional ManimCE authoring and troubleshooting.

The Math Lab also includes a bounded Aâ‚‚ representation-theory example: two vertices, one directed arrow, two real two-dimensional vector spaces and three explicit linear maps. The lesson displays each map's matrix, basis-vector images, rank, kernel and image; it does not claim support for arbitrary quivers.

The browser lesson player does not require Python/Manim beyond Oracle's small local Python server. The visible guided scene is currently rendered independently in browser-native JavaScript/SVG from `animations/k5-associativity/lesson.json` and the canonical Kâ‚… dataset. A separate optional Manim Community Edition scene reads those same files, but it is not yet exported into or executed by the browser player. Thus this candidate demonstrates a shared lesson-data contract, not a completed Manim-authored interactive browser export. No rendered MP4 is included, and no third-party SVG/HTML exporter has been adopted.

This is a local site served by the Python app, not a public hosted deployment. The learner runtime adds no external JavaScript library, database, account, external API or third-party service dependency.

## 1. Requirements

- Python 3.10 or newer.
- A modern browser (Firefox, Chrome, Edge or Safari).
- No `pip install` step is required. The Python application uses only the standard library.

The browser must have JavaScript enabled. Internet access is not required.

## 2. Run Oracle on Windows

1. Download and extract the ZIP file to a normal folder, for example `Desktop\Oracle_Prototype_0.2.1`.
2. Open the extracted folder.
3. Double-click `run_oracle.bat`.
4. A terminal window should display a local address similar to `http://127.0.0.1:8765/`.
5. Your browser should open the Oracle interface automatically. If it does not, copy that address into your browser.
6. Keep the terminal window open while using Oracle. Closing it stops the local program.
7. When you finish, return to the terminal and press **Ctrl+C**.

If the `py` launcher is unavailable, install Python 3.10+ from python.org, reopen the folder, and run this command in Command Prompt:

```bat
python run_oracle.py
```

## 3. Run Oracle on macOS or Linux

Open a terminal in the extracted `Oracle_Prototype_0.2.1` folder and run:

```bash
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

The Math Lab opens first. Its available topics are the Kâ‚… associativity lesson and a bounded Aâ‚‚ quiver-representation example. Category theory remains in development.

### Explore the mathematical object

Choose **Explore** for the interactive polytope or graph view. Choose **Guided Scene** to follow the authored lesson timeline. Both views use the same canonical Kâ‚… data and update the same inspector when a vertex is selected.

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

The canvas is not the only way to explore Kâ‚…. Tab to **Vertex index** and activate any of the 14 normal HTML buttons. The selected structure is exposed in the inspector and in the visible edge/facet tables. The `READ SELECTION ALOUD` button requests the browser's built-in speech synthesis, if the browser and operating system provide it. The interface exposes the vertex index as ordinary HTML buttons and provides headings, tables and text-based inspection alongside the SVG. However, compatibility with specific screen readers, Braille displays and assistive-technology combinations has not yet been tested; this prototype must not be treated as a validated accessible product.

### Switch to GRAPH view

The graph view places the same 14 vertices on a circular layout and draws the 21 adjacency edges. It deliberately removes the polytope's geometric embedding. It is a view of the graph, **not** another geometric realization of the associahedron.

## 5. Second demonstration: import a `tikz-cd` diagram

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

### Supported parser subset in 0.2.1

- One `\begin{tikzcd} ... \end{tikzcd}` environment.
- Rectangular rows/cells separated by top-level `\\` and `&`.
- Node labels retained as raw TeX source text.
- `\arrow[...]{r}`, `{l}`, `{d}` and `{u}` for one-cell horizontal/vertical grid moves.
- Optional `hook` style.
- Optional single quoted arrow label, e.g. `\arrow["p_2"]{r}`.
- A trailing apostrophe after a quoted label, e.g. `\arrow["t"']{d}`, recorded as swapped label placement.
- A warning or explicit failure when simple path expansion reaches a cycle or exceeds its limit.

The parser does not expand macros or execute TeX. It rejects environment options, shorthand commands such as `\rar`, diagonal arrows, arbitrary options such as `bend left`, `to` paths, `\matrix`, nested TikZ pictures and malformed grids. These constructs are not imported. Node labels remain raw TeX; only a few common symbols are converted for display.

Object IDs (`n0`, `n1`, â€¦) and arrow IDs (`e1`, `e2`, â€¦) are deterministic in row-major/source order. They are not promised to remain unchanged when a source is reordered or edited; source-span-anchored identity is a later design decision.

The source offsets and line/column positions are references into the input text. The raw source is preserved for each parsed cell and arrow command. Basic common symbols such as `\cap` are displayed as Unicode in the interface, but the underlying stored label remains the original TeX text.

## 6. Math Lab and Help workspaces

The primary navigation has three destinations: **Math Lab**, **Diagram Input** and **Help**. The former Kâ‚… Lab and Learning areas are one Math Lab; Documentation has become a progressive-disclosure Help area. The project principles are secondary material rather than a fifth workspace.

Math Lab is a single mathematical learning environment with a compact topic index, one central stage and one contextual inspector. It provides two coordinated views of the same Kâ‚… object: **Explore** (direct manipulation) and **Guided scene** (a timed mathematical explanation). Selecting a vertex in either view updates the same inspector. The structural index and tables remain available without duplicating the main explorer.

The Math Lab includes the five-input Stasheff associahedron and one local associativity rotation, plus an Aâ‚‚ quiver-representation example over â„. The Aâ‚‚ example assigns â„Â² to each vertex and compares zero, rank-one projection and identity maps; it is a bounded teaching example, not a general quiver-representation engine. Category theory remains in development.

### ManimCE is optional authoring, not learner runtime

Manim Community Edition (ManimCE) is a Python library for authoring mathematical animations. Learners do not need to install it to use Oracle. In this review candidate, the browser-side guided scene is implemented separately in HTML/SVG/JavaScript. The optional Manim Python scene reads the same lesson manifest and Kâ‚… dataset, but its rendered output is not yet connected to the browser lesson. This is a shared-data prototype, not a verified Manim-to-browser export or an implemented Manim-authored interactive lesson.

The sole available lesson demonstrates edge `e14`: v08 `((a(bc))(de))` to v09 `(((ab)c)(de))`, via `a(bc) â†’ (ab)c`. The moving point travels along this one edge; selecting any other vertex updates the inspector but does not switch the lesson to another rotation. A normalized `t âˆˆ [0,1]` drives the browser-side moving point, and the separate optional Manim scene uses a `ValueTracker` for the corresponding transition. The package pins ManimCE `0.22.1`, but a Manim render has not yet been made in this environment. No MP4 is bundled. Experimental SVG/HTML export extensions are not adopted; their compatibility remains a separate prototype question.

The text transcript and 14-vertex index provide non-animated paths. Semantic controls, keyboard operation, focus visibility and reduced-motion behaviour are implementation features. Screen-reader/Braille and blind/low-vision user testing remain outstanding. An unsynchronized draft WebVTT file is retained in the authoring folder for later timing work; it is not loaded by the learner player and must not be treated as final captions.

## 7. What Oracle does â€” and does not â€” conclude


The Kâ‚… validator checks the bundled combinatorial and geometric fixture: 14 vertices, 21 edges, 9 facets (six pentagons and three quadrilaterals), dimension 3, degree 3 at each vertex, connectivity, facet-edge incidence and Euler's formula. It independently derives all five-input binary trees, local rotation adjacency and Loday coordinates, then checks those against the stored data. Version 0.2.0 introduced an exact integer supporting-plane test: it enumerates the 364 triples of the 14 integer Loday points, recovers nine supporting facet sets, and checks that they match the stored facet memberships and edge incidences. This certifies the finite point set and stored combinatorial boundary, not a general associahedron theorem, and it does not turn the display projection into an exact renderer.

The diagram importer extracts **syntax and graph structure**: objects, grid positions, arrows, directions, style/labels, source locations and simple path traversals. It does **not** verify that a diagram commutes. In the returned model, semantic status is `not-evaluated` and commutativity is `not-checked`. Two paths with the same endpoints are not thereby equal.

Kâ‚… is a geometry/graph-navigation example. It is not itself a `tikz-cd` diagram and is not a test of categorical path equality.

## 8. Tests

The review candidate has 64 automated Python tests. This includes the mathematical/parser/server regression coverage, Math Lab/Help and Manim lesson contract, and the bounded Aâ‚‚ quiver-representation data, map invariants, topic wiring and static JSON endpoint.
From the extracted folder:

```bash
python -m unittest discover -s tests -v
```

The suite is dependency-free and checks:

- Kâ‚… counts, dimension, graph degree/connectivity, facet sizes/incidence, Euler characteristic, coordinate rule and local-rotation adjacency;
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

No third-party Python packages are required for the Oracle runtime tests. ManimCE is declared as an isolated animation-authoring dependency and is not required to run Oracle.

## 9. Local privacy and safety

The server binds only to `127.0.0.1` / `localhost`; the launcher refuses a remote bind address. Diagram source submitted to the parser remains inside this local Python process and is not sent to a remote service. The app imposes a 100 KB source limit and does not invoke TeX, shell commands or macros.

Do not expose the development server to a public network. This is an undergraduate research prototype, not a security-audited production service.

## 10. Attribution and project status

- The D-01 and D-02 example sources are adaptations of diagrams from Tom Leinster, *Basic Category Theory*, arXiv:1612.09375, under the arXiv edition's CC BY-NC-SA 4.0 licence (see `THIRD_PARTY_NOTICES.md` for the exact scope and conditions). See `THIRD_PARTY_NOTICES.md`.
- The Kâ‚… Loday coordinate construction is based on Jean-Louis Loday's associahedron realization; references are listed in `THIRD_PARTY_NOTICES.md`.
- The repository's project licence was recorded as undecided at the inspected baseline. This standalone prototype therefore does not invent a licence for the whole Oracle project.

This Math Lab redesign is a separate local review candidate based on the 0.2.1 prototype; it has not been committed, merged into the existing GitHub `main` branch or deployed. Its limited parser and Kâ‚… fixture are not evidence that Oracle supports arbitrary diagrams, can prove commutativity or has been evaluated with blind/low-vision participants. Keyboard-operable controls and transcript provisions are implementation features, not a substitute for screen-reader and user testing.
