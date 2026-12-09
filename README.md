# Oracle — accessible mathematical diagrams

Oracle is an accessibility-focused research and software project exploring how structured mathematical diagrams can be inspected through coordinated visual, keyboard and nonvisual representations.

The current runnable demonstrator is **Oracle Prototype 0.3.0 (Phase 2)**. It is a local prototype, not a deployed production service.

## What is included

### Math Lab

Math Lab provides two coordinated views of the five-input Stasheff associahedron:

- **Explore:** interact with the mathematical object and inspect its vertices, edges and facets.
- **Guided Scene:** follow a browser-based associativity lesson.

K₅ here means the five-input Stasheff associahedron, with 14 vertices, 21 edges and 9 facets. It does not refer to the graph-theoretic complete graph K5.

Math Lab also includes a bounded A₂ quiver-representation lesson. It assigns ℝ² to each of two vertices and demonstrates three linear maps: zero, projection and identity. This is an authored teaching example, not a general quiver-representation engine.

### Diagram Input

Diagram Input uses a deterministic Python parser for a deliberately limited rectangular subset of `tikz-cd`.

The prototype includes two hand-authored examples, D-01 and D-02. The parser extracts supported diagram structure, including objects, arrows, labels and source positions. Unsupported syntax is rejected.

Successful parsing does not establish that a diagram commutes.

### Help

The Help workspace provides instructions for using the local prototype, understanding its parser boundaries and troubleshooting common issues.

## Screenshots

The following images illustrate the A₂ lesson in desktop and mobile layouts.

![A₂ quiver lesson on desktop](screenshots/a2-quiver-desktop.png)

![A₂ quiver lesson on mobile](screenshots/a2-quiver-mobile.png)

These are Chromium DOM/render harness captures using the prototype's HTML, CSS, JavaScript and local lesson data. Application API responses were stubbed; these are not full live-server end-to-end tests or accessibility user-evaluation results.

## Run Oracle locally

### Requirements

- Python 3.10 or newer
- A modern web browser
- JavaScript enabled

No third-party Python packages are required for the learner runtime.

### Windows

Open `prototype/Oracle_Prototype_0.2.1/` and double-click `run_oracle.bat`.

### macOS and Linux

Open a terminal in `prototype/Oracle_Prototype_0.2.1/` and run:

```bash
python3 run_oracle.py
```

Open the local address printed in the terminal. Stop the server with `Ctrl+C`.

The server binds to the loopback interface (`127.0.0.1`). It is intended for local use, not exposure to a public network.

## Run the tests

From the `prototype/Oracle_Prototype_0.2.1/` directory, run:

```bash
python -m unittest discover -s tests -v
```

## Technical documentation

- [A₂ quiver-representation example](docs/A2_QUIVER_REPRESENTATION_2026-12-05.md)
- [Bounded TikZ-CD grammar](prototype/Oracle_Prototype_0.2.1/docs/TIKZCD_BOUNDED_GRAMMAR_0.2.1.md)
- [Prototype README and operating instructions](prototype/Oracle_Prototype_0.2.1/README.md)
- [Version 0.2.1 release notes](prototype/Oracle_Prototype_0.2.1/RELEASE_NOTES_0.2.1.md)
- [Third-party notices and attribution](prototype/Oracle_Prototype_0.2.1/THIRD_PARTY_NOTICES.md)

## Current limitations

- Diagram Input supports only a bounded subset of `tikz-cd`. It is not an arbitrary TikZ parser.
- Parsing extracts supported syntax and structure. It does not prove categorical commutativity; the semantic result remains not evaluated and commutativity remains unchecked.
- The A₂ example is limited to two real two-dimensional vector spaces, one arrow and three authored maps.
- Manim Community Edition 0.22.1 is an optional animation-authoring environment, not a learner-runtime dependency. The browser Guided Scene is implemented separately in HTML/SVG/JavaScript. The Manim scene has not yet been rendered, and no MP4 is included.
- Screen-reader, Braille-display and blind/low-vision participant evaluation have not yet been completed.
- The application is a local demonstrator. No production deployment is claimed.

## Licensing

A project-wide software licence has not yet been selected. Public repository visibility should not be interpreted as permission to reuse the project's code. See the third-party notices and individual fixture provenance for separately applicable terms.
