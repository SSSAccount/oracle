"""Draft canonical intermediate representation for Oracle's bounded tikz-cd parser."""
from __future__ import annotations
import hashlib
from typing import Any
from .tikzcd import MAX_PATHS, MAX_PATH_STEPS

IR_VERSION = "1.0.0-draft.1"
GRAMMAR_ID = "oracle.tikzcd.bounded"
GRAMMAR_VERSION = "0.2.1"

def _span(value: Any) -> dict[str, int] | None:
    if not isinstance(value, (list, tuple)) or len(value) != 2:
        return None
    start, end = value
    if any(not isinstance(n, int) or isinstance(n, bool) for n in (start, end)) or start < 0 or end < start:
        return None
    return {"start": start, "end": end}

def _location(value: Any) -> dict[str, int] | None:
    if not isinstance(value, dict):
        return None
    line, column = value.get("line"), value.get("column")
    if not all(isinstance(n, int) and not isinstance(n, bool) and n >= 1 for n in (line, column)):
        return None
    return {"line": line, "column": column}

def build_canonical_ir(parsed: dict[str, Any], source: str) -> dict[str, Any]:
    """Adapt successful legacy output without modifying the parser's response contract."""
    if not isinstance(parsed, dict) or not isinstance(source, str):
        raise TypeError("parsed must be a dictionary and source must be a string")
    if parsed.get("parse_status") != "success":
        raise ValueError("Only successful parser results can be adapted to canonical IR")
    source_bytes = source.encode("utf-8")
    objects = [{
        "id": node["id"], "kind": "object", "label": node.get("label"),
        "grid_position": {"row": node["row"], "column": node["col"]},
        "provenance": {"span": _span(node.get("source_span")), "location": _location(node.get("source_location"))},
    } for node in parsed.get("nodes", [])]
    arrows = [{
        "id": edge["id"], "kind": "arrow",
        "source_object_id": edge["from"], "target_object_id": edge["to"],
        "style": edge.get("style", "plain"), "direction": edge.get("direction"),
        "label": edge.get("label"), "label_placement": edge.get("label_placement", "default"),
        "raw_source": edge.get("source"),
        "provenance": {"span": _span(edge.get("source_span")), "location": _location(edge.get("source_location"))},
    } for edge in parsed.get("edges", [])]
    paths = []
    for path in parsed.get("paths", []):
        item = {"id": path["id"], "kind": path["kind"],
                "object_ids": list(path.get("traversal", [])), "arrow_ids": list(path.get("edges", []))}
        if path.get("order") is not None:
            item["object_order"] = path["order"]
        paths.append(item)
    diagnostics = []
    for message in parsed.get("diagnostics", []):
        value = str(message)
        code = "PATH_CYCLE" if value.lower().startswith("cycle edge") else "PATH_ENUMERATION_LIMIT"
        diagnostics.append({"code": code, "severity": "warning", "stage": "path-enumeration",
                            "message": value, "provenance": None})
    ir = {
        "ir_version": IR_VERSION,
        "kind": "oracle.diagram",
        "source": {
            "format": parsed.get("source_format", "tikz-cd"),
            "parser": {"name": "oracle.tikzcd", "version": str(parsed.get("parser_version", "unknown"))},
            "grammar": {"id": GRAMMAR_ID, "version": GRAMMAR_VERSION},
            "digest": {"algorithm": "sha256", "value": hashlib.sha256(source_bytes).hexdigest()},
        },
        "provenance_policy": {
            "encoding": "utf-8", "offset_unit": "unicode-code-point", "span_convention": "half-open",
            "line_base": 1, "column_base": 1, "source_length_code_points": len(source),
            "source_length_bytes": len(source_bytes), "source_text_embedded": False,
        },
        "identity_policy": {
            "object_ids": "row-major grid order (n0, n1, ...)",
            "arrow_ids": "row-major cell order, then command order (e1, e2, ...)",
            "scope": "deterministic within this parsed source revision and parser/grammar version",
            "stable_across_edits": False,
        },
        "objects": objects, "arrows": arrows, "paths": paths,
        "path_catalogue": {
            "kind": "bounded-simple-path-enumeration", "complete": False,
            "enumeration": "row-major in-degree-zero starts; depth-first; source-arrow order; terminal paths only; cycles excluded from expansion",
            "limits": {"max_paths": MAX_PATHS, "max_work_steps": MAX_PATH_STEPS},
        },
        "diagnostics": diagnostics,
        "semantics": {
            "status": "not-evaluated", "commutativity": "not-checked",
            "note": "Structural parsing does not prove equality of paths or diagram commutativity.",
        },
    }
    issues = validate_canonical_ir(ir, source=source)
    if issues:
        raise ValueError("Generated canonical IR failed validation: " + "; ".join(issues))
    return ir

def parse_tikzcd_to_ir(source: str) -> dict[str, Any]:
    from .tikzcd import parse_tikzcd
    return build_canonical_ir(parse_tikzcd(source), source)

def validate_canonical_ir(ir: dict[str, Any], source: str | None = None) -> list[str]:
    """Validate graph, provenance, references and semantic-boundary invariants."""
    if not isinstance(ir, dict):
        return ["IR document must be an object"]
    problems: list[str] = []
    if ir.get("ir_version") != IR_VERSION:
        problems.append("ir_version must be " + IR_VERSION)
    if ir.get("kind") != "oracle.diagram":
        problems.append("kind must be oracle.diagram")
    provenance = ir.get("provenance_policy")
    if not isinstance(provenance, dict):
        return problems + ["provenance_policy must be an object"]
    if provenance.get("offset_unit") != "unicode-code-point":
        problems.append("provenance offset_unit must be unicode-code-point")
    if provenance.get("span_convention") != "half-open":
        problems.append("provenance span_convention must be half-open")
    source_length = provenance.get("source_length_code_points")
    if not isinstance(source_length, int) or isinstance(source_length, bool) or source_length < 0:
        problems.append("source_length_code_points must be a non-negative integer")
        source_length = None
    if source is not None:
        if not isinstance(source, str):
            problems.append("source must be a string")
        else:
            if source_length != len(source):
                problems.append("source_length_code_points does not match provided source")
            try:
                source_bytes = source.encode("utf-8")
            except UnicodeEncodeError:
                problems.append("source must be UTF-8 encodable")
            else:
                source_length_bytes = provenance.get("source_length_bytes")
                if not isinstance(source_length_bytes, int) or isinstance(source_length_bytes, bool) or source_length_bytes < 0:
                    problems.append("source_length_bytes must be a non-negative integer")
                elif source_length_bytes != len(source_bytes):
                    problems.append("source_length_bytes does not match provided source")
                source_record = ir.get("source")
                digest = source_record.get("digest") if isinstance(source_record, dict) else None
                expected_digest = hashlib.sha256(source_bytes).hexdigest()
                if not isinstance(digest, dict) or digest.get("algorithm") != "sha256" or digest.get("value") != expected_digest:
                    problems.append("source digest does not match provided source")
    source_text = source if isinstance(source, str) else None
    objects, arrows, paths, diagnostics = (ir.get(k) for k in ("objects", "arrows", "paths", "diagnostics"))
    if not all(isinstance(v, list) for v in (objects, arrows, paths, diagnostics)):
        return problems + ["objects, arrows, paths and diagnostics must be arrays"]
    def collect_ids(records: list[Any], label: str) -> set[str]:
        ids: list[str] = []
        valid_records = True
        for record in records:
            if not isinstance(record, dict):
                valid_records = False
                continue
            value = record.get("id")
            if not isinstance(value, str) or not value:
                valid_records = False
                continue
            ids.append(value)
        if not valid_records or len(ids) != len(records) or len(set(ids)) != len(ids):
            problems.append(label + " records must have unique non-empty string IDs")
        return set(ids)

    object_set = collect_ids(objects, "object")
    arrow_set = collect_ids(arrows, "arrow")
    collect_ids(paths, "path")

    def check_provenance(record: dict[str, Any], label: str) -> None:
        prov = record.get("provenance")
        if not isinstance(prov, dict):
            problems.append(label + " provenance must be an object")
            return
        span = prov.get("span")
        if not isinstance(span, dict):
            problems.append(label + " provenance span must be an object")
            return
        start, end = span.get("start"), span.get("end")
        valid = all(isinstance(n, int) and not isinstance(n, bool) for n in (start, end))
        if not valid or start < 0 or end < start:
            problems.append(label + " span must be a non-negative half-open range")
        elif source_length is not None and end > source_length:
            problems.append(label + " span exceeds source length")
        location = prov.get("location")
        valid_location = isinstance(location, dict) and all(
            isinstance(location.get(key), int) and not isinstance(location.get(key), bool) and location[key] >= 1
            for key in ("line", "column")
        )
        if not valid_location:
            problems.append(label + " location must have one-based line and column")
        elif source_text is not None and valid and start <= len(source_text):
            expected_line = source_text.count("\\n", 0, start) + 1
            previous_newline = source_text.rfind("\\n", 0, start)
            expected_column = start - previous_newline
            if location["line"] != expected_line or location["column"] != expected_column:
                problems.append(label + " provenance location does not match source offset")

    for obj in objects:
        if not isinstance(obj, dict) or obj.get("kind") != "object":
            problems.append("each object record must have kind=object")
            continue
        position = obj.get("grid_position")
        if not isinstance(position, dict) or not all(isinstance(position.get(k), int) and not isinstance(position.get(k), bool) and position[k] >= 0 for k in ("row", "column")):
            problems.append("object " + str(obj.get("id")) + " has invalid grid_position")
        check_provenance(obj, "object " + str(obj.get("id")))

    arrow_by_id = {}
    for arrow in arrows:
        if not isinstance(arrow, dict) or arrow.get("kind") != "arrow":
            problems.append("each arrow record must have kind=arrow")
            continue
        arrow_id = arrow.get("id")
        if isinstance(arrow_id, str) and arrow_id:
            arrow_by_id[arrow_id] = arrow
        source_id = arrow.get("source_object_id")
        target_id = arrow.get("target_object_id")
        if not isinstance(source_id, str) or source_id not in object_set or not isinstance(target_id, str) or target_id not in object_set:
            problems.append("arrow " + str(arrow_id) + " references an unknown endpoint")
        check_provenance(arrow, "arrow " + str(arrow.get("id")))

    for path in paths:
        if not isinstance(path, dict):
            problems.append("each path record must be an object")
            continue
        path_kind = path.get("kind")
        if not isinstance(path_kind, str) or path_kind not in {"node-reading", "arrow-following"}:
            problems.append("path " + str(path.get("id")) + " has invalid kind")
        object_path, arrow_path = path.get("object_ids"), path.get("arrow_ids")
        if not isinstance(object_path, list) or not isinstance(arrow_path, list):
            problems.append("path " + str(path.get("id")) + " object_ids and arrow_ids must be arrays")
            continue
        if any(not isinstance(item, str) or item not in object_set for item in object_path):
            problems.append("path " + str(path.get("id")) + " references an unknown object")
        if any(not isinstance(item, str) or item not in arrow_set for item in arrow_path):
            problems.append("path " + str(path.get("id")) + " references an unknown arrow")
        if path.get("kind") == "node-reading" and arrow_path:
            problems.append("node-reading path must not contain arrows")
        if path.get("kind") == "arrow-following" and (not arrow_path or len(object_path) != len(arrow_path) + 1):
            problems.append("arrow-following path must contain one more object than arrow")
        if arrow_path and len(object_path) == len(arrow_path) + 1 and all(isinstance(value, str) for value in arrow_path):
            for index, arrow_id in enumerate(arrow_path):
                arrow = arrow_by_id.get(arrow_id)
                if arrow and (arrow.get("source_object_id") != object_path[index] or arrow.get("target_object_id") != object_path[index + 1]):
                    problems.append("path " + str(path.get("id")) + " is not composable at arrow " + str(arrow_id))
                    break

    for item in diagnostics:
        if not isinstance(item, dict) or not all(isinstance(item.get(k), str) and item.get(k) for k in ("code", "severity", "stage", "message")):
            problems.append("diagnostics must contain non-empty string code, severity, stage and message")
        elif item["severity"] not in {"info", "warning", "error"} or item["stage"] != "path-enumeration":
            problems.append("diagnostic " + str(item.get("code")) + " has invalid severity or stage")
    semantics = ir.get("semantics")
    if not isinstance(semantics, dict) or semantics.get("status") != "not-evaluated":
        problems.append("semantic status must remain not-evaluated")
    if not isinstance(semantics, dict) or semantics.get("commutativity") != "not-checked":
        problems.append("commutativity status must remain not-checked")
    catalogue = ir.get("path_catalogue")
    if not isinstance(catalogue, dict) or catalogue.get("complete") is not False:
        problems.append("bounded path catalogue must not claim completeness")
    identity = ir.get("identity_policy")
    if not isinstance(identity, dict) or identity.get("stable_across_edits") is not False:
        problems.append("IDs must not claim cross-edit stability")
    return problems
