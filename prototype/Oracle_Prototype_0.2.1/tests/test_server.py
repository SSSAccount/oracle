from __future__ import annotations

import json
import subprocess
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from run_oracle import OracleHandler


class OracleServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), OracleHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def get_json(self, path: str) -> dict:
        with urlopen(self.base + path, timeout=3) as response:
            return json.loads(response.read().decode("utf-8"))

    def test_health_endpoint(self) -> None:
        result = self.get_json("/api/health")
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["version"], "0.3.0")

    def test_k5_endpoint_returns_passed_validation(self) -> None:
        result = self.get_json("/api/k5")
        self.assertTrue(result["validation"]["passed"])
        self.assertEqual(len(result["data"]["vertices"]), 14)

    def test_learning_media_endpoint_reports_unrendered_video_without_failure(self) -> None:
        result = self.get_json("/api/learning-media")
        self.assertIn("k5_associativity", result)
        self.assertIsInstance(result["k5_associativity"], bool)

    def test_a2_quiver_lesson_data_is_served_as_json(self) -> None:
        with urlopen(self.base + "/assets/quiver-a2.json", timeout=3) as response:
            self.assertEqual(response.headers.get_content_type(), "application/json")
            lesson = json.loads(response.read().decode("utf-8"))
        self.assertEqual(lesson["id"], "A2")
        self.assertEqual(lesson["arrows"][0]["source"], "1")
        self.assertEqual(lesson["arrows"][0]["target"], "2")

    def test_lesson_manifest_is_served_as_json(self) -> None:
        with urlopen(self.base + "/animations/k5-associativity/lesson.json", timeout=3) as response:
            self.assertEqual(response.headers.get_content_type(), "application/json")
            manifest = json.loads(response.read().decode("utf-8"))
        self.assertEqual(manifest["edge_id"], "e14")
        self.assertEqual(manifest["source_vertex"], "v08")
        self.assertEqual(manifest["target_vertex"], "v09")

    def test_construction_lesson_manifest_is_served_as_json(self) -> None:
        with urlopen(self.base + "/animations/k5-construction.lesson.json", timeout=3) as response:
            self.assertEqual(response.headers.get_content_type(), "application/json")
            manifest = json.loads(response.read().decode("utf-8"))
        self.assertEqual(manifest["root_vertex"], "v14")
        self.assertEqual(manifest["duration_ms"], 51500)

    def test_fixture_endpoint_lists_two_samples(self) -> None:
        self.assertEqual([item["id"] for item in self.get_json("/api/fixtures")["fixtures"]], ["D-01", "D-02"])

    def test_diagram_endpoint_compares_fixture(self) -> None:
        source = (Path(__file__).resolve().parents[1] / "fixtures" / "D-02.tex").read_text(encoding="utf-8")
        request = Request(self.base + "/api/diagram", data=json.dumps({"source": source, "fixture_id": "D-02"}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        with urlopen(request, timeout=3) as response:
            result = json.loads(response.read().decode("utf-8"))
        self.assertTrue(result["comparison"]["passed"])
        self.assertEqual(result["diagram"]["commutativity"], "not-checked")

    def test_canonical_ir_endpoint_returns_typed_graph_and_validation(self):
        source = (Path(__file__).resolve().parents[1] / "fixtures" / "D-02.tex").read_text(encoding="utf-8")
        request = Request(self.base + "/api/diagram/ir", data=json.dumps({"source": source, "fixture_id": "D-02"}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        with urlopen(request, timeout=3) as response:
            result = json.loads(response.read().decode("utf-8"))
        self.assertTrue(result["validation"]["passed"])
        self.assertTrue(result["comparison"]["passed"])
        self.assertEqual(result["ir"]["ir_version"], "1.0.0-draft.1")
        self.assertEqual(result["ir"]["semantics"]["status"], "not-evaluated")
        self.assertEqual(result["ir"]["semantics"]["commutativity"], "not-checked")
        self.assertFalse(result["ir"]["path_catalogue"]["complete"])

    def test_canonical_ir_route_rejects_invalid_source(self):
        request = Request(self.base + "/api/diagram/ir", data=json.dumps({"source": "not a tikzcd"}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        with self.assertRaises(HTTPError) as caught:
            urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 422)

    def test_invalid_source_returns_422(self) -> None:
        request = Request(self.base + "/api/diagram", data=json.dumps({"source": "not a tikzcd"}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        with self.assertRaises(HTTPError) as caught:
            urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 422)


    def test_unknown_fixture_is_rejected(self) -> None:
        request = Request(
            self.base + "/api/diagram",
            data=json.dumps({"source": "\\begin{tikzcd} A \\end{tikzcd}", "fixture_id": "D-99"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(HTTPError) as caught:
            urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 400)

    def test_static_path_traversal_is_rejected(self) -> None:
        with self.assertRaises(HTTPError) as caught:
            urlopen(self.base + "/..%2fetc/passwd", timeout=3)
        self.assertEqual(caught.exception.code, 403)

    def test_remote_bind_address_is_refused(self) -> None:
        script = Path(__file__).resolve().parents[1] / "run_oracle.py"
        result = subprocess.run([sys.executable, str(script), "--host", "0.0.0.0"], capture_output=True, text=True, timeout=3)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("only permits a loopback bind address", result.stderr)

    def test_oversized_http_body_is_rejected(self) -> None:
        payload = json.dumps({"source": "x" * 110_000}).encode()
        request = Request(self.base + "/api/diagram", data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with self.assertRaises(HTTPError) as caught:
            urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 413)

    def test_static_page_is_served(self) -> None:
        with urlopen(self.base + "/", timeout=3) as response:
            page = response.read().decode("utf-8")
        self.assertIn("Mathematics,", page)
        self.assertIn("MATH LAB", page)
        self.assertIn("DIAGRAM INPUT", page)

    def test_developer_video_export_harness_is_served_separately(self) -> None:
        with urlopen(self.base + "/devtools/manim-export.html", timeout=3) as response:
            page = response.read().decode("utf-8")
            self.assertEqual(response.headers.get_content_type(), "text/html")
        self.assertIn("Manim-Web video export test", page)
        self.assertIn("Not part of Oracle's learner interface", page)
        self.assertNotIn("devtools/manim-export.html", (Path(__file__).resolve().parents[1] / "index.html").read_text(encoding="utf-8"))

        with urlopen(self.base + "/devtools/manim-export.js", timeout=3) as response:
            script = response.read().decode("utf-8")
            self.assertIn(response.headers.get_content_type(), {"text/javascript", "application/javascript"})
        self.assertIn("new ManimWeb.WebCodecsExporter(player.scene", script)
        self.assertIn("validateTimelineDuration", script)
        self.assertNotIn("player.scene.export(filename", script)

        with urlopen(self.base + "/devtools/export-contract.js", timeout=3) as response:
            contract = response.read().decode("utf-8")
            self.assertIn(response.headers.get_content_type(), {"text/javascript", "application/javascript"})
        self.assertIn("declaredDurationMs / 1000", contract)

        with urlopen(self.base + "/devtools/manim-export.css", timeout=3) as response:
            stylesheet = response.read().decode("utf-8")
            self.assertEqual(response.headers.get_content_type(), "text/css")
        self.assertIn("#scene", stylesheet)
        self.assertIn('href="./manim-export.css"', page)

    def test_static_page_sets_browser_security_headers(self) -> None:
        with urlopen(self.base + "/", timeout=3) as response:
            self.assertEqual(response.headers.get("X-Content-Type-Options"), "nosniff")
            self.assertIn("default-src 'self'", response.headers.get("Content-Security-Policy", ""))


    def test_both_diagram_routes_return_422_for_unpaired_surrogates(self) -> None:
        invalid = chr(0xD800)
        source = r"\\begin{tikzcd} " + invalid + r" & B \\end{tikzcd}"
        expected_span = [source.index(invalid), source.index(invalid) + 1]
        for route in ("/api/diagram", "/api/diagram/ir"):
            with self.subTest(route=route):
                request = Request(
                    self.base + route,
                    data=json.dumps({"source": source}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with self.assertRaises(HTTPError) as caught:
                    urlopen(request, timeout=3)
                self.assertEqual(caught.exception.code, 422)
                payload = json.loads(caught.exception.read().decode("utf-8"))
                self.assertEqual(payload["error"], "Source contains an invalid Unicode surrogate")
                self.assertEqual(payload["source_span"], expected_span)

if __name__ == "__main__":
    unittest.main()
