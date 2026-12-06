"""ManimCE scene for Oracle's shared-manifest K5 associativity lesson.

The browser lesson player and this optional offline scene read the same lesson
manifest and canonical K5 data. Manim is an authoring/rendering tool, not a
runtime dependency of Oracle's browser app.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from manim import (
    DEGREES, Create, Dot3D, FadeIn, Line3D, Text, ThreeDScene,
    Transform, UP, VGroup, ValueTracker, linear,
)

PINK = "#D7AFBF"
ACCENT = "#C58FA5"
DARK = "#09090D"
TEXT = "#E4DFE5"


def find_project_file(filename: str) -> Path:
    """Find a project-root asset relative to this scene file."""
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / filename
        if candidate.is_file():
            return candidate
    raise FileNotFoundError(f"Could not find {filename} above {here.parent}")


def load_project_data() -> tuple[dict, dict]:
    model = json.loads(find_project_file("assets/k5.json").read_text(encoding="utf-8"))
    manifest = json.loads(find_project_file("animations/k5-associativity/lesson.json").read_text(encoding="utf-8"))
    if len(model.get("vertices", [])) != 14 or len(model.get("edges", [])) != 21:
        raise ValueError("Unexpected K5 dataset counts; refusing to render a different model")
    edge = next((item for item in model["edges"] if item["id"] == manifest["edge_id"]), None)
    if not edge or edge["source"] != manifest["source_vertex"] or edge["target"] != manifest["target_vertex"]:
        raise ValueError("Lesson manifest edge endpoints do not match assets/k5.json")
    if sum(step["hold_ms"] for step in manifest["steps"]) != manifest["duration_ms"]:
        raise ValueError("Lesson manifest timeline is inconsistent")
    return model, manifest


def scene_point(vertex: dict) -> np.ndarray:
    """Project the canonical affine coordinates into the Manim scene."""
    return (np.array(vertex["affine_3d_coordinates"], dtype=float) - 2.5) * 0.72


class K5AssociativityRotation(ThreeDScene):
    """Render the manifest-defined sequence for edge e14."""

    def construct(self) -> None:
        model, manifest = load_project_data()
        vertices = {vertex["id"]: vertex for vertex in model["vertices"]}
        points = {vertex_id: scene_point(vertex) for vertex_id, vertex in vertices.items()}
        edge = next(item for item in model["edges"] if item["id"] == manifest["edge_id"])
        source_id, target_id = manifest["source_vertex"], manifest["target_vertex"]
        source_point, target_point = points[source_id], points[target_id]
        steps = {step["id"]: step for step in manifest["steps"]}

        self.camera.background_color = DARK
        self.set_camera_orientation(phi=68 * DEGREES, theta=-48 * DEGREES, zoom=0.9)

        title = Text(manifest["title"].upper(), font_size=24, color=PINK)
        title.to_edge(UP, buff=0.35)
        expression = Text(vertices[source_id]["parenthesization"], font_size=23, color=TEXT)
        expression.to_edge(UP, buff=0.95)
        self.add_fixed_in_frame_mobjects(title, expression)

        edge_lines = VGroup(*[
            Line3D(
                start=points[item["source"]], end=points[item["target"]],
                color=ACCENT, thickness=0.018, resolution=8,
            ).set_opacity(0.46)
            for item in model["edges"]
        ])
        vertex_dots = VGroup(*[
            Dot3D(point=points[vertex_id], radius=0.055,
                  color=PINK if vertex_id in {source_id, target_id} else TEXT)
            for vertex_id in vertices
        ])

        initial = steps["whole-object"]["hold_ms"] / 1000
        self.next_section(steps["whole-object"]["title"])
        first_animation = min(2.0, initial - 0.2)
        self.play(Create(edge_lines), FadeIn(vertex_dots), run_time=first_animation)
        self.wait(max(0.05, initial - first_animation))

        selected_line = Line3D(
            start=source_point, end=target_point, color=PINK,
            thickness=0.065, resolution=16,
        )
        source_halo = Dot3D(point=source_point, radius=0.115, color=PINK)
        target_halo = Dot3D(point=target_point, radius=0.115, color=PINK)
        edge_hold = steps["rotation-edge"]["hold_ms"] / 1000
        self.next_section(steps["rotation-edge"]["title"])
        edge_animation = min(1.1, edge_hold - 0.1)
        self.play(Create(selected_line), FadeIn(source_halo), FadeIn(target_halo),
                  run_time=edge_animation)
        self.wait(max(0.05, edge_hold - edge_animation))

        source_hold = steps["source-vertex"]["hold_ms"] / 1000
        self.next_section(steps["source-vertex"]["title"])
        source_animation = min(0.45, source_hold - 0.1)
        self.play(source_halo.animate.scale(1.3), run_time=source_animation)
        self.wait(max(0.05, source_hold - source_animation))

        rewrite = steps["local-rewrite"]
        local_expression = Text(rewrite["expression"], font_size=25, color=PINK)
        local_expression.to_edge(DOWN, buff=0.35)
        self.next_section(rewrite["title"])
        self.play(Transform(expression, local_expression), run_time=0.7)

        # The normalized parameter t tracks the same local transition that the
        # browser player exposes through timeline scrubbing. This is a real
        # Manim ValueTracker in the authored scene; it is not merely a video control.
        t = ValueTracker(0.0)
        moving_point = Dot3D(point=source_point, radius=0.09, color=PINK)
        moving_point.add_updater(
            lambda marker: marker.move_to(source_point + (target_point - source_point) * t.get_value())
        )
        self.add(moving_point)
        self.begin_ambient_camera_rotation(rate=0.07)
        transition_hold = rewrite["hold_ms"] / 1000
        self.play(t.animate.set_value(1.0), run_time=transition_hold, rate_func=linear)
        moving_point.clear_updaters()
        self.stop_ambient_camera_rotation()

        target_hold = steps["target-vertex"]["hold_ms"] / 1000
        final_expression = Text(vertices[target_id]["parenthesization"], font_size=23, color=TEXT)
        final_expression.to_edge(DOWN, buff=0.35)
        self.next_section(steps["target-vertex"]["title"])
        target_animation = 0.7
        self.play(target_halo.animate.scale(1.3), Transform(expression, final_expression),
                  run_time=target_animation)
        self.wait(max(0.1, target_hold - target_animation))
