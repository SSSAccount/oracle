from __future__ import annotations

import json
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "assets" / "quiver-a2.json"


class A2QuiverLessonTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        cls.page = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.script = (ROOT / "app.js").read_text(encoding="utf-8")

    @staticmethod
    def matrix_rank(matrix: list[list[int]]) -> int:
        a, b = matrix[0]
        c, d = matrix[1]
        if a * d - b * c != 0:
            return 2
        return 1 if any(value != 0 for row in matrix for value in row) else 0

    def test_quiver_shape_and_arrow_direction_are_explicit(self) -> None:
        self.assertEqual([vertex["id"] for vertex in self.data["vertices"]], ["1", "2"])
        self.assertEqual(len(self.data["arrows"]), 1)
        arrow = self.data["arrows"][0]
        self.assertEqual((arrow["source"], arrow["target"]), ("1", "2"))
        self.assertEqual(arrow["map_symbol"], "f_α")

    def test_representation_assigns_two_dimensional_real_vector_spaces(self) -> None:
        spaces = {space["vertex_id"]: space for space in self.data["vector_spaces"]}
        self.assertEqual(set(spaces), {"1", "2"})
        self.assertEqual(self.data["field"]["symbol"], "ℝ")
        self.assertEqual(spaces["1"]["dimension"], 2)
        self.assertEqual(spaces["2"]["dimension"], 2)
        self.assertEqual(spaces["1"]["basis"], ["e₁", "e₂"])
        self.assertEqual(spaces["2"]["basis"], ["u₁", "u₂"])

    def test_each_example_matrix_matches_its_rank_kernel_and_image(self) -> None:
        expected = {
            "zero": (0, ["e₁", "e₂"], []),
            "projection": (1, ["e₂"], ["u₁"]),
            "identity": (2, [], ["u₁", "u₂"]),
        }
        examples = {example["id"]: example for example in self.data["examples"]}
        self.assertEqual(set(examples), set(expected))
        for example_id, (rank, kernel_basis, image_basis) in expected.items():
            with self.subTest(example=example_id):
                example = examples[example_id]
                matrix = example["matrix"]
                self.assertEqual(len(matrix), 2)
                self.assertTrue(all(len(row) == 2 for row in matrix))
                self.assertTrue(all(type(value) is int for row in matrix for value in row))
                self.assertEqual(self.matrix_rank(matrix), rank)
                self.assertEqual(example["kernel_basis"], kernel_basis)
                self.assertEqual(example["image_basis"], image_basis)
                self.assertEqual(rank + len(kernel_basis), 2)
                self.assertEqual(len(image_basis), rank)

                source_coordinates = {"e₁": (1, 0), "e₂": (0, 1)}
                target_coordinates = {"u₁": (1, 0), "u₂": (0, 1)}
                for basis_vector in kernel_basis:
                    vector = source_coordinates[basis_vector]
                    result = tuple(sum(matrix[row][column] * vector[column] for column in range(2)) for row in range(2))
                    self.assertEqual(result, (0, 0))

                image_vectors = [target_coordinates[label] for label in image_basis]
                for column in range(2):
                    image = (matrix[0][column], matrix[1][column])
                    if not image_vectors:
                        self.assertEqual(image, (0, 0))
                    elif len(image_vectors) == 1:
                        direction = image_vectors[0]
                        self.assertEqual(image[0] * direction[1], image[1] * direction[0])

    def test_lesson_is_available_from_math_lab_topic_index(self) -> None:
        self.assertIn('data-math-topic="a2"', self.page)
        self.assertIn('id="a2-topic-content"', self.page)
        self.assertIn('id="a2-example"', self.page)
        self.assertIn('id="a2-matrix"', self.page)
        self.assertIn('id="a2-basis-image"', self.page)
        self.assertIn('id="a2-kernel"', self.page)
        self.assertIn('id="a2-image"', self.page)
        self.assertIn('id="a2-invariants-region"', self.page)
        self.assertIn('aria-live="polite"', self.page)
        self.assertIn('aria-atomic="true"', self.page)

    def test_lesson_loader_and_topic_switch_are_bound(self) -> None:
        self.assertIn('/assets/quiver-a2.json', self.script)
        self.assertIn('function setMathTopic', self.script)
        self.assertIn('function renderA2Representation', self.script)
        self.assertIn('data-math-topic', self.script)
        self.assertIn('scrollIntoView({ block: "nearest", inline: "center" })', self.script)


if __name__ == "__main__":
    unittest.main()
