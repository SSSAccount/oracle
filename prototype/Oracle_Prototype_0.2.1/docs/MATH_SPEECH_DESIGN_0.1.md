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

## Limits
This is deterministic lexical/structural speech preparation followed by ordinary browser speech synthesis. It does not control phonemes or fine prosody. SSML, MathML/ClearSpeak, MathCAT, Nemeth and non-K5 notation are deferred. Real listening checks across browsers/OS voices and BLV learner evaluation remain necessary before claiming accessibility effectiveness.
