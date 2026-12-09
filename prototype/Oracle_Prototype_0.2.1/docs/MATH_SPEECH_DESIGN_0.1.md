# Oracle mathematical speech - design 0.1

Status: first K5-specific implementation; not user-evaluated. It uses a voice installed on the local browser/operating system.

## Existing behaviour
The current button passes raw parenthesized text to SpeechSynthesisUtterance. Oracle does not provide an expression tree or explicit grouping instructions to the speech engine. That makes nested grouping and adjacent letter names dependent on the device voice. This is more precise than saying every browser voice ignores parentheses.

## Deterministic scope
math-speech.js parses only the five-input K5 fully parenthesized binary-product syntax. Atoms must be a, b, c, d, e in that exact order, once each. Invalid input fails closed; this is not a general algebra, TeX or MathML speech engine.

## Spoken forms
- Describe groups: announce every group, its first and second factor, and where it ends.
- Speak brackets: announce every opening and closing parenthesis.
- Verbosity: concise, standard or detailed. Detailed mode also includes Loday coordinates and one-rotation neighbours.
- Voice and rate: choose only voices whose browser metadata reports localService=true and adjust their rate. Voices reported as network-backed are excluded; if no local voice is exposed, playback remains disabled rather than falling back to a network voice.

Atoms are named as “the letter A” through “the letter E” rather than concatenated, to avoid an ambiguity such as “de”.

## Evidence informing the options

The ClearSpeak research programme investigated how lexical wording and prosodic cues affect comprehension of synthesized mathematical expressions for students who are blind or have low vision. Its work includes algebra-level expressions and MathML-driven speech, not categorical diagrams or K5 associahedra:

- Frankel and Brownstein, *An Evaluation of the Usefulness of Prosodic and Lexical Cues for Understanding Synthesized Speech of Mathematics*, ETS Research Report Series (2016), DOI: 10.1002/ets2.12119.
- Frankel, Brownstein, Soiffer and Hansen, *Development and Initial Evaluation of the ClearSpeak Style for Automated Speaking of Algebra*, ETS Research Report Series (2016), DOI: 10.1002/ets2.12103.
- Frankel, Brownstein and Soiffer, *Expanding Audio Access to Mathematics Expressions by Students With Visual Impairments via MathML*, ETS Research Report Series (2017), DOI: 10.1002/ets2.12132.

For this implementation pass, the 2016 cue-evaluation report was available through CoChat as an abstract only; its full methods, participant counts and detailed results have not been independently reviewed here. These reports establish that lexical and prosodic choices have been studied in mathematical speech, not that either Oracle narration mode is superior. The current two modes are testable design options, not a ClearSpeak implementation or a proven best practice. Their usefulness must be evaluated with actual K5/category-theory tasks and blind/low-vision learners.

## Limits
This is deterministic lexical/structural speech preparation followed by ordinary browser speech synthesis. It does not control phonemes or fine prosody. SSML, MathML/ClearSpeak, MathCAT, Nemeth and non-K5 notation are deferred. Real listening checks across browsers/OS voices and BLV learner evaluation remain necessary before claiming accessibility effectiveness.
