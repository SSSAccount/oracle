from __future__ import annotations
import json
from pathlib import Path
import unittest
from oracle.ir import build_canonical_ir, parse_tikzcd_to_ir, validate_canonical_ir
from oracle.tikzcd import parse_tikzcd, compare_structure

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures"

class CanonicalIRTests(unittest.TestCase):
    def build_fixture(self, fixture_id: str) -> tuple[dict, str]:
        source = (FIXTURES / f"{fixture_id}.tex").read_text(encoding="utf-8")
        parsed = parse_tikzcd(source)
        expected = json.loads((FIXTURES / f"{fixture_id}.json").read_text(encoding="utf-8"))
        self.assertEqual(compare_structure(parsed, expected), [])
        return build_canonical_ir(parsed, source), source

    def test_d01_typed_records_and_labels(self):
        ir, source = self.build_fixture("D-01")
        self.assertEqual(ir["ir_version"], "1.0.0-draft.1")
        self.assertEqual(len(ir["objects"]), 4)
        self.assertEqual(len(ir["arrows"]), 4)
        self.assertEqual(ir["objects"][0]["label"], r"X \cap Y")
        self.assertEqual(validate_canonical_ir(ir, source), [])

    def test_d02_two_paths_remain_distinct_and_unevaluated(self):
        ir, source = self.build_fixture("D-02")
        paths = [item for item in ir["paths"] if item["kind"] == "arrow-following"]
        self.assertEqual(len(paths), 2)
        self.assertEqual(paths[0]["object_ids"][-1], paths[1]["object_ids"][-1])
        self.assertNotEqual(paths[0]["arrow_ids"], paths[1]["arrow_ids"])
        self.assertEqual(ir["semantics"]["commutativity"], "not-checked")
        self.assertEqual(validate_canonical_ir(ir, source), [])

    def test_unicode_source_offsets_are_codepoints_and_half_open(self):
        source = r"""\begin{tikzcd}
  λ \arrow["f"]{r} & B
\end{tikzcd}"""
        ir = parse_tikzcd_to_ir(source)
        self.assertEqual(ir["provenance_policy"]["offset_unit"], "unicode-code-point")
        self.assertEqual(ir["provenance_policy"]["span_convention"], "half-open")
        self.assertEqual(ir["objects"][0]["label"], "λ")
        span = ir["objects"][0]["provenance"]["span"]
        cell_source = source[span["start"]:span["end"]]
        self.assertTrue(cell_source.startswith("λ"))
        self.assertIn(r'\arrow["f"]{r}', cell_source)

    def test_empty_whitespace_cell_has_valid_zero_length_provenance(self):
        source = r'\begin{tikzcd} A &   \\ B & C \end{tikzcd}'
        ir = parse_tikzcd_to_ir(source)
        empty = ir["objects"][1]
        self.assertIsNone(empty["label"])
        span = empty["provenance"]["span"]
        self.assertEqual(span["start"], span["end"])
        self.assertEqual(empty["provenance"]["location"]["column"], span["start"] - source.rfind("\n", 0, span["start"]))

    def test_parallel_arrows_remain_distinct(self):
        source = r'\begin{tikzcd} A \arrow["f"]{r} \arrow["g"]{r} & B \end{tikzcd}'
        ir = parse_tikzcd_to_ir(source)
        self.assertEqual([edge["id"] for edge in ir["arrows"]], ["e1", "e2"])
        self.assertEqual([edge["label"] for edge in ir["arrows"]], ["f", "g"])

    def test_path_catalogue_does_not_claim_completeness(self):
        ir, _ = self.build_fixture("D-02")
        self.assertFalse(ir["path_catalogue"]["complete"])
        self.assertIn("terminal paths only", ir["path_catalogue"]["enumeration"])

    def test_domain_validator_rejects_dangling_endpoint(self):
        ir, source = self.build_fixture("D-02")
        ir["arrows"][0]["target_object_id"] = "missing"
        self.assertTrue(any("unknown endpoint" in issue for issue in validate_canonical_ir(ir, source)))

    def test_domain_validator_rejects_non_composable_path(self):
        ir, source = self.build_fixture("D-02")
        ir["paths"][1]["arrow_ids"] = ["e1", "e4"]
        self.assertTrue(any("not composable" in issue for issue in validate_canonical_ir(ir, source)))

    def test_domain_validator_protects_semantic_boundary(self):
        ir, source = self.build_fixture("D-02")
        ir["semantics"]["commutativity"] = "verified"
        self.assertTrue(any("commutativity status" in issue for issue in validate_canonical_ir(ir, source)))

    def test_validator_rejects_unhashable_record_ids_without_crashing(self):
        ir, source = self.build_fixture("D-02")
        ir["objects"][0]["id"] = {"unexpected": "object"}
        issues = validate_canonical_ir(ir, source)
        self.assertTrue(any("object records must have unique non-empty string IDs" in issue for issue in issues))

    def test_validator_rejects_unhashable_arrow_endpoints_without_crashing(self):
        ir, source = self.build_fixture("D-02")
        ir["arrows"][0]["source_object_id"] = ["n0"]
        issues = validate_canonical_ir(ir, source)
        self.assertTrue(any("unknown endpoint" in issue for issue in issues))

    def test_validator_rejects_unhashable_path_references_without_crashing(self):
        ir, source = self.build_fixture("D-02")
        ir["paths"][1]["arrow_ids"] = [["e1"]]
        issues = validate_canonical_ir(ir, source)
        self.assertTrue(any("unknown arrow" in issue for issue in issues))

    def test_validator_rejects_unhashable_path_kind_without_crashing(self):
        ir, source = self.build_fixture("D-02")
        ir["paths"][1]["kind"] = ["arrow-following"]
        issues = validate_canonical_ir(ir, source)
        self.assertTrue(any("has invalid kind" in issue for issue in issues))

    def test_validator_rejects_non_string_diagnostic_severity_without_crashing(self):
        ir, source = self.build_fixture("D-02")
        ir["diagnostics"] = [{"code": "EXAMPLE", "severity": ["warning"], "stage": "path-enumeration", "message": "bad", "provenance": None}]
        issues = validate_canonical_ir(ir, source)
        self.assertTrue(any("non-empty string code, severity, stage and message" in issue for issue in issues))

    def test_validator_rejects_non_string_source_without_crashing(self):
        ir, _ = self.build_fixture("D-02")
        issues = validate_canonical_ir(ir, source=123)
        self.assertIn("source must be a string", issues)

    def test_validator_rejects_provenance_location_not_matching_source_offset(self):
        source = r"""\begin{tikzcd}
  λ \arrow["f"]{r} & B
\end{tikzcd}"""
        ir = parse_tikzcd_to_ir(source)
        self.assertEqual(ir["arrows"][0]["provenance"]["location"]["line"], 2)
        ir["arrows"][0]["provenance"]["location"]["column"] += 1
        issues = validate_canonical_ir(ir, source=source)
        self.assertIn("arrow e1 provenance location does not match source offset", issues)

    def test_validator_rejects_stale_source_digest(self):
        ir, source = self.build_fixture("D-02")
        changed_source = "x" + source[1:]
        issues = validate_canonical_ir(ir, source=changed_source)
        self.assertIn("source digest does not match provided source", issues)

    def test_validator_checks_utf8_source_byte_length(self):
        source = r'\begin{tikzcd} λ & B \end{tikzcd}'
        ir = parse_tikzcd_to_ir(source)
        ir["provenance_policy"]["source_length_bytes"] = len(source)
        issues = validate_canonical_ir(ir, source=source)
        self.assertIn("source_length_bytes does not match provided source", issues)

    def test_schema_is_json_schema_2020_12(self):
        schema = json.loads((ROOT / "schemas" / "oracle-ir-1.0.0-draft.1.schema.json").read_text(encoding="utf-8"))
        self.assertEqual(schema["$schema"], "https://json-schema.org/draft/2020-12/schema")
        self.assertEqual(schema["properties"]["ir_version"]["const"], "1.0.0-draft.1")


    def test_validator_rejects_arrow_source_that_disagrees_with_provenance_span(self):
        ir, source = self.build_fixture("D-02")
        ir["arrows"][0]["raw_source"] = r'\\arrow["forged"]{r}'
        issues = validate_canonical_ir(ir, source)
        self.assertIn("arrow e1 raw_source does not match source span", issues)

    def test_validator_rejects_unrecognised_parser_grammar_metadata(self):
        ir, source = self.build_fixture("D-02")
        ir["source"]["grammar"]["id"] = "unrecognised.grammar"
        issues = validate_canonical_ir(ir, source)
        self.assertIn("source grammar id must be oracle.tikzcd.bounded", issues)

    def test_validator_rejects_invalid_arrow_style_direction_and_label_placement(self):
        for field, value, message in (
            ("style", "dashed", "arrow e1 style must be plain or hook"),
            ("direction", "diagonal", "arrow e1 direction must be r, l, d or u"),
            ("label_placement", "floating", "arrow e1 label_placement must be default or swapped"),
        ):
            with self.subTest(field=field):
                ir, source = self.build_fixture("D-02")
                ir["arrows"][0][field] = value
                self.assertIn(message, validate_canonical_ir(ir, source))

    def test_validator_rejects_arrow_direction_that_disagrees_with_grid_positions(self):
        ir, source = self.build_fixture("D-02")
        ir["arrows"][0]["direction"] = "d"
        issues = validate_canonical_ir(ir, source)
        self.assertIn("arrow e1 direction does not match endpoint grid positions", issues)

    def test_validator_rejects_duplicate_object_grid_positions(self):
        ir, source = self.build_fixture("D-02")
        ir["objects"][1]["grid_position"]["column"] = 0
        issues = validate_canonical_ir(ir, source)
        self.assertIn("object grid positions must be unique", issues)

if __name__ == "__main__":
    unittest.main()
