from __future__ import annotations

import json
from pathlib import Path
import unittest

from oracle.k5 import validate_k5

ROOT = Path(__file__).resolve().parents[1]


class K5Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads((ROOT / "assets" / "k5.json").read_text(encoding="utf-8"))

    def test_independent_structural_validation_passes(self) -> None:
        self.assertEqual(validate_k5(self.data), [])

    def test_recorded_validation_has_twelve_passes(self) -> None:
        checks = self.data["checks"]
        self.assertEqual(len(checks), 12)
        self.assertTrue(all(checks.values()))

    def test_expected_counts_and_facet_types(self) -> None:
        self.assertEqual(self.data["counts"]["vertices"], 14)
        self.assertEqual(self.data["counts"]["edges"], 21)
        self.assertEqual(self.data["counts"]["facets"], 9)
        self.assertEqual(self.data["counts"]["facet_sizes"], {"4": 3, "5": 6})

    def test_edge_endpoints_exist(self) -> None:
        ids = {vertex["id"] for vertex in self.data["vertices"]}
        self.assertTrue(all(edge["source"] in ids and edge["target"] in ids for edge in self.data["edges"]))

    def test_k5_limitation_is_explicit(self) -> None:
        limitations = " ".join(self.data["limitations"])
        self.assertIn("does not test tikz-cd source parsing", limitations)
        self.assertIn("does not establish category-theoretic composition", limitations)


if __name__ == "__main__":
    unittest.main()
