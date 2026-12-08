# Third-party notices and attribution

## D-01 and D-02 mathematical diagram fixtures

The two pullback-square source examples are adaptations of diagrams in:

Leinster, T. (2016). *Basic Category Theory*. Cambridge Studies in Advanced Mathematics, vol. 143, Cambridge University Press (first published 2014); arXiv:1612.09375. The stable arXiv record is https://arxiv.org/abs/1612.09375. The arXiv edition identifies the work as CC BY-NC-SA 4.0; the author's book page independently states the same licence.

- D-01 is adapted from Example 5.1.17(b), book p. 117.
- D-02 is adapted from Definition 5.1.15, equation (5.7), book p. 114.

**These fixture files and their adaptations are identified as CC BY-NC-SA 4.0 material.** Reuse must preserve attribution, link to the licence, indicate changes, remain non-commercial and distribute adaptations under the same licence. See https://creativecommons.org/licenses/by-nc-sa/4.0/. This notice applies to the identified adapted fixtures, not to the entire Oracle repository.

## K₅ associahedron references

The five-input associahedron's combinatorial model and Loday coordinate realization are informed by:

- Loday, J.-L. (2004). “Realization of the Stasheff polytope.” *Archiv der Mathematik*, 83, 267–278. https://doi.org/10.1007/s00013-004-1026-y
- Pilaud, V., Santos, F. and Ziegler, G. M. (2023). “Celebrating Loday's associahedron.” *Archiv der Mathematik*, 121, 559–601. https://doi.org/10.1007/s00013-023-01895-6

The JSON data in `assets/k5.json` is an Oracle-generated finite coordinate/adjacency/facet fixture for this mathematical object. These references are scholarly attribution; no third-party figure or source-code file from those papers is bundled.

## Manim-Web (browser animation dependency)

Oracle's Math Lab uses the `manim-web` npm package, pinned to version `0.42.0`, as a locally installed browser-side animation renderer. The package is distributed under the MIT licence and its upstream source repository is https://github.com/maloyan/manim-web. The package is not copied into this repository; `npm install` obtains it from the npm registry into the local `node_modules` directory. This notice records the dependency and does not make Oracle or other Oracle files MIT-licensed.

## Oracle project licence

No project-wide open-source licence is declared by this package. The existing Oracle Git repository's project-licence decision remains undecided. Do not assume that all Oracle source code is MIT, Apache-2.0 or otherwise licensed for unrestricted reuse. The specific D-01/D-02 fixture licensing above remains in force regardless of the project-wide decision.
