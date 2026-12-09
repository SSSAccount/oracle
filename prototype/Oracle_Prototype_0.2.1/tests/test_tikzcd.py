from __future__ import annotations

import json
from pathlib import Path
import unittest

from oracle.tikzcd import ParseError, compare_structure, parse_tikzcd

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures"


class TikzCdFixtureTests(unittest.TestCase):
    def assert_fixture(self, fixture_id: str) -> dict:
        source = (FIXTURES / f"{fixture_id}.tex").read_text(encoding="utf-8")
        expected = json.loads((FIXTURES / f"{fixture_id}.json").read_text(encoding="utf-8"))
        parsed = parse_tikzcd(source)
        self.assertEqual(compare_structure(parsed, expected), [])
        self.assertEqual(parsed["semantic_status"], "not-evaluated")
        self.assertEqual(parsed["commutativity"], "not-checked")
        return parsed

    def test_d01_matches_hand_authored_structure(self) -> None:
        parsed = self.assert_fixture("D-01")
        self.assertEqual([node["label"] for node in parsed["nodes"]], [r"X \cap Y", "Y", "X", "Z"])
        self.assertTrue(all(edge["style"] == "hook" for edge in parsed["edges"]))

    def test_d02_matches_hand_authored_structure(self) -> None:
        parsed = self.assert_fixture("D-02")
        self.assertEqual([edge["label"] for edge in parsed["edges"]], ["p_2", "p_1", "t", "s"])
        self.assertEqual([edge["label_placement"] for edge in parsed["edges"]], ["default", "default", "swapped", "swapped"])

    def test_source_spans_and_locations_are_retained(self) -> None:
        parsed = self.assert_fixture("D-02")
        source = (FIXTURES / "D-02.tex").read_text(encoding="utf-8")
        for node in parsed["nodes"]:
            start, end = node["source_span"]
            self.assertGreaterEqual(start, 0)
            self.assertLessEqual(end, len(source))
            self.assertGreaterEqual(node["source_location"]["line"], 1)
        for edge in parsed["edges"]:
            start, end = edge["source_span"]
            self.assertEqual(source[start:end], edge["source"])
            self.assertGreaterEqual(edge["source_location"]["line"], 1)

    def test_parallel_arrows_keep_distinct_ids(self) -> None:
        source = r'\begin{tikzcd} A \arrow["f"]{r} \arrow["g"]{r} & B \end{tikzcd}'
        parsed = parse_tikzcd(source)
        self.assertEqual(len(parsed["edges"]), 2)
        self.assertEqual([edge["id"] for edge in parsed["edges"]], ["e1", "e2"])
        self.assertEqual({edge["from"] for edge in parsed["edges"]}, {"n0"})
        self.assertEqual({edge["to"] for edge in parsed["edges"]}, {"n1"})
        self.assertEqual([edge["label"] for edge in parsed["edges"]], ["f", "g"])

    def test_quoted_label_with_comma_is_retained(self) -> None:
        parsed = parse_tikzcd(r'\begin{tikzcd} A \arrow["f,g"]{r} & B \end{tikzcd}')
        self.assertEqual(parsed["edges"][0]["label"], "f,g")

    def test_unclosed_environment_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "exactly one tikzcd"):
            parse_tikzcd(r"\begin{tikzcd} A & B")


    def test_environment_options_are_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "environment options are not supported"):
            parse_tikzcd(r"\begin{tikzcd}[column sep=large] A & B \end{tikzcd}")


    def test_nested_tikz_picture_is_rejected(self) -> None:
        source = r"\begin{tikzcd} A \begin{tikzpicture} \end{tikzpicture} & B \end{tikzcd}"
        with self.assertRaisesRegex(ParseError, "Nested TikZ environments"):
            parse_tikzcd(source)

    def test_non_rectangular_grid_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "Non-rectangular"):
            parse_tikzcd(r"\begin{tikzcd} A & B \\ C \end{tikzcd}")

    def test_unsupported_arrow_option_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "Unsupported arrow option"):
            parse_tikzcd(r'\begin{tikzcd} A \arrow[bend left]{r} & B \end{tikzcd}')

    def test_unsupported_direction_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "Unsupported direction"):
            parse_tikzcd(r"\begin{tikzcd} A \arrow[]{dr} & B \\ C & D \end{tikzcd}")

    def test_arrow_leaving_grid_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "leaves the diagram grid"):
            parse_tikzcd(r"\begin{tikzcd} A \arrow[]{l} & B \end{tikzcd}")

    def test_oversized_source_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "100000-byte limit"):
            parse_tikzcd("x" * 100_001)

    def test_comments_do_not_change_cell_structure(self) -> None:
        parsed = parse_tikzcd("\\begin{tikzcd}\n A % comment & ignored\n & B\n\\end{tikzcd}")
        self.assertEqual(len(parsed["nodes"]), 2)
        self.assertEqual(parsed["nodes"][0]["label"], "A")

    def test_empty_cells_remain_distinct_grid_positions(self) -> None:
        parsed = parse_tikzcd(r"\begin{tikzcd} A & \\ & B \end{tikzcd}")
        self.assertEqual([(node["row"], node["col"]) for node in parsed["nodes"]], [(0, 0), (0, 1), (1, 0), (1, 1)])
        self.assertEqual([node["label"] for node in parsed["nodes"]], ["A", None, None, "B"])

    def test_whitespace_only_cell_has_zero_length_source_span(self) -> None:
        source = r"\begin{tikzcd} A &   \\ B & C \end{tikzcd}"
        parsed = parse_tikzcd(source)
        empty = parsed["nodes"][1]
        start, end = empty["source_span"]
        self.assertIsNone(empty["label"])
        self.assertEqual(start, end)
        self.assertEqual(source[start:end], "")
        self.assertEqual(empty["source_location"]["column"], start - source.rfind("\n", 0, start))

    def test_whitespace_around_arrow_parts_is_accepted(self) -> None:
        parsed = parse_tikzcd(r'\begin{tikzcd} A \arrow  [ "f" ]  {r} & B \end{tikzcd}')
        self.assertEqual(len(parsed["edges"]), 1)
        self.assertEqual(parsed["edges"][0]["label"], "f")
        self.assertEqual((parsed["edges"][0]["from"], parsed["edges"][0]["to"]), ("n0", "n1"))

    def test_loop_arrow_style_is_explicitly_rejected(self) -> None:
        source = r"\begin{tikzcd} A \arrow[loop]{r} & B \end{tikzcd}"
        with self.assertRaisesRegex(ParseError, "Unsupported arrow option: 'loop'"):
            parse_tikzcd(source)

    def test_duplicate_hook_option_is_rejected(self) -> None:
        source = r"\begin{tikzcd} A \arrow[hook,hook]{r} & B \end{tikzcd}"
        with self.assertRaisesRegex(ParseError, "Duplicate hook option"):
            parse_tikzcd(source)

    def test_multiple_quoted_arrow_labels_are_rejected(self) -> None:
        source = r'\begin{tikzcd} A \arrow["f","g"]{r} & B \end{tikzcd}'
        with self.assertRaisesRegex(ParseError, "Only one quoted arrow label"):
            parse_tikzcd(source)

    def test_unclosed_quoted_arrow_label_is_rejected(self) -> None:
        source = r'\begin{tikzcd} A \arrow["f]{r} & B \end{tikzcd}'
        with self.assertRaisesRegex(ParseError, "Unclosed"):
            parse_tikzcd(source)


    def test_tikz_cd_shorthand_arrow_is_rejected(self) -> None:
        with self.assertRaisesRegex(ParseError, "Unsupported structural command"):
            parse_tikzcd(r"\begin{tikzcd} A \rar & B \end{tikzcd}")

    def test_cycle_is_reported_without_becoming_a_path(self) -> None:
        source = r"\begin{tikzcd} A \arrow[]{r} & B \arrow[]{l} \\ C & D \end{tikzcd}"
        parsed = parse_tikzcd(source)
        self.assertTrue(any("Cycle edge" in item for item in parsed["diagnostics"]))
        self.assertEqual(parsed["commutativity"], "not-checked")

    def test_semantics_are_not_inferred_from_common_endpoints(self) -> None:
        parsed = self.assert_fixture("D-02")
        self.assertEqual(parsed["semantic_status"], "not-evaluated")
        self.assertEqual(parsed["commutativity"], "not-checked")
        self.assertEqual(parsed["paths"][1]["traversal"][-1], "n3")
        self.assertEqual(parsed["paths"][2]["traversal"][-1], "n3")


    def test_unpaired_unicode_surrogate_is_rejected_with_codepoint_span(self) -> None:
        invalid = chr(0xD800)
        source = r"\\begin{tikzcd} " + invalid + r" & B \\end{tikzcd}"
        with self.assertRaisesRegex(ParseError, "invalid Unicode surrogate") as caught:
            parse_tikzcd(source)
        start = source.index(invalid)
        self.assertEqual((caught.exception.start, caught.exception.end), (start, start + 1))

    def test_astral_unicode_preserves_codepoint_offsets(self) -> None:
        source = r"\\begin{tikzcd} 𝑋 \\arrow[\"f\"]{r} & B \\end{tikzcd}"
        parsed = parse_tikzcd(source)
        edge = parsed["edges"][0]
        start, end = edge["source_span"]
        self.assertEqual(start, source.index(r"\\arrow"))
        self.assertEqual(source[start:end], edge["source"])
        self.assertEqual(parsed["nodes"][0]["label"], "𝑋")

if __name__ == "__main__":
    unittest.main()
