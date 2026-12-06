\
# Oracle 0.2.1 — bounded `tikzcd` grammar and parser contract

**Status:** implementation-aligned specification for the current parser. This document does not expand the accepted language or define the future canonical IR.

## 1. Scope

The parser reads one source string containing exactly one `tikzcd` environment. It extracts a rectangular grid of cells, raw cell labels and a bounded set of one-cell arrows. It does not expand macros, execute TeX, compile a diagram, typeset labels, infer a theorem or verify commutativity.

The parser is deliberately a subset reader. Unsupported constructs must fail clearly rather than be silently interpreted as if they were supported.

## 2. Limits

| Limit | Current value |
|---|---:|
| UTF-8 source size | 100,000 bytes |
| Grid objects | 200 |
| Arrow commands | 1,000 |
| Expanded simple paths | 200 |
| Path-expansion work steps | 10,000 |

Comments beginning with an unescaped `%` are masked through the next newline before scanning. Masking preserves newlines and character offsets so the source spans still refer to the user's source. An odd number of consecutive backslashes immediately before `%` prevents comment masking.

## 3. Grammar sketch

The parser is scanner-based: it first locates the environment, then splits the body at top-level grid delimiters while tracking balanced braces, and finally extracts arrow commands from each cell. The following EBNF describes the accepted surface, with the scanner notes below taking precedence where TeX tokenisation is more complicated.

```ebnf
document        = prefix, begin-env, body, end-env, suffix ;
begin-env       = "\\begin", whitespace, "{tikzcd}" ;
end-env         = "\\end", whitespace, "{tikzcd}" ;
body            = row, { row-separator, row } ;
row             = cell, { cell-separator, cell } ;
cell-separator  = "&" ;
row-separator   = "\\\\" ;
cell            = { cell-text | arrow-command } ;
arrow-command   = "\\arrow", whitespace, "[", options, "]",
                  whitespace, "{", direction, "}" ;
direction       = "r" | "l" | "d" | "u" ;
options         = [ option, { ",", option } ] ;
option          = "hook" | quoted-label ;
quoted-label    = '"', { any non-quote, non-newline character }, '"', [ "'" ] ;
whitespace      = { space | tab | carriage-return | newline } ;
```

`prefix` and `suffix` may contain ordinary source text outside the single environment. Environment matching is performed after comment masking. Whitespace after `\\begin`/`\\end` and after `\\arrow` is accepted. Environment options such as `\\begin{tikzcd}[column sep=...]` are rejected.

### Grid scanner rules

- `&` separates cells only at brace depth zero and when it is not escaped.
- `\\\\` separates rows only at brace depth zero and when it is not escaped.
- Braces inside a cell are balanced while splitting the grid. Unmatched or unclosed braces are rejected.
- Every row must have the same number of cells. A trailing newline/empty row after the final row is ignored.
- The product of row count and column count must not exceed 200.
- Empty cells may be represented as structural grid positions; they are not silently removed from the rectangular grid.

### Arrow option rules

- The square-bracket option list is mandatory, though it may be empty (`\\arrow[]{r}`).
- `hook` is the only supported style token. It may appear once.
- At most one quoted label is accepted. A comma inside its quoted string is treated as label text, not an option separator.
- A trailing apostrophe after the closing quote records `label_placement = "swapped"`; otherwise it is `"default"`.
- Quoted labels cannot include a double quote or newline in this subset.
- Direction text is trimmed and must be exactly one of `r`, `l`, `d`, or `u`.
- An arrow connects the current source cell to the immediately adjacent grid cell in that direction. Arrows leaving the grid are rejected. Longer jumps, diagonals and path-style arrows are unsupported.

### Cell labels and unsupported structural commands

After recognized arrow commands are removed, the remaining trimmed cell content is retained as raw TeX label text. A cell with no remaining label content receives `null`. The parser rejects detected structural shortcuts such as `\\ar`, `\\rar`, `\\lar`, `\\dar`, `\\uar`, `\\path`, `\\draw` and `\\matrix`. It also rejects nested `tikzcd`/`tikzpicture` environments, arbitrary arrow options and TeX environment options.

This is not a full TeX lexer. Macro expansion, catcode changes, arbitrary TeX command interpretation, TikZ key semantics, `to` paths, diagonal arrow syntax, matrix constructs and external styles are outside the contract.

## 4. Deterministic record behaviour

- Nodes are assigned `n0`, `n1`, … in row-major grid order.
- Arrows are assigned `e1`, `e2`, … in source scan order after cell scanning.
- Every node and arrow retains source-span and line/column provenance from the original input string.
- Parallel arrows remain separate edge records with distinct IDs.
- A row-major node-reading path is emitted. Arrow-following paths are bounded simple paths; cycles are retained in the graph and diagnosed rather than followed indefinitely.
- The current output labels itself with prototype `schema_version = "0.1.0"` and `parser_version = "0.1.0"`. These are existing prototype fields, not an approved canonical IR or a compatibility promise.

## 5. Semantic boundary

The output must retain:

```json
{
  "semantic_status": "not-evaluated",
  "commutativity": "not-checked"
}
```

A parse success means the supported source structure was extracted. It does not mean a square/diagram commutes, parallel paths are equal, a diagram satisfies a universal property, or labels have been semantically interpreted. Equal endpoints alone do not establish equal composites.

## 6. Acceptance fixtures and outstanding audit

`fixtures/D-01.tex` and `fixtures/D-02.tex` are compared with independent, hand-authored JSON expectations. The automated suite also covers parallel arrow identities, source provenance, rejection of unsupported syntax and malformed grids. Regression cases additionally cover empty-cell positions, comment handling, quoted commas, multiple arrows in one cell, cycles, whitespace around arrow syntax, loop-style-option rejection, duplicate style tokens, multiple labels and unclosed quoted labels. These regression cases do not add self-loop or complex-arrow support. These fixtures are regression examples, not a representative sample of all mathematical diagrams.

Still outstanding before the supported grammar is frozen for a later phase:

1. Human review of this grammar against the actual parser and source-level edge cases.
2. Additional independently authored TikZ-CD fixtures for supported and rejected syntax, with exact source and structural expectations recorded.
3. A decision about which whitespace/formatting changes count as source-preserving versus normalization.
4. Human review of edge cases not represented by the current fixtures, including self-loop semantics (currently unsupported), complex TeX labels and interactions with broader TikZ syntax.

Do not widen the parser or promote its records into the Phase 2 canonical IR as a side effect of this specification.
