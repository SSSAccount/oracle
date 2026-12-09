# Oracle Phase 2 - decision and self-audit log

Date: 9 December 2026.
Working branch: phase2/canonical-ir-and-math-voice.
Baseline parent: 87be5ce8fa1c860c85c206390623dd0ca5b8f6ab.

## D-IR-01 - Adapter, not parser rewrite
Decision: preserve parse_tikzcd() and its legacy response; adapt output through oracle.ir and expose POST /api/diagram/ir.
Reason: fixture tests and Diagram Input depend on legacy keys. The adapter separates the IR contract from grammar changes.
Rejected: replacing the legacy response in place, migrating the UI prematurely, or adding a generic interchange layer.

## D-IR-02 - Independent version dimensions
Decision: IR 1.0.0-draft.1, grammar 0.2.1, parser version copied from output (0.1.0).
Reason: schema, grammar and implementation are separate compatibility surfaces.

## D-IR-03 - Honest identity scope
Decision: retain current n* object IDs and e* arrow IDs. Objects are row-major; arrows follow row-major cell then command order. They are deterministic within a source revision, not across edits.
Reason: mirror observed implementation; do not invent a cross-edit anchor algorithm.

## D-IR-04 - Provenance convention
Decision: Unicode code-point offsets, half-open spans, one-based line/column.
Reason: Python indexes strings by code point; byte offsets mislocate non-ASCII labels. An empty whitespace-only cell is a zero-length span at its trimmed insertion point.

## D-IR-05 - Bounded path catalogue
Decision: mark it incomplete and declare source-order DFS, in-degree-zero starts, terminal-only emission, cycle exclusion and parser limits.
Reason: the current parser does not enumerate every possible path.

## D-IR-06 - Explicit semantic boundary
Decision: require not-evaluated and not-checked.
Reason: syntax and common endpoints do not prove equality of composites or commutativity.

## D-VOICE-01 - Parse before synthesis
Decision: parse K5 notation into a binary product tree and generate speech from it.
Reason: changing the TTS voice alone cannot fix missing structural instructions.
Rejected: LLM rewriting (violates deterministic/no-AI product boundary), remote TTS (violates local-only boundary), universal TeX/MathML engine now (scope too broad).

## D-VOICE-02 - Two grouping vocabularies
Decision: explicit group narration or literal spoken parentheses.
Reason: both preserve nesting; listener preferences must be tested rather than assumed.

## D-VOICE-03 - Separate voice from math
Decision: list only device voices marked localService=true, allow rate and verbosity, disable playback if no local voice is exposed, and store small preferences in local browser storage.
Reason: timbre and mathematical structure are independent user choices.

## Self-audits
- Before coding: the K5 speech handler was identified as the causal owner; changing voice alone was rejected.
- During model design: adapter preserved legacy clients; grammar stayed frozen; versions were separated.
- Data model: provenance, bounded paths, parallel-arrow identity and non-persistent IDs were made explicit.
- Privacy: no cloud TTS, AI runtime, telemetry, accounts, or remote processing.
- Validation: schema and domain tests plus focused server tests were added. Automated checks do not establish speech intelligibility or BLV usability.
- Deferred: browser/device listening and blind/low-vision learner evaluation remain outstanding. IR remains a review draft.


## D-VOICE-04 - Local-service enforcement (post-commit audit)
Decision: filter the browser voice list to localService === true and refuse playback when no such voice is exposed.
Reason: some browser speech engines expose network-backed voices. The earlier selector included all returned voices and therefore could not guarantee the local-only boundary. The stricter filter trades availability for privacy and offline operation.


## D-VOICE-05 - Treat narration styles as hypotheses
Decision: retain both explicit group narration and literal-parenthesis speech as alternatives; do not declare either the default best style on literature alone.
Reason: ClearSpeak research examined lexical and prosodic cues in algebra-level mathematical speech, but that evidence does not establish the best speech style for K5 or categorical diagrams. The retrieved 2016 cue-evaluation item was abstract-only in this audit. Actual K5 task-based comparison and BLV evaluation remain necessary.
