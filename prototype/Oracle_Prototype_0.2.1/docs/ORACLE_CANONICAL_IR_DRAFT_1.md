# Oracle Canonical Intermediate Representation - draft 1

Status: review draft, not a stable public API.
IR version: 1.0.0-draft.1.
Grammar: oracle.tikzcd.bounded version 0.2.1.

## Contract
The IR is the typed, source-derived contract between the bounded tikz-cd parser and future presentation/navigation consumers. It is introduced through an adapter; parse_tikzcd() and POST /api/diagram retain their existing response shapes. POST /api/diagram/ir exposes this draft.

The IR describes parsed structure only. semantics.status is not-evaluated and semantics.commutativity is not-checked. Successful parsing, shared endpoints and path enumeration do not prove that a diagram commutes.

## Versions
- ir_version: serialized contract (1.0.0-draft.1).
- source.grammar.version: accepted syntax boundary (0.2.1).
- source.parser.version: copied from the parser output (0.1.0).

## Records
Objects preserve IDs, raw TeX labels, grid positions and source provenance. An object's current source span is the trimmed cell span, not a label-only span; when an arrow command is written in the same cell, that command is inside the cell span. Arrow records retain their own narrower command spans. A separate label-only span is not currently emitted.
Arrows preserve unique identities, endpoints, direction, style, labels and source provenance. Parallel arrows remain distinct.
Paths contain ordered object IDs and arrow IDs. Node-reading paths contain no arrows; arrow-following paths contain one more object than arrows.
Diagnostics are structured records with code, severity, stage, message and optional provenance.

## Path catalogue
The current parser starts at row-major in-degree-zero nodes with outgoing edges; explores depth-first in source-arrow order; and emits terminal simple paths. Cycle edges remain in the graph but are excluded from simple-path expansion. Enumeration uses parser limits of 200 paths and 10,000 work steps. The catalogue is always marked incomplete, not every mathematical path or composite.

## Provenance
Offsets are Unicode code-point positions in the decoded Python source string, not UTF-8 byte offsets. Spans are half-open [start, end). Lines and columns are one-based. UTF-8 byte length and code-point length are both recorded. Object spans follow the parser's cell-level provenance convention described above; arrow spans identify individual arrow commands. The source is not duplicated in the IR; SHA-256 identifies the exact decoded input revision. Empty whitespace-only cells use a zero-length span at the trimmed insertion point.

## Identity
Existing n0, n1, ... IDs are retained in row-major cell order. Arrow IDs e1, e2, ... follow row-major cell order and command order within each cell. They are deterministic for the same parser/grammar and source revision, not guaranteed to survive arbitrary source edits.

## Validation
The JSON Schema defines serialized shape. The Python domain validator checks IDs, endpoint references, path composability, provenance bounds and the semantic-status boundary. When original source text is supplied, it also checks the Unicode code-point length, UTF-8 byte length and SHA-256 digest against that text, and verifies that each object's and arrow's one-based line/column location matches the provenance span's starting offset. Schema validity alone does not establish graph-level invariants.
