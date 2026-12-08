from __future__ import annotations

from html.parser import HTMLParser
from pathlib import Path
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text(encoding="utf-8")
JS = (ROOT / "app.js").read_text(encoding="utf-8")


class OracleMarkupParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.workspace_links: list[str] = []
        self.nav_buttons: list[str] = []
        self._inside_main_nav = False
        self._current_nav_button = False
        self._buffer: list[str] = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.append(attrs["id"])
        if attrs.get("data-workspace-link"):
            self.workspace_links.append(attrs["data-workspace-link"])
        if tag == "nav" and attrs.get("aria-label") == "Main navigation":
            self._inside_main_nav = True
        if tag == "button" and self._inside_main_nav:
            self._current_nav_button = True
            self._buffer = []

    def handle_data(self, data):
        if self._current_nav_button:
            self._buffer.append(data)

    def handle_endtag(self, tag):
        if tag == "button" and self._current_nav_button:
            self.nav_buttons.append(" ".join(" ".join(self._buffer).split()))
            self._current_nav_button = False
            self._buffer = []
        if tag == "nav":
            self._inside_main_nav = False


class WorkspaceAndContentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parsed = OracleMarkupParser()
        cls.parsed.feed(HTML)
        cls.model = json.loads((ROOT / "assets" / "k5.json").read_text(encoding="utf-8"))
        cls.lesson = json.loads((ROOT / "animations" / "k5-associativity" / "lesson.json").read_text(encoding="utf-8"))

    def test_three_primary_workspaces_exist(self):
        expected = {"workspace-mathlab", "workspace-diagram", "workspace-help"}
        self.assertTrue(expected.issubset(set(self.parsed.ids)))
        self.assertNotIn("workspace-learning", self.parsed.ids)
        self.assertNotIn("workspace-documentation", self.parsed.ids)

    def test_main_navigation_has_three_clear_destinations(self):
        self.assertEqual(set(self.parsed.workspace_links), {"mathlab", "diagram", "help"})
        self.assertEqual(self.parsed.nav_buttons, ["MATH LAB", "DIAGRAM INPUT", "HELP"])

    def test_workspace_switcher_maps_only_declared_sections(self):
        self.assertIn('mathlab: "workspace-mathlab"', JS)
        self.assertIn('diagram: "workspace-diagram"', JS)
        self.assertIn('help: "workspace-help"', JS)
        self.assertIn('if (!Object.hasOwn(workspaces, name)) return;', JS)

    def test_math_lab_has_one_explorer_and_one_guided_scene(self):
        self.assertIn('id="k5-stage"', HTML)
        self.assertIn('id="lesson-stage"', HTML)
        self.assertIn('data-math-mode="explore"', HTML)
        self.assertIn('data-math-mode="lesson"', HTML)
        self.assertNotIn('id="learning-k5-stage"', HTML)
        self.assertNotIn('id="learning-video"', HTML)

    def test_guided_scene_controls_are_semantic_and_complete(self):
        for control_id in ("lesson-play", "lesson-progress", "lesson-play-label"):
            self.assertIn(f'id="{control_id}"', HTML)
        self.assertIn('type="range"', HTML)
        self.assertIn('class="lesson-playback"', HTML)
        self.assertIn('class="lesson-explanation"', HTML)
        self.assertNotIn('id="lesson-previous"', HTML)
        self.assertNotIn('id="lesson-next"', HTML)
        self.assertNotIn('id="lesson-speed"', HTML)
        self.assertIn('aria-label="Animation progress"', HTML)
        self.assertIn('START ANIMATION', HTML)
        self.assertIn('aria-live="polite" aria-atomic="true" class="lesson-reading"', HTML)
        self.assertIn('Read the lesson transcript', HTML)
        self.assertIn('role="group"', HTML)
        self.assertIn('tabindex="0"', HTML)
        self.assertIn('event.key === "Enter" || event.key === " "', JS)
        self.assertIn('prefers-reduced-motion: reduce', JS)
        self.assertIn('selectedVertex: "v08"', JS)
        self.assertIn('focusZone === "lesson"', JS)
        self.assertIn('focusZone === "index"', JS)

    def test_review_deep_links_select_a_workspace_or_guided_scene(self):
        self.assertIn('new URLSearchParams(window.location.search)', JS)
        self.assertIn('params.get("view") === "lesson"', JS)

    def test_browser_and_manim_web_use_canonical_model_and_manifests(self):
        construction = json.loads((ROOT / "animations" / "k5-construction.lesson.json").read_text(encoding="utf-8"))
        renderer = (ROOT / "animations" / "manim-web" / "k5-renderer.js").read_text(encoding="utf-8")
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        self.assertIn('/animations/k5-associativity/lesson.json', JS)
        self.assertIn('/animations/k5-construction.lesson.json', JS)
        self.assertIn('affine_3d_coordinates', renderer)
        self.assertIn('ConvexHull3D', renderer)
        self.assertEqual(package["dependencies"]["manim-web"], "0.42.0")
        self.assertEqual(construction["root_vertex"], "v14")
        self.assertEqual(construction["duration_ms"], 51500)
        self.assertIn("mountK5Manim", JS)

    def test_lesson_manifest_edge_matches_canonical_k5_dataset(self):
        self.assertEqual(self.lesson["duration_ms"], sum(step["hold_ms"] for step in self.lesson["steps"]))
        self.assertEqual(self.lesson["steps"][0]["at_ms"], 0)
        for previous, current in zip(self.lesson["steps"], self.lesson["steps"][1:]):
            self.assertEqual(current["at_ms"], previous["at_ms"] + previous["hold_ms"])
        edge = next(edge for edge in self.model["edges"] if edge["id"] == self.lesson["edge_id"])
        self.assertEqual(edge["source"], self.lesson["source_vertex"])
        self.assertEqual(edge["target"], self.lesson["target_vertex"])
        self.assertEqual(self.lesson["source_vertex"], "v08")
        self.assertEqual(self.lesson["target_vertex"], "v09")
        self.assertEqual(self.lesson["parameter"]["id"], "t")
        self.assertEqual((self.lesson["parameter"]["minimum"], self.lesson["parameter"]["maximum"]), (0.0, 1.0))
        self.assertEqual(self.lesson["parameter"]["step_id"], "local-rewrite")

    def test_k5_stays_the_five_input_stasheff_associahedron(self):
        self.assertEqual(len(self.model["vertices"]), 14)
        self.assertEqual(len(self.model["edges"]), 21)
        self.assertEqual(len(self.model["facets"]), 9)
        self.assertIn("not the graph-theoretic complete graph K5", HTML)

    def test_help_discloses_setup_boundaries_and_optional_manim(self):
        for phrase in ("run_oracle.bat", "python3 run_oracle.py", "--port 9000", "100 KB", "127.0.0.1", "Manim-Web", "npm install", "ManimCE is not part of the prototype runtime"):
            self.assertIn(phrase, HTML)
        self.assertIn("commutativity", HTML)

    def test_full_lesson_transcript_is_retained_but_not_claimed_as_synced_captions(self):
        lesson_dir = ROOT / "animations" / "k5-associativity"
        transcript = (lesson_dir / "transcript.md").read_text(encoding="utf-8")
        self.assertIn("v08", transcript)
        self.assertIn("v09", transcript)
        self.assertIn("The order of the five inputs", transcript)
        construction = (ROOT / "animations" / "k5-construction.transcript.md").read_text(encoding="utf-8")
        self.assertIn("spanning tree", construction)
        self.assertIn("convex hull", construction)
        readme = (lesson_dir / "README.md").read_text(encoding="utf-8")
        self.assertIn("Manim-Web", readme)

    def test_ids_are_unique_and_no_stale_workspace_links_remain(self):
        duplicates = {item for item in self.parsed.ids if self.parsed.ids.count(item) > 1}
        self.assertEqual(duplicates, set())
        self.assertFalse({"k5", "documentation", "learning"} & set(self.parsed.workspace_links))


if __name__ == "__main__":
    unittest.main()
