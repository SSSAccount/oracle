# Transcript — One local associativity rotation

This lesson looks at one edge of the five-input Stasheff associahedron. The object is represented by fourteen vertices and twenty-one edges. Each vertex records a fully parenthesized product of the ordered inputs `a`, `b`, `c`, `d` and `e`.

We start at vertex `v08`, whose expression is `((a(bc))(de))`. The left factor is `a(bc)` and the right factor is `(de)`.

The highlighted edge is `e14`. It applies the associative rewrite `a(bc) → (ab)c` to the left factor only. The new expression is `(((ab)c)(de))`, recorded as vertex `v09`.

The order of the five inputs has not changed. The right factor `(de)` has not changed. Only the local grouping of `a`, `b` and `c` has changed.

The two vertices are neighbours because one local associativity rotation transforms one parenthesization into the other. This is a combinatorial edge relation. The geometric camera motion is a visualization of the same stored graph relation, not a proof of a separate algebraic statement.
