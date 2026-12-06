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
