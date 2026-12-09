"""A bounded, deterministic parser for a small authored tikz-cd subset.

This module reads source text only. It never expands macros or invokes TeX.
"""
from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
import re
from typing import Any

DIRECTIONS: dict[str, tuple[int, int]] = {
    "r": (0, 1), "l": (0, -1), "d": (1, 0), "u": (-1, 0),
}
MAX_SOURCE_BYTES = 100_000
MAX_NODES = 200
MAX_ARROWS = 1_000
MAX_PATHS = 200
MAX_PATH_STEPS = 10_000


@dataclass(slots=True)
class ParseError(ValueError):
    message: str
    start: int | None = None
    end: int | None = None

    def __str__(self) -> str:
        return self.message


def _location(source: str, offset: int) -> dict[str, int]:
    line = source.count("\n", 0, offset) + 1
    last_newline = source.rfind("\n", 0, offset)
    return {"line": line, "column": offset - last_newline}


def _mask_comments(source: str) -> str:
    """Replace TeX line comments with spaces, preserving offsets and newlines."""
    chars = list(source)
    i = 0
    while i < len(source):
        if source[i] == "%":
            slash_count = 0
            j = i - 1
            while j >= 0 and source[j] == "\\":
                slash_count += 1
                j -= 1
            if slash_count % 2 == 0:
                end = source.find("\n", i)
                if end < 0:
                    end = len(source)
                for k in range(i, end):
                    chars[k] = " "
                i = end
                continue
        i += 1
    return "".join(chars)


def _is_escaped(text: str, index: int) -> bool:
    count = 0
    j = index - 1
    while j >= 0 and text[j] == "\\":
        count += 1
        j -= 1
    return count % 2 == 1


def _environment(source: str, masked: str) -> tuple[int, int]:
    begins = list(re.finditer(r"\\begin\s*\{tikzcd\}", masked))
    ends = list(re.finditer(r"\\end\s*\{tikzcd\}", masked))
    if len(begins) != 1 or len(ends) != 1:
        raise ParseError("Expected exactly one tikzcd environment")
    body_start = begins[0].end()
    option_cursor = body_start
    while option_cursor < len(masked) and masked[option_cursor].isspace():
        option_cursor += 1
    if option_cursor < len(masked) and masked[option_cursor] == "[":
        raise ParseError("tikzcd environment options are not supported")
    body_end = ends[0].start()
    if body_end < body_start:
        raise ParseError("tikzcd environment ends before it begins")
    body = masked[body_start:body_end]
    if re.search(r"\\begin\s*\{(?:tikzcd|tikzpicture)\}|\\end\s*\{(?:tikzcd|tikzpicture)\}", body):
        raise ParseError("Nested TikZ environments are not supported")
    return body_start, body_end


def _split_grid(body: str, absolute_start: int) -> list[list[tuple[str, int, int]]]:
    """Split top-level row/cell delimiters while retaining source offsets."""
    rows: list[list[tuple[str, int, int]]] = []
    row_cells: list[tuple[str, int, int]] = []
    cell_start = 0
    braces = 0
    i = 0
    while i < len(body):
        ch = body[i]
        if ch == "{" and not _is_escaped(body, i):
            braces += 1
        elif ch == "}" and not _is_escaped(body, i):
            braces -= 1
            if braces < 0:
                raise ParseError("Unmatched closing brace", absolute_start + i, absolute_start + i + 1)
        if braces == 0 and not _is_escaped(body, i):
            if ch == "&":
                row_cells.append((body[cell_start:i], absolute_start + cell_start, absolute_start + i))
                cell_start = i + 1
            elif ch == "\\" and i + 1 < len(body) and body[i + 1] == "\\":
                row_cells.append((body[cell_start:i], absolute_start + cell_start, absolute_start + i))
                rows.append(row_cells)
                row_cells = []
                i += 1
                cell_start = i + 1
        i += 1
    if braces != 0:
        raise ParseError("Unclosed brace in tikzcd body", absolute_start, absolute_start + len(body))
    row_cells.append((body[cell_start:], absolute_start + cell_start, absolute_start + len(body)))
    rows.append(row_cells)

    # A final newline after the last row is not an additional empty object row.
    while len(rows) > 1 and len(rows[-1]) == 1 and not rows[-1][0][0].strip():
        rows.pop()
    if not rows or not rows[0]:
        raise ParseError("The tikzcd environment contains no cells")
    width = len(rows[0])
    for row_index, row in enumerate(rows):
        if len(row) != width:
            raise ParseError(
                f"Non-rectangular grid: row {row_index + 1} has {len(row)} cells; expected {width}"
            )
    if len(rows) * width > MAX_NODES:
        raise ParseError(f"Diagram exceeds the {MAX_NODES}-object limit")
    return rows


def _read_bracketed(text: str, start: int, opening: str, closing: str) -> tuple[str, int]:
    if start >= len(text) or text[start] != opening:
        raise ParseError(f"Expected '{opening}' after \\arrow")
    depth = 0
    quoted = False
    i = start
    while i < len(text):
        ch = text[i]
        if ch == '"' and not _is_escaped(text, i):
            quoted = not quoted
        elif not quoted and ch == opening and not _is_escaped(text, i):
            depth += 1
        elif not quoted and ch == closing and not _is_escaped(text, i):
            depth -= 1
            if depth == 0:
                return text[start + 1:i], i + 1
        i += 1
    raise ParseError(f"Unclosed '{opening}' in arrow command")


def _parse_options(options: str, offset: int) -> tuple[str, str | None, bool]:
    """Accept only `hook`, one quoted label, and the tikz-cd swap apostrophe."""
    rest = options.strip()
    style = "plain"
    label: str | None = None
    swapped = False
    if not rest:
        return style, label, swapped

    tokens: list[str] = []
    current: list[str] = []
    in_quote = False
    for ch in rest:
        if ch == '"':
            in_quote = not in_quote
            current.append(ch)
        elif ch == "," and not in_quote:
            tokens.append("".join(current).strip())
            current = []
        else:
            current.append(ch)
    if in_quote:
        raise ParseError("Unclosed quoted arrow label", offset, offset + len(options))
    tokens.append("".join(current).strip())

    for token in tokens:
        if not token:
            continue
        if token == "hook":
            if style == "hook":
                raise ParseError("Duplicate hook option", offset, offset + len(options))
            style = "hook"
            continue
        match = re.fullmatch(r'"([^"\n]*)"\s*(\'?)', token)
        if match:
            if label is not None:
                raise ParseError("Only one quoted arrow label is supported", offset, offset + len(options))
            label = match.group(1)
            swapped = bool(match.group(2))
            continue
        raise ParseError(f"Unsupported arrow option: {token!r}", offset, offset + len(options))
    return style, label, swapped


def _parse_cell(cell: str, absolute_start: int) -> tuple[str | None, list[dict[str, Any]]]:
    commands: list[dict[str, Any]] = []
    kept: list[str] = []
    cursor = 0
    i = 0
    while i < len(cell):
        if cell.startswith("\\arrow", i) and (i + 6 == len(cell) or not cell[i + 6].isalpha()):
            kept.append(cell[cursor:i])
            command_start = i
            i += len("\\arrow")
            while i < len(cell) and cell[i].isspace():
                i += 1
            options, i = _read_bracketed(cell, i, "[", "]")
            options_start = command_start + len("\\arrow")
            style, label, swapped = _parse_options(options, absolute_start + options_start)
            while i < len(cell) and cell[i].isspace():
                i += 1
            direction_text, i = _read_bracketed(cell, i, "{", "}")
            direction = direction_text.strip()
            if direction not in DIRECTIONS:
                raise ParseError(
                    f"Unsupported direction {direction!r}; use one of r, l, d, u",
                    absolute_start + command_start, absolute_start + i,
                )
            commands.append({
                "direction": direction,
                "style": style,
                "label": label,
                "label_placement": "swapped" if swapped else "default",
                "source": cell[command_start:i],
                "source_span": [absolute_start + command_start, absolute_start + i],
            })
            cursor = i
            continue
        i += 1
    kept.append(cell[cursor:])
    label_text = "".join(kept).strip()
    structural = re.search(r"\\(?:ar|rar|lar|dar|uar|path|draw|matrix)\b", label_text)
    if structural:
        token = structural.group(0)
        raise ParseError(f"Unsupported structural command {token}; use the declared \\arrow subset")
    return (label_text if label_text else None), commands


def _paths(nodes: list[dict[str, Any]], edges: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[str]]:
    paths: list[dict[str, Any]] = [{
        "id": "p1", "kind": "node-reading", "order": "row-major",
        "traversal": [node["id"] for node in nodes],
    }]
    outgoing: dict[str, list[dict[str, Any]]] = {node["id"]: [] for node in nodes}
    indegree = {node["id"]: 0 for node in nodes}
    for edge in edges:
        outgoing[edge["from"]].append(edge)
        indegree[edge["to"]] += 1

    diagnostics: list[str] = []
    cycle_edges: set[str] = set()
    visit_state = {node["id"]: 0 for node in nodes}

    def inspect_cycles(node_id: str) -> None:
        visit_state[node_id] = 1
        for edge in outgoing[node_id]:
            target = edge["to"]
            if visit_state[target] == 1:
                cycle_edges.add(edge["id"])
            elif visit_state[target] == 0:
                inspect_cycles(target)
        visit_state[node_id] = 2

    for node in nodes:
        if visit_state[node["id"]] == 0:
            inspect_cycles(node["id"])
    diagnostics.extend(
        f"Cycle edge {edge_id} retained in the graph but excluded from simple-path expansion"
        for edge_id in sorted(cycle_edges)
    )

    completed = 0
    steps = 0
    for node in nodes:
        root = node["id"]
        if indegree[root] != 0 or not outgoing[root]:
            continue
        stack = [(root, [root], [])]
        while stack:
            steps += 1
            if steps > MAX_PATH_STEPS:
                diagnostics.append(f"Path expansion stopped at the {MAX_PATH_STEPS}-step limit")
                return paths, diagnostics
            current, trail, edge_trail = stack.pop()
            available = outgoing[current]
            if not available:
                completed += 1
                if completed > MAX_PATHS:
                    diagnostics.append(f"Path expansion stopped at the {MAX_PATHS}-path limit")
                    return paths, diagnostics
                paths.append({
                    "id": f"p{len(paths) + 1}", "kind": "arrow-following",
                    "traversal": trail, "edges": [edge["id"] for edge in edge_trail],
                })
                continue
            for edge in reversed(available):
                target = edge["to"]
                if target in trail:
                    continue
                stack.append((target, trail + [target], edge_trail + [edge]))
    return paths, diagnostics


def parse_tikzcd(source: str) -> dict[str, Any]:
    try:
        source_size = len(source.encode("utf-8"))
    except UnicodeEncodeError as exc:
        raise ParseError(
            "Source contains an invalid Unicode surrogate", exc.start, exc.end
        ) from None
    if source_size > MAX_SOURCE_BYTES:
        raise ParseError(f"Source exceeds the {MAX_SOURCE_BYTES}-byte limit")
    masked = _mask_comments(source)
    body_start, body_end = _environment(source, masked)
    rows = _split_grid(masked[body_start:body_end], body_start)

    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []
    grid: dict[tuple[int, int], str] = {}
    pending: list[tuple[str, dict[str, Any]]] = []

    for row_index, row in enumerate(rows):
        for col_index, (cell, cell_start, cell_end) in enumerate(row):
            node_id = f"n{len(nodes)}"
            label, commands = _parse_cell(cell, cell_start)
            leading = len(cell) - len(cell.lstrip())
            trailing = len(cell.rstrip())
            label_start = cell_start + leading
            node = {
                "id": node_id,
                "label": label,
                "row": row_index,
                "col": col_index,
                "source_span": [label_start, cell_start + max(leading, trailing)],
                "source_location": _location(source, label_start),
            }
            nodes.append(node)
            grid[(row_index, col_index)] = node_id
            for command in commands:
                pending.append((node_id, command))
    if len(pending) > MAX_ARROWS:
        raise ParseError(f"Diagram exceeds the {MAX_ARROWS}-arrow limit")

    for edge_index, (source_id, command) in enumerate(pending, start=1):
        source_node = nodes[int(source_id[1:])]
        dr, dc = DIRECTIONS[command["direction"]]
        target_id = grid.get((source_node["row"] + dr, source_node["col"] + dc))
        if target_id is None:
            raise ParseError(
                f"Arrow {command['direction']} from {source_id} leaves the diagram grid",
                *command["source_span"],
            )
        edge = {
            "id": f"e{edge_index}",
            "from": source_id,
            "to": target_id,
            "kind": "arrow",
            "style": command["style"],
            "direction": command["direction"],
            "label": command["label"],
            "label_placement": command["label_placement"],
            "source": command["source"],
            "source_span": command["source_span"],
            "source_location": _location(source, command["source_span"][0]),
        }
        edges.append(edge)

    paths, path_diagnostics = _paths(nodes, edges)
    return {
        "schema_version": "0.1.0",
        "source_format": "tikz-cd",
        "parser_version": "0.1.0",
        "parse_status": "success",
        "nodes": nodes,
        "edges": edges,
        "paths": paths,
        "diagnostics": path_diagnostics,
        "semantic_status": "not-evaluated",
        "commutativity": "not-checked",
        "notes": [
            "Node labels are retained as raw TeX source; they are not typeset or interpreted.",
            "Arrow-following paths are bounded simple paths through source-defined arrows.",
            "A successful parse does not establish equality of parallel paths or commutativity.",
        ],
    }


def compare_structure(parsed: dict[str, Any], expected: dict[str, Any]) -> list[str]:
    """Compare the hand-authored structural oracle, excluding provenance additions."""
    fields = {
        "nodes": ("id", "label", "row", "col"),
        "edges": ("id", "from", "to", "kind", "style", "direction", "label"),
        "paths": ("id", "kind", "order", "traversal", "edges"),
    }
    problems: list[str] = []
    for collection, keys in fields.items():
        actual_items = parsed[collection]
        expected_items = expected[collection]
        if len(actual_items) != len(expected_items):
            problems.append(f"{collection}: count {len(actual_items)} != expected {len(expected_items)}")
        for index, (actual, reference) in enumerate(zip(actual_items, expected_items)):
            a = {key: actual.get(key) for key in keys if key in actual or key in reference}
            b = {key: reference.get(key) for key in keys if key in actual or key in reference}
            if a != b:
                problems.append(f"{collection}[{index}]: {a!r} != {b!r}")
                break
    return problems


def load_expected_fixture(fixture_id: str, fixtures_dir: Path) -> dict[str, Any]:
    filename = {"D-01": "D-01.json", "D-02": "D-02.json"}.get(fixture_id)
    if filename is None:
        raise ValueError(f"Unknown fixture: {fixture_id}")
    return json.loads((fixtures_dir / filename).read_text(encoding="utf-8"))
