"""Dependency-free structural checks for the bundled five-input associahedron."""
from __future__ import annotations

from collections import Counter, deque
from functools import lru_cache
from typing import Any


@lru_cache(maxsize=None)
def _shapes(leaves: int) -> tuple[Any, ...]:
    if leaves == 1:
        return ("leaf",)
    result: list[Any] = []
    for left_count in range(1, leaves):
        for left in _shapes(left_count):
            for right in _shapes(leaves - left_count):
                result.append((left, right))
    return tuple(result)


def _label_tree(tree: Any, start: int = 0) -> tuple[Any, int]:
    if tree == "leaf":
        return chr(ord("a") + start), start + 1
    left, middle = _label_tree(tree[0], start)
    right, end = _label_tree(tree[1], middle)
    return (left, right), end


def _format_tree(tree: Any) -> str:
    if isinstance(tree, str):
        return tree
    return f"({_format_tree(tree[0])}{_format_tree(tree[1])})"


def _loday_coordinates(tree: Any) -> tuple[list[int], int]:
    if isinstance(tree, str):
        return [], 1
    left_coordinates, left_size = _loday_coordinates(tree[0])
    right_coordinates, right_size = _loday_coordinates(tree[1])
    return left_coordinates + [left_size * right_size] + right_coordinates, left_size + right_size


def _rotations(tree: Any) -> set[Any]:
    if isinstance(tree, str):
        return set()
    left, right = tree
    result: set[Any] = set()
    if not isinstance(left, str):
        a, b = left
        result.add((a, (b, right)))
    if not isinstance(right, str):
        b, c = right
        result.add(((left, b), c))
    result.update((rotated, right) for rotated in _rotations(left))
    result.update((left, rotated) for rotated in _rotations(right))
    return result


def validate_k5(data: dict[str, Any]) -> list[str]:
    problems: list[str] = []
    vertices = data.get("vertices", [])
    edges = data.get("edges", [])
    facets = data.get("facets", [])
    ids = [vertex.get("id") for vertex in vertices]
    vertex_by_id = {vertex.get("id"): vertex for vertex in vertices}

    if len(vertices) != 14 or len(set(ids)) != 14:
        problems.append("Expected 14 uniquely identified vertices")
    if len(edges) != 21 or len({edge.get("id") for edge in edges}) != 21:
        problems.append("Expected 21 uniquely identified edges")
    if len(facets) != 9 or len({facet.get("id") for facet in facets}) != 9:
        problems.append("Expected 9 uniquely identified facets")
    if Counter(facet.get("size") for facet in facets) != Counter({4: 3, 5: 6}):
        problems.append("Expected three quadrilateral and six pentagonal facets")

    expected_labels = {_format_tree(_label_tree(shape)[0]) for shape in _shapes(5)}
    actual_labels = {vertex.get("parenthesization") for vertex in vertices}
    if actual_labels != expected_labels:
        problems.append("Vertex parenthesizations do not enumerate all 14 full binary trees")

    adjacency: dict[str, set[str]] = {vertex_id: set() for vertex_id in ids}
    edge_pairs: set[tuple[str, str]] = set()
    for edge in edges:
        source, target = edge.get("source"), edge.get("target")
        if source not in vertex_by_id or target not in vertex_by_id or source == target:
            problems.append(f"Invalid endpoint in edge {edge.get('id')}")
            continue
        pair = tuple(sorted((source, target)))
        if pair in edge_pairs:
            problems.append(f"Duplicate undirected edge {pair}")
        edge_pairs.add(pair)
        adjacency[source].add(target)
        adjacency[target].add(source)
    if any(len(neighbours) != 3 for neighbours in adjacency.values()):
        problems.append("Every vertex must have degree 3")

    tree_by_label = {_format_tree(_label_tree(shape)[0]): _label_tree(shape)[0] for shape in _shapes(5)}
    for vertex in vertices:
        tree = tree_by_label.get(vertex.get("parenthesization"))
        expected_coordinates = _loday_coordinates(tree)[0] if tree is not None else []
        if vertex.get("loday_coordinates") != expected_coordinates:
            problems.append(f"Loday coordinate rule mismatch for {vertex.get('id')}")
    expected_pairs: set[tuple[str, str]] = set()
    for label, tree in tree_by_label.items():
        for neighbour in _rotations(tree):
            other_label = _format_tree(neighbour)
            expected_pairs.add(tuple(sorted((label, other_label))))
    actual_pairs = {
        tuple(sorted((vertex_by_id[source]["parenthesization"], vertex_by_id[target]["parenthesization"])))
        for source, target in edge_pairs
    }
    if actual_pairs != expected_pairs:
        problems.append("Stored edges do not match exactly one local associativity rotation")

    reached: set[str] = set()
    if ids:
        queue = deque([ids[0]])
        while queue:
            current = queue.popleft()
            if current in reached:
                continue
            reached.add(current)
            queue.extend(adjacency.get(current, set()) - reached)
    if len(reached) != len(vertices):
        problems.append("Rotation graph is not connected")

    for vertex in vertices:
        coordinates = vertex.get("loday_coordinates", [])
        if len(coordinates) != 4 or sum(coordinates) != 10:
            problems.append(f"Invalid Loday coordinate vector for {vertex.get('id')}")
            break
        if len(vertex.get("affine_3d_coordinates", [])) != 3:
            problems.append(f"Missing three-dimensional coordinates for {vertex.get('id')}")
            break

    facet_membership: dict[tuple[str, str], int] = Counter()
    for facet in facets:
        boundary = facet.get("boundary", [])
        if len(boundary) != facet.get("size") or any(vertex_id not in vertex_by_id for vertex_id in boundary):
            problems.append(f"Invalid boundary for facet {facet.get('id')}")
            continue
        for index, source in enumerate(boundary):
            target = boundary[(index + 1) % len(boundary)]
            facet_membership[tuple(sorted((source, target)))] += 1
    if set(facet_membership) != edge_pairs or any(count != 2 for count in facet_membership.values()):
        problems.append("Every polytope edge must be on exactly two facet boundaries")
    if len(vertices) - len(edges) + len(facets) != 2:
        problems.append("Euler relation V - E + F = 2 failed")
    if data.get("counts", {}).get("affine_dimension") != 3:
        problems.append("Expected affine dimension 3")
    return problems
