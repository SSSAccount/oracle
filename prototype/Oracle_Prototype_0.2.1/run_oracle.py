#!/usr/bin/env python3
"""Run the Oracle prototype on the local machine."""
from __future__ import annotations

import argparse
import json
import mimetypes
from pathlib import Path
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse
import webbrowser

from oracle import __version__
from oracle.k5 import validate_k5
from oracle.tikzcd import ParseError, compare_structure, load_expected_fixture, parse_tikzcd
from oracle.ir import build_canonical_ir, validate_canonical_ir

ROOT = Path(__file__).resolve().parent
FIXTURES = ROOT / "fixtures"
ASSETS = ROOT / "assets"
MAX_REQUEST_BYTES = 110_000


class OracleHandler(BaseHTTPRequestHandler):
    server_version = f"OracleLocal/{__version__}"

    def _send(self, status: int, body: bytes, content_type: str = "application/json; charset=utf-8") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status: int, payload: dict) -> None:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send(status, encoded)

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/health":
            self._json(200, {"status": "ok", "version": __version__})
            return
        if path == "/api/k5":
            try:
                data = json.loads((ASSETS / "k5.json").read_text(encoding="utf-8"))
                issues = validate_k5(data)
                self._json(200 if not issues else 500, {"data": data, "validation": {"passed": not issues, "issues": issues}})
            except (OSError, ValueError) as exc:
                self._json(500, {"error": f"Unable to load K5 data: {exc}"})
            return
        if path == "/api/learning-media":
            media = ASSETS / "animations" / "k5-associativity.mp4"
            self._json(200, {"k5_associativity": media.is_file() and media.stat().st_size > 0})
            return
        if path == "/api/fixtures":
            self._json(200, {
                "fixtures": [
                    {"id": fixture_id, "title": load_expected_fixture(fixture_id, FIXTURES)["title"]}
                    for fixture_id in ("D-01", "D-02")
                ]
            })
            return
        self._serve_static(path)

    def do_POST(self) -> None:
        route = urlparse(self.path).path
        if route not in {"/api/diagram", "/api/diagram/ir"}:
            self._json(404, {"error": "Route not found"})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._json(400, {"error": "Invalid Content-Length"})
            return
        if content_length <= 0 or content_length > MAX_REQUEST_BYTES:
            self._json(413, {"error": f"Request body must be between 1 and {MAX_REQUEST_BYTES} bytes"})
            return
        try:
            payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._json(400, {"error": "Request body must be valid UTF-8 JSON"})
            return
        if not isinstance(payload, dict) or not isinstance(payload.get("source"), str):
            self._json(400, {"error": "Expected a JSON object containing a string 'source' field"})
            return
        try:
            parsed = parse_tikzcd(payload["source"])
        except ParseError as exc:
            self._json(422, {"error": str(exc), "source_span": [exc.start, exc.end] if exc.start is not None else None})
            return
        fixture_id = payload.get("fixture_id")
        comparison = None
        if fixture_id is not None:
            try:
                expected = load_expected_fixture(str(fixture_id), FIXTURES)
            except (ValueError, OSError) as exc:
                self._json(400, {"error": str(exc)})
                return
            problems = compare_structure(parsed, expected)
            comparison = {"fixture_id": fixture_id, "passed": not problems, "problems": problems}
        if route == "/api/diagram/ir":
            try:
                ir = build_canonical_ir(parsed, payload["source"])
                issues = validate_canonical_ir(ir, source=payload["source"])
            except (TypeError, ValueError) as exc:
                self._json(500, {"error": f"Canonical IR construction failed: {exc}"})
                return
            self._json(200, {"ir": ir, "validation": {"passed": not issues, "issues": issues}, "comparison": comparison})
            return
        self._json(200, {"diagram": parsed, "comparison": comparison})

    def _serve_static(self, request_path: str) -> None:
        relative = unquote(request_path.lstrip("/")) or "index.html"
        candidate = (ROOT / relative).resolve()
        if ROOT not in candidate.parents and candidate != ROOT:
            self._json(403, {"error": "Forbidden path"})
            return
        if not candidate.is_file():
            self._json(404, {"error": "Not found"})
            return
        try:
            body = candidate.read_bytes()
        except OSError:
            self._json(404, {"error": "Not found"})
            return
        content_type = mimetypes.guess_type(candidate.name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in {"application/javascript", "application/json"}:
            content_type += "; charset=utf-8"
        self._send(200, body, content_type)

    def log_message(self, format: str, *args: object) -> None:
        sys.stdout.write(f"[oracle] {self.address_string()} {format % args}\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Oracle locally")
    parser.add_argument("--host", default="127.0.0.1", help="Local bind address (must be 127.0.0.1 or localhost)")
    parser.add_argument("--port", type=int, default=8765, help="Local HTTP port")
    parser.add_argument("--no-browser", action="store_true", help="Do not open a browser automatically")
    args = parser.parse_args()
    if args.host not in {"127.0.0.1", "localhost"}:
        parser.error("Oracle only permits a loopback bind address")
    if not 1 <= args.port <= 65535:
        parser.error("Port must be between 1 and 65535")
    try:
        server = ThreadingHTTPServer((args.host, args.port), OracleHandler)
    except OSError as exc:
        print(f"Unable to start Oracle: {exc}", file=sys.stderr)
        return 1
    url = f"http://127.0.0.1:{args.port}/"
    print(f"Oracle {__version__} running at {url}")
    print("Local only. Keep this terminal open; press Ctrl+C to stop.")
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Oracle.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
