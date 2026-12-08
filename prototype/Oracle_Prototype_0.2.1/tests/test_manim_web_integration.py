from __future__ import annotations

import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
MODEL = json.loads((ROOT / "assets/k5.json").read_text(encoding="utf-8"))
CONSTRUCTION = json.loads((ROOT / "animations/k5-construction.lesson.json").read_text(encoding="utf-8"))
ROTATION = json.loads((ROOT / "animations/k5-associativity/lesson.json").read_text(encoding="utf-8"))


class ManimWebIntegrationTests(unittest.TestCase):
    def test_npm_dependency_is_exactly_pinned(self):
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(package["dependencies"]["manim-web"], "0.42.0")

    def test_construction_timeline_is_contiguous_and_51_5_seconds(self):
        self.assertEqual(CONSTRUCTION["duration_ms"], 51_500)
        cursor = 0
        for step in CONSTRUCTION["steps"]:
            self.assertEqual(step["at_ms"], cursor)
            self.assertGreater(step["hold_ms"], 0)
            self.assertTrue(step["title"] and step["description"] and step["expression"])
            cursor += step["hold_ms"]
        self.assertEqual(cursor, CONSTRUCTION["duration_ms"])

    def test_face_inspection_stages_have_deliberate_camera_time(self):
        by_id = {step["id"]: step for step in CONSTRUCTION["steps"]}
        self.assertEqual((by_id["quadrilateral-facets"]["at_ms"], by_id["quadrilateral-facets"]["hold_ms"]), (25_500, 7_500))
        self.assertEqual((by_id["pentagonal-facets"]["at_ms"], by_id["pentagonal-facets"]["hold_ms"]), (33_000, 8_500))
        self.assertEqual((by_id["solid"]["at_ms"], by_id["complete-object"]["at_ms"]), (41_500, 47_000))

    def test_construction_introduces_all_canonical_objects_once(self):
        for key, records in (("vertices", MODEL["vertices"]), ("edges", MODEL["edges"]), ("facets", MODEL["facets"])):
            introduced = [item_id for step in CONSTRUCTION["steps"] for item_id in step[key]]
            self.assertEqual(len(introduced), len(set(introduced)))
            self.assertEqual(set(introduced), {record["id"] for record in records})

    def test_vertex_introduction_edges_form_a_spanning_tree(self):
        known = {CONSTRUCTION["root_vertex"]}
        introduced_edges = []
        for step in CONSTRUCTION["steps"]:
            step_edges = [next(edge for edge in MODEL["edges"] if edge["id"] == edge_id) for edge_id in step["edges"]]
            for vertex_id in step["vertices"]:
                joining = next((edge for edge in step_edges if
                    (edge["source"] == vertex_id and edge["target"] in known) or
                    (edge["target"] == vertex_id and edge["source"] in known)), None)
                if vertex_id == CONSTRUCTION["root_vertex"]:
                    continue
                self.assertIsNotNone(joining, vertex_id)
                introduced_edges.append(joining["id"])
                known.add(vertex_id)
        self.assertEqual(len(known), 14)
        self.assertEqual(len(set(introduced_edges)), 13)

    def test_facets_are_revealed_after_their_boundaries(self):
        known_vertices = {CONSTRUCTION["root_vertex"]}
        known_edges = set()
        for step in CONSTRUCTION["steps"]:
            known_vertices.update(step["vertices"])
            known_edges.update(step["edges"])
            for facet_id in step["facets"]:
                facet = next(item for item in MODEL["facets"] if item["id"] == facet_id)
                self.assertTrue(set(facet["boundary"]).issubset(known_vertices))
                for index, source in enumerate(facet["boundary"]):
                    target = facet["boundary"][(index + 1) % len(facet["boundary"])]
                    self.assertTrue(any(edge["id"] in known_edges and {edge["source"], edge["target"]} == {source, target} for edge in MODEL["edges"]))

    def test_e14_rotation_remains_a_separate_second_lesson(self):
        self.assertEqual((ROTATION["edge_id"], ROTATION["source_vertex"], ROTATION["target_vertex"]), ("e14", "v08", "v09"))
        self.assertEqual(ROTATION["duration_ms"], 13_000)
        cursor = 0
        for step in ROTATION["steps"]:
            self.assertEqual(step["at_ms"], cursor)
            cursor += step["hold_ms"]
        self.assertEqual(cursor, ROTATION["duration_ms"])

    def test_renderer_is_local_and_normal_app_has_structural_fallback(self):
        renderer = (ROOT / "animations/manim-web/k5-renderer.js").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("/node_modules/manim-web/dist/manim-web.browser.js", renderer)
        self.assertNotIn("https://", renderer)
        self.assertIn("ConvexHull3D", renderer)
        self.assertIn("GrowAlongPath3D", renderer)
        self.assertIn("GrowFromCenter", renderer)
        self.assertIn("CameraFocus", renderer)
        self.assertIn("new ManimWeb.Create3D", renderer)
        self.assertIn("new ManimWeb.GrowFromCenter(marker", renderer)
        self.assertIn("marker.animate.moveTo(targetPoint).withDuration(stageSeconds(transition))", renderer)
        self.assertNotIn("new ManimWeb.FadeIn", renderer)
        self.assertIn("renderConstructionFallback", app)
        self.assertIn('id="manim-stage"', html)
        self.assertIn('id="lesson-stage"', html)
        self.assertIn('id="lesson-play"', html)
        self.assertIn("[data-player-bar]", (ROOT / "styles.css").read_text(encoding="utf-8"))

    def test_manimce_and_isolated_experiment_are_removed(self):
        self.assertFalse((ROOT / "animations/k5-associativity/scene.py").exists())
        self.assertFalse((ROOT / "animations/k5-associativity/render.py").exists())
        self.assertFalse((ROOT / "experiments/manim-web-poc").exists())


if __name__ == "__main__":
    unittest.main()
