"""Exact finite-point convex-hull checks for the bundled K5 Loday model.

This test enumerates supporting planes over integer coordinates. It does not
prove a general theorem about associahedra or validate floating-point drawing.
"""
from __future__ import annotations

import json
import itertools
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "assets" / "k5.json").read_text(encoding="utf-8"))


def cross(a: tuple[int, int, int], b: tuple[int, int, int]) -> tuple[int, int, int]:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def subtract(a: tuple[int, int, int], b: tuple[int, int, int]) -> tuple[int, int, int]:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def dot(a: tuple[int, int, int], b: tuple[int, int, int]) -> int:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def supporting_facets(vertices: list[dict]) -> set[frozenset[str]]:
    """Return all coplanar vertex sets of supporting planes (exact integer math)."""
    points = {
        item["id"]: tuple(int(value) for value in item["loday_coordinates"][:3])
        for item in vertices
    }
    result: set[frozenset[str]] = set()
    for a_id, b_id, c_id in itertools.combinations(points, 3):
        a, b, c = points[a_id], points[b_id], points[c_id]
        normal = cross(subtract(b, a), subtract(c, a))
        if normal == (0, 0, 0):
            continue
        signs = {vertex_id: dot(normal, subtract(point, a)) for vertex_id, point in points.items()}
        values = tuple(signs.values())
        if all(value >= 0 for value in values) or all(value <= 0 for value in values):
            coplanar = frozenset(vertex_id for vertex_id, value in signs.items() if value == 0)
            if len(coplanar) >= 3:
                result.add(coplanar)
    return result


class ExactK5SupportingPlaneTests(unittest.TestCase):
    def test_affine_chart_is_exact_integer_projection(self):
        for vertex in DATA["vertices"]:
            loday = vertex["loday_coordinates"]
            affine = vertex["affine_3d_coordinates"]
            self.assertEqual(sum(loday), 10)
            self.assertEqual(tuple(int(value) for value in affine), tuple(loday[:3]))

    def test_all_supporting_facets_match_stored_facet_sets(self):
        computed = supporting_facets(DATA["vertices"])
        stored = {frozenset(facet["boundary"]) for facet in DATA["facets"]}
        self.assertEqual(len(computed), 9)
        self.assertEqual(computed, stored)

    def test_every_stored_boundary_step_is_a_rotation_edge(self):
        edge_pairs = {
            frozenset((edge["source"], edge["target"]))
            for edge in DATA["edges"]
        }
        facet_edge_pairs = set()
        for facet in DATA["facets"]:
            boundary = facet["boundary"]
            self.assertEqual(len(boundary), facet["size"])
            for index, source in enumerate(boundary):
                target = boundary[(index + 1) % len(boundary)]
                pair = frozenset((source, target))
                self.assertIn(pair, edge_pairs)
                facet_edge_pairs.add(pair)
        self.assertEqual(facet_edge_pairs, edge_pairs)

    def test_every_edge_occurs_on_exactly_two_facet_boundaries(self):
        incidence = {}
        for facet in DATA["facets"]:
            boundary = facet["boundary"]
            for index, source in enumerate(boundary):
                target = boundary[(index + 1) % len(boundary)]
                pair = frozenset((source, target))
                incidence[pair] = incidence.get(pair, 0) + 1
        self.assertEqual(len(incidence), 21)
        self.assertTrue(all(count == 2 for count in incidence.values()))

    def test_facet_size_distribution(self):
        sizes = [facet["size"] for facet in DATA["facets"]]
        self.assertEqual(sizes.count(4), 3)
        self.assertEqual(sizes.count(5), 6)


if __name__ == "__main__":
    unittest.main()
