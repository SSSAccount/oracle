# Constructing the five-input associahedron K₅

**Runtime:** 51.5 seconds · nine stages

The video itself uses one short, unboxed cue per stage so the geometry stays visible. This transcript carries the fuller explanation, mathematical caveats and route details; the synchronized learner reading area also retains the expanded stage text, key idea and mathematical record.

K₅ is a three-dimensional Stasheff associahedron for five ordered inputs, `a`, `b`, `c`, `d` and `e`. A vertex is one fully parenthesized grouping. An edge joins two vertices when exactly one local associativity rotation changes their grouping.

The geometry comes from the canonical model in `assets/k5.json`. The animation reveals that stored structure; it does not move the mathematical vertices into new positions.

## 1. One grouping has one address — v14

The lesson begins at `v14`, representing `((((ab)c)d)e)`. Its coordinate is already fixed. Growing the point makes the vertex visible; it does not change where the vertex is.

For Oracle, the important idea is that a visual point should remain attached to its symbolic expression and stable identifier. The geometric object and the mathematical description are two views of the same stored item.

## 2–4. Build the rotation graph

The first three edges connect `v14` to `v09`, `v12` and `v13`. Each new edge is one local associativity rewrite, and the neighbouring vertex appears at the far end.

The next stages reach all fourteen vertices. The thirteen edges used to introduce them form a *spanning tree*: a connected scaffold that reaches every vertex. It is not yet the complete set of adjacencies.

The camera stays nearly fixed while the graph grows. A small change of viewpoint happens only after all fourteen vertices exist, to make the network's depth easier to distinguish.

## 5. Complete the one-skeleton

Eight more edges close the rotation graph. The completed one-skeleton has fourteen vertices and twenty-one edges. Every vertex has degree three, and every edge still represents one local associativity rotation.

## 6. A square face — independent rewrites in either order

The camera turns to face the quadrilateral facet `f01`, then makes a second oblique inspection turn so the face can be read without losing its three-dimensional context. Its boundary is:

`v01 → v02 → v07 → v06 → v01`

Two routes start at `v01` and arrive at `v07`:

- `v01 → v02 → v07` first changes `c(de)` into `(cd)e`, then regroups `a` and `b`.
- `v01 → v06 → v07` regroups `a` and `b` first, then changes `c(de)` into `(cd)e`.

The local changes affect separate parts of the expression, so they can be applied in either order. The square makes that commuting pattern visible: two paths, one destination.

## 7. A pentagonal face — the five reassociations

The camera then faces the pentagonal facet `f04` and moves through a second oblique view to expose the five-sided boundary in depth. Its boundary is:

`v02 → v01 → v03 → v05 → v04 → v02`

Across this face, the outer `a` remains fixed while the four inner inputs `b`, `c`, `d` and `e` pass through their five full parenthesizations. A marker follows the five boundary edges; each step is one local associativity rotation.

This is the pentagon-shaped combinatorial pattern associated with associativity coherence. The K₅ model shows parenthesizations and their adjacency; it does **not** encode categorical morphisms or prove equality of composite paths in a category.

## 8. Reveal the solid

The convex hull of the canonical coordinates supplies the three-dimensional body. The vertices remain fixed. Only visibility, face emphasis and the camera orientation change.

The camera returns to a three-quarter view after the square and pentagon have been inspected. It then makes a deliberate final orbit to expose the object's depth, not to complete an arbitrary 360-degree spin. The square and pentagon stages are intentionally longer than the other construction stages so each camera move and path trace has time to be read.

## 9. Why this matters for Oracle

Oracle is intended to make mathematical structures explorable beyond a visual picture. K₅ is a useful test case because one canonical object can be inspected as:

- a geometric solid;
- a labelled set of parenthesizations;
- a graph whose edges name local rewrite operations;
- square and pentagonal faces that show relationships between sequences of rewrites.

A future accessible exploration should let a learner ask what a vertex represents, which rewrite joins two vertices, and why a face has four or five sides. The answer should come from the same structured model that drives the visual rendering. This is the connection to Oracle's goal: visual, symbolic and navigable representations should stay synchronized.

**Model boundary:** this lesson validates the combinatorial and geometric K₅ realisation. It does not test TikZ-CD source parsing or establish category-theoretic composition or equality of paths.
