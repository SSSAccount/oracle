# A₂ quiver representation — bounded Math Lab example

**Date:** 5 December 2026
**Status:** Implemented as one explicit teaching example; not a general quiver-representation engine.

## Mathematical object

A quiver is a directed graph \(Q=(Q_0,Q_1,s,t)\), where \(Q_0\) is its set of vertices, \(Q_1\) is its set of arrows, and \(s,t:Q_1\to Q_0\) assign the source and target of each arrow.

A representation of a quiver over a field \(k\) assigns a vector space \(V_i\) to each vertex \(i\in Q_0\), and a linear map

\[
 f_a:V_{s(a)}\longrightarrow V_{t(a)}
\]

to each arrow \(a\in Q_1\). The vector spaces and linear maps are part of the representation; a drawing of the directed graph alone is not a complete representation.

The first Oracle example uses the quiver \(A_2\):

\[
1\xrightarrow{\alpha}2.
\]

It assigns \(V_1=\mathbb R^2\) with basis \((e_1,e_2)\), and \(V_2=\mathbb R^2\) with basis \((u_1,u_2)\). The arrow is assigned a map \(f_\alpha:V_1\to V_2\). In the stated bases, the matrix convention is that columns are source-basis coordinates and rows are target-basis coordinates.

## Included examples

| Map | Matrix | Kernel | Image | Rank |
|---|---|---|---|---:|
| Zero | \(\begin{bmatrix}0&0\\0&0\end{bmatrix}\) | \(\operatorname{span}(e_1,e_2)\) | \(\{0\}\) | 0 |
| Projection onto first coordinate | \(\begin{bmatrix}1&0\\0&0\end{bmatrix}\) | \(\operatorname{span}(e_2)\) | \(\operatorname{span}(u_1)\) | 1 |
| Identity | \(\begin{bmatrix}1&0\\0&1\end{bmatrix}\) | \(\{0\}\) | \(\operatorname{span}(u_1,u_2)\) | 2 |

For the projection, \(f_\alpha(e_1)=u_1\) and \(f_\alpha(e_2)=0\). Its rank is one and nullity is one, illustrating rank–nullity for the two-dimensional source space.

## Implementation boundary

The prototype's `assets/quiver-a2.json` is the lesson data source. The Math Lab renders the two vertices, the directed arrow, the assigned vector spaces and bases, the selected matrix, basis-vector images, rank, nullity, kernel and image. A learner can switch among the three maps and inspect the image of either source basis vector.

This is intentionally limited to one quiver shape, two real two-dimensional vector spaces, one arrow and three authored maps. It does **not** implement arbitrary quiver input, general-dimensional spaces, matrix editing, representations as modules, morphisms of representations, isomorphism/decomposition algorithms, or a general quiver parser. Category theory remains in development. The example preserves both graph direction and assigned representation data.

## Verification evidence

The current prototype includes tests for the quiver's vertices and arrow direction, the assigned field/vector spaces/bases, all three matrices and their expected rank/kernel/image data, Math Lab topic wiring, and local JSON serving. DOM-level browser checks exercise topic switching and the three example states. These tests establish this finite authored lesson only; they do not establish general representation-theory coverage or assistive-technology usability.
