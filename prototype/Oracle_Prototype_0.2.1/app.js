import { validateK5Lesson } from "./animations/manim-web/lesson-contract.js";
import { hasTimelineFinished, resolveSceneStartTime } from "./animations/manim-web/playback-contract.js";
import { describeK5Vertex } from "./math-speech.js";
import { createSpeechPlaybackController } from "./speech-playback.js";

"use strict";

const NS = "http://www.w3.org/2000/svg";
const state = {
  workspace: "mathlab", mathTopic: "k5", view: "solid", data: null, selectedVertex: "v08", selectedFacet: null,
  showFacets: true, showLabels: true, yaw: -0.55, pitch: 0.42, zoom: 1,
  drag: null, diagram: null, selectedDiagram: null, fixtureId: "D-02", parseTimer: null,
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function svgElement(tag, attrs = {}, text = null) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  if (text !== null) element.textContent = text;
  return element;
}

function labelText(value) {
  if (value === null || value === undefined || value === "") return "(unlabelled)";
  return String(value)
    .replaceAll("\\cap", "∩").replaceAll("\\cup", "∪")
    .replaceAll("\\times", "×").replaceAll("\\to", "→")
    .replaceAll("\\mapsto", "↦").replaceAll("\\subseteq", "⊆")
    .replace(/_([0-9]+)/g, (_, digits) => [...digits].map(d => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]).join(""));
}

function setWorkspace(name) {
  const workspaces = {
    mathlab: "workspace-mathlab",
    diagram: "workspace-diagram",
    help: "workspace-help",
  };
  if (!Object.hasOwn(workspaces, name)) return;
  if (name !== "mathlab" && typeof pauseLesson === "function") pauseLesson();
  state.workspace = name;
  for (const [key, elementId] of Object.entries(workspaces)) {
    const section = document.getElementById(elementId);
    if (section) section.hidden = key !== name;
  }
  $$('[data-workspace-link]').forEach(button => {
    if (button.dataset.workspaceLink === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function projectVertex(vertex) {
  const [x0, y0, z0] = vertex.affine_3d_coordinates;
  const x = x0 - 2.5, y = y0 - 2.5, z = z0 - 2.5;
  const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
  const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
  const xr = x * cy - z * sy;
  const zr = x * sy + z * cy;
  const yr = y * cp - zr * sp;
  const depth = y * sp + zr * cp;
  const perspective = 1 / (1 + depth * 0.045);
  return { x: 380 + xr * 76 * state.zoom * perspective, y: 278 - yr * 76 * state.zoom * perspective, depth };
}

function renderK5() {
  if (!state.data) return;
  const svg = $("#k5-stage");
  svg.replaceChildren();
  if (state.view === "graph") renderGraph(svg); else renderPolytope(svg);
  renderVertexIndex();
  renderInspector();
  renderTables();
  $("#view-hint").textContent = state.view === "graph" ? "GRAPH LAYOUT · SELECT ANY VERTEX" : "DRAG / ARROWS TO ROTATE · WHEEL / +/- TO ZOOM";
  $(".axis-mark").hidden = state.view === "graph";
  if (lessonManifest) renderLessonScene(lessonTime);
}

function renderPolytope(svg) {
  const points = new Map(state.data.vertices.map(vertex => [vertex.id, projectVertex(vertex)]));
  const facetLayer = svgElement("g", { "aria-hidden": "true" });
  if (state.showFacets) {
    const faces = state.data.facets.map(facet => ({
      facet,
      coords: facet.boundary.map(id => points.get(id)),
      depth: facet.boundary.reduce((sum, id) => sum + points.get(id).depth, 0) / facet.boundary.length,
    })).sort((a, b) => a.depth - b.depth);
    for (const { facet, coords } of faces) {
      const polygon = svgElement("polygon", {
        points: coords.map(point => `${point.x},${point.y}`).join(" "),
        class: `facet${state.selectedFacet === facet.id ? " is-selected" : ""}`,
        "data-facet": facet.id,
      });
      polygon.addEventListener("click", () => { state.selectedFacet = state.selectedFacet === facet.id ? null : facet.id; renderK5(); });
      facetLayer.append(polygon);
    }
  }
  svg.append(facetLayer);

  const edgeLayer = svgElement("g", { "aria-hidden": "true" });
  for (const edge of state.data.edges) {
    const a = points.get(edge.source), b = points.get(edge.target);
    edgeLayer.append(svgElement("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "edge" }));
  }
  svg.append(edgeLayer);

  const vertexLayer = svgElement("g");
  for (const vertex of state.data.vertices) {
    const point = points.get(vertex.id);
    const group = svgElement("g", { role: "button", tabindex: "0", "aria-label": `${vertex.id}, ${vertex.parenthesization}`, "aria-pressed": String(state.selectedVertex === vertex.id) });
    const circle = svgElement("circle", { cx: point.x, cy: point.y, r: state.selectedVertex === vertex.id ? 7.5 : 5.5, class: `vertex${state.selectedVertex === vertex.id ? " is-selected" : ""}` });
    group.append(circle);
    if (state.showLabels) group.append(svgElement("text", { x: point.x + 10, y: point.y - 9, class: "vertex-label" }, vertex.id));
    group.addEventListener("click", () => selectVertex(vertex.id));
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectVertex(vertex.id); }
    });
    vertexLayer.append(group);
  }
  svg.append(vertexLayer);
}

function renderGraph(svg) {
  const radius = 205;
  const points = new Map(state.data.vertices.map((vertex, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI / state.data.vertices.length);
    return [vertex.id, { x: 380 + radius * Math.cos(angle), y: 278 + radius * Math.sin(angle) }];
  }));
  const edges = svgElement("g", { "aria-hidden": "true" });
  for (const edge of state.data.edges) {
    const a = points.get(edge.source), b = points.get(edge.target);
    edges.append(svgElement("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "graph-edge" }));
  }
  svg.append(edges);
  for (const vertex of state.data.vertices) {
    const point = points.get(vertex.id);
    const selected = state.selectedVertex === vertex.id;
    const group = svgElement("g", { role: "button", tabindex: "0", "aria-label": `${vertex.id}, ${vertex.parenthesization}`, "aria-pressed": String(selected) });
    group.append(svgElement("circle", { cx: point.x, cy: point.y, r: selected ? 11 : 8, class: `graph-node${selected ? " is-selected" : ""}` }));
    group.append(svgElement("text", { x: point.x + 13, y: point.y + 4, class: "vertex-label" }, vertex.id));
    group.addEventListener("click", () => selectVertex(vertex.id));
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectVertex(vertex.id); }
    });
    svg.append(group);
  }
}

function renderVertexIndex() {
  const container = $("#vertex-index");
  container.replaceChildren();
  for (const vertex of state.data.vertices) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.vertex = vertex.id;
    button.textContent = vertex.id.toUpperCase();
    button.classList.toggle("is-selected", vertex.id === state.selectedVertex);
    button.setAttribute("aria-pressed", String(vertex.id === state.selectedVertex));
    button.addEventListener("click", () => selectVertex(vertex.id));
    container.append(button);
  }
}

function selectVertex(id) {
  const active = document.activeElement;
  const restoreTarget = active?.dataset?.vertex || null;
  const focusZone = active?.closest?.("#lesson-stage") ? "lesson"
    : active?.closest?.("#vertex-index") ? "index"
    : active?.closest?.("#adjacent-list") ? "adjacent" : null;
  state.selectedVertex = id;
  state.selectedFacet = null;
  manimRenderer?.selectVertex?.(id);
  renderK5();
  // Re-rendering SVG/index buttons must not strand keyboard users on the document body.
  if (focusZone === "lesson") document.querySelector(`#lesson-stage [data-vertex="${id}"]`)?.focus();
  else if (focusZone === "index") document.querySelector(`#vertex-index [data-vertex="${id}"]`)?.focus();
  else if (focusZone === "adjacent" && restoreTarget) document.querySelector(`#adjacent-list [data-vertex="${restoreTarget}"]`)?.focus();
}

function incidentFacets(vertexId) {
  return state.data.facets.filter(facet => facet.boundary.includes(vertexId));
}

function renderInspector() {
  const vertex = state.data.vertices.find(item => item.id === state.selectedVertex);
  if (!vertex) return;
  $("#selected-vertex-id").textContent = vertex.id.toUpperCase();
  $("#inspector-title").textContent = vertex.parenthesization;
  $("#loday-coordinates").textContent = `(${vertex.loday_coordinates.join(", ")})`;
  $("#affine-coordinates").textContent = `(${vertex.affine_3d_coordinates.map(n => Number(n.toFixed(3))).join(", ")})`;
  const neighbours = state.data.edges.filter(edge => edge.source === vertex.id || edge.target === vertex.id);
  const adjacent = $("#adjacent-list"); adjacent.replaceChildren();
  for (const edge of neighbours) {
    const id = edge.source === vertex.id ? edge.target : edge.source;
    const button = document.createElement("button"); button.type = "button";
    button.dataset.vertex = id;
    button.textContent = id.toUpperCase();
    button.title = `${edge.id}: ${edge.operation}`;
    button.addEventListener("click", () => selectVertex(id)); adjacent.append(button);
  }
  const facets = $("#incident-facets"); facets.replaceChildren();
  for (const facet of incidentFacets(vertex.id)) {
    const button = document.createElement("button"); button.type = "button"; button.className = "facet-chip";
    button.textContent = facet.id.toUpperCase(); button.classList.toggle("is-selected", facet.id === state.selectedFacet);
    button.addEventListener("click", () => { state.selectedFacet = state.selectedFacet === facet.id ? null : facet.id; renderK5(); }); facets.append(button);
  }
}

function renderTables() {
  const body = $("#edge-table"); body.replaceChildren();
  for (const edge of state.data.edges) {
    const row = document.createElement("tr");
    const values = [edge.id.toUpperCase(), edge.source.toUpperCase(), edge.target.toUpperCase(), "ASSOCIATIVITY ROTATION"];
    values.forEach((value, index) => {
      const cell = document.createElement("td");
      if (index === 1 || index === 2) {
        const button = document.createElement("button"); button.type = "button"; button.textContent = value;
        button.addEventListener("click", () => selectVertex(value.toLowerCase())); cell.append(button);
      } else cell.textContent = value;
      row.append(cell);
    }); body.append(row);
  }
  const cards = $("#facet-cards"); cards.replaceChildren();
  for (const facet of state.data.facets) {
    const button = document.createElement("button"); button.type = "button"; button.className = "facet-card";
    button.classList.toggle("is-selected", facet.id === state.selectedFacet);
    const title = document.createElement("strong"); title.textContent = facet.id.toUpperCase();
    const subtitle = document.createElement("span"); subtitle.textContent = `${facet.size}-SIDED FACE`;
    button.append(title, subtitle);
    button.addEventListener("click", () => { state.selectedFacet = state.selectedFacet === facet.id ? null : facet.id; renderK5(); });
    cards.append(button);
  }
}

function setView(view) {
  state.view = view;
  $$(".view-button").forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("is-active", active); button.setAttribute("aria-pressed", String(active));
  });
  renderK5();
}

function bindK5Controls() {
  $$("[data-workspace-link]").forEach(button => button.addEventListener("click", () => {
    const name = button.dataset.workspaceLink;
    setWorkspace(name);
    const target = $(`#workspace-${name}`);
    if (target) target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }));
  $$(".view-button").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
  $("#show-facets").addEventListener("change", event => { state.showFacets = event.target.checked; renderK5(); });
  $("#show-labels").addEventListener("change", event => { state.showLabels = event.target.checked; renderK5(); });
  $("#rotate-left").addEventListener("click", () => { state.yaw -= .18; renderK5(); });
  $("#rotate-right").addEventListener("click", () => { state.yaw += .18; renderK5(); });
  $("#tilt-up").addEventListener("click", () => { state.pitch = Math.min(1.35, state.pitch + .12); renderK5(); });
  $("#tilt-down").addEventListener("click", () => { state.pitch = Math.max(-1.35, state.pitch - .12); renderK5(); });
  $("#zoom-in").addEventListener("click", () => { state.zoom = Math.min(1.65, state.zoom * 1.08); renderK5(); });
  $("#zoom-out").addEventListener("click", () => { state.zoom = Math.max(.55, state.zoom / 1.08); renderK5(); });
  const resetView = () => { state.yaw = -.55; state.pitch = .42; state.zoom = 1; state.selectedFacet = null; renderK5(); };
  $("#reset-view").addEventListener("click", resetView);
  const speechSynth = "speechSynthesis" in window ? window.speechSynthesis : null;
  const speechVoiceSelect = $("#speech-voice");
  const speechGroupStyle = $("#speech-group-style");
  const speechVerbosity = $("#speech-verbosity");
  const speechRate = $("#speech-rate");
  const speechRateValue = $("#speech-rate-value");
  const speechStatus = $("#speech-status");
  let availableSpeechVoices = [];
  const playSpeechButton = $("#speak-selection");
  const pauseSpeechButton = $("#speech-pause");

  const speechPlayback = createSpeechPlaybackController(
    speechSynth,
    spokenText => new window.SpeechSynthesisUtterance(spokenText),
    ({ state: playbackState, key, error }) => {
      if (playbackState === "paused") {
        speechStatus.textContent = "Paused reading vertex " + key + ".";
      } else if (playbackState === "speaking") {
        speechStatus.textContent = "Reading vertex " + key + " with explicit grouping cues.";
      } else if (playbackState === "idle" && key) {
        speechStatus.textContent = "Finished reading vertex " + key + ".";
      } else if (playbackState === "error") {
        const message = error instanceof Error ? error.message : String(error || "unknown error");
        speechStatus.textContent = "Speech playback error: " + message + ".";
      }
      updateSpeechControls();
    }
  );

  function updateSpeechControls() {
    const hasLocalVoice = Boolean(speechSynth && availableSpeechVoices.length);
    const playback = speechPlayback.getState();
    playSpeechButton.disabled = !hasLocalVoice;
    pauseSpeechButton.disabled = !hasLocalVoice || playback.state !== "speaking";
  }

  const readSpeechPreference = (name, fallback) => {
    try { return window.localStorage.getItem("oracle.speech." + name) ?? fallback; }
    catch { return fallback; }
  };
  const saveSpeechPreference = (name, value) => {
    try { window.localStorage.setItem("oracle.speech." + name, String(value)); }
    catch { /* Local preferences are optional when storage is unavailable. */ }
  };

  speechGroupStyle.value = readSpeechPreference("group-style", "groups");
  speechVerbosity.value = readSpeechPreference("verbosity", "standard");
  speechRate.value = readSpeechPreference("rate", "1");
  speechRateValue.value = Number(speechRate.value).toFixed(2) + "×";
  speechRateValue.textContent = speechRateValue.value;

  function refreshSpeechVoices() {
    if (!speechSynth) return;
    const previousVoice = speechVoiceSelect.value || readSpeechPreference("voice", "");
    availableSpeechVoices = speechSynth.getVoices().filter(voice => voice.localService === true).slice()
      .sort((left, right) => (left.lang + left.name).localeCompare(right.lang + right.name));
    speechVoiceSelect.replaceChildren();
    const systemOption = document.createElement("option");
    systemOption.value = "";
    systemOption.textContent = "Use first available local voice";
    speechVoiceSelect.append(systemOption);
    for (const voice of availableSpeechVoices) {
      const option = document.createElement("option");
      option.value = voice.voiceURI;
      option.textContent = voice.name + " (" + voice.lang + ")";
      speechVoiceSelect.append(option);
    }
    speechVoiceSelect.value = availableSpeechVoices.some(voice => voice.voiceURI === previousVoice) ? previousVoice : "";
    speechVoiceSelect.disabled = availableSpeechVoices.length === 0;
    updateSpeechControls();
    if (availableSpeechVoices.length) {
      saveSpeechPreference("voice", speechVoiceSelect.value);
      speechStatus.textContent = "Only voices marked as local by this browser are available.";
    } else {
      speechStatus.textContent = "No local device voice is available. Install a local operating-system voice to use spoken output; network voices are intentionally excluded.";
    }
  }

  if (!speechSynth || typeof window.SpeechSynthesisUtterance !== "function") {
    speechVoiceSelect.disabled = true;
    updateSpeechControls();
    speechStatus.textContent = "Speech synthesis is not available in this browser.";
  } else {
    refreshSpeechVoices();
    if (typeof speechSynth.addEventListener === "function") speechSynth.addEventListener("voiceschanged", refreshSpeechVoices);
    else speechSynth.onvoiceschanged = refreshSpeechVoices;
    speechStatus.textContent = "Playback uses a voice installed on this device. Oracle does not send text to a cloud voice service.";
  }

  speechVoiceSelect.addEventListener("change", () => saveSpeechPreference("voice", speechVoiceSelect.value));
  speechGroupStyle.addEventListener("change", () => saveSpeechPreference("group-style", speechGroupStyle.value));
  speechVerbosity.addEventListener("change", () => saveSpeechPreference("verbosity", speechVerbosity.value));
  speechRate.addEventListener("input", () => {
    speechRateValue.value = Number(speechRate.value).toFixed(2) + "×";
    speechRateValue.textContent = speechRateValue.value;
    saveSpeechPreference("rate", speechRate.value);
  });
  playSpeechButton.addEventListener("click", () => {
    const vertex = state.data?.vertices.find(item => item.id === state.selectedVertex);
    if (!vertex || !speechSynth) return;
    let spokenText;
    try {
      spokenText = describeK5Vertex(vertex, state.data.edges, {
        groupStyle: speechGroupStyle.value,
        verbosity: speechVerbosity.value,
      });
    } catch (error) {
      speechStatus.textContent = "Unable to prepare this vertex for speech: " + error.message;
      return;
    }
    const chosenVoice = availableSpeechVoices.find(voice => voice.voiceURI === speechVoiceSelect.value)
      || availableSpeechVoices.find(voice => voice.default)
      || availableSpeechVoices[0];
    if (!chosenVoice || chosenVoice.localService !== true) {
      speechStatus.textContent = "No verified local voice is available. Speech was not sent to a network voice.";
      return;
    }
    const result = speechPlayback.play({
      key: vertex.id,
      text: spokenText,
      voice: chosenVoice,
      rate: Number(speechRate.value) || 1,
    });
    if (result === "resumed") speechStatus.textContent = "Resumed reading vertex " + vertex.id + ".";
    else if (result === "already-speaking") speechStatus.textContent = "Already reading vertex " + vertex.id + ".";
  });
  pauseSpeechButton.addEventListener("click", () => speechPlayback.pause());

  const stage = $("#k5-stage");
  stage.addEventListener("keydown", event => {
    if (event.target !== stage || state.view !== "solid") return;
    let handled = true;
    switch (event.key) {
      case "ArrowLeft": state.yaw -= .18; break;
      case "ArrowRight": state.yaw += .18; break;
      case "ArrowUp": state.pitch = Math.min(1.35, state.pitch + .12); break;
      case "ArrowDown": state.pitch = Math.max(-1.35, state.pitch - .12); break;
      case "+": case "=": state.zoom = Math.min(1.65, state.zoom * 1.08); break;
      case "-": case "_": state.zoom = Math.max(.55, state.zoom / 1.08); break;
      case "0": resetView(); break;
      default: handled = false;
    }
    if (handled) { event.preventDefault(); if (event.key !== "0") renderK5(); }
  });
  stage.addEventListener("pointerdown", event => {
    if (state.view !== "solid" || event.target.closest("[role=button]")) return;
    state.drag = { x: event.clientX, y: event.clientY, yaw: state.yaw, pitch: state.pitch };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", event => {
    if (!state.drag) return;
    state.yaw = state.drag.yaw + (event.clientX - state.drag.x) * .008;
    state.pitch = Math.max(-1.35, Math.min(1.35, state.drag.pitch + (event.clientY - state.drag.y) * .008));
    renderK5();
  });
  const stopDrag = () => { state.drag = null; };
  stage.addEventListener("pointerup", stopDrag); stage.addEventListener("pointercancel", stopDrag);
  stage.addEventListener("wheel", event => {
    if (state.view !== "solid") return;
    event.preventDefault(); state.zoom = Math.max(.55, Math.min(1.65, state.zoom * (event.deltaY < 0 ? 1.06 : .94))); renderK5();
  }, { passive: false });
}

async function loadK5() {
  const response = await fetch("/api/k5");
  if (!response.ok) throw new Error(`K₅ data request failed (${response.status})`);
  const payload = await response.json();
  if (!payload.validation.passed) throw new Error(`K₅ validation failed: ${payload.validation.issues.join("; ")}`);
  state.data = payload.data;
  renderK5();
}

function prettySpan(span) {
  if (!Array.isArray(span) || span.length !== 2) return "not recorded";
  return `characters ${span[0]}–${span[1]}`;
}

function showDiagramDetail(html) { $("#diagram-detail").innerHTML = `<div class="detail-label">SELECTION</div>${html}`; }

function selectDiagramEntity(type, id) {
  state.selectedDiagram = { type, id };
  $$(".entity-row, .path-row").forEach(row => row.classList.toggle("is-selected", row.dataset.type === type && row.dataset.id === id));
  $$("#diagram-preview .diagram-node").forEach(node => node.classList.toggle("is-selected", type === "object" && node.dataset.id === id));
  const diagram = state.diagram;
  if (type === "object") {
    const node = diagram.nodes.find(item => item.id === id);
    const incoming = diagram.edges.filter(edge => edge.to === id);
    const outgoing = diagram.edges.filter(edge => edge.from === id);
    showDiagramDetail(`<p><strong>${escapeHtml(id)}</strong> · ${escapeHtml(labelText(node.label))}</p><p>Grid position: row ${node.row + 1}, column ${node.col + 1}. Source: ${escapeHtml(prettySpan(node.source_span))} (${node.source_location.line}:${node.source_location.column}).</p><p>Incoming: ${escapeHtml(incoming.map(edge => edge.id).join(", ") || "none")}. Outgoing: ${escapeHtml(outgoing.map(edge => edge.id).join(", ") || "none")}.</p>`);
  } else if (type === "arrow") {
    const edge = diagram.edges.find(item => item.id === id);
    showDiagramDetail(`<p><strong>${escapeHtml(id)}</strong> · ${escapeHtml(edge.from)} → ${escapeHtml(edge.to)}</p><p>Direction: ${escapeHtml(edge.direction)}. Style: ${escapeHtml(edge.style)}. Label: ${edge.label === null ? "none" : escapeHtml(labelText(edge.label))}. Placement: ${escapeHtml(edge.label_placement)}.</p><p>Source command: <code>${escapeHtml(edge.source)}</code></p><p>Source: ${escapeHtml(prettySpan(edge.source_span))} (${edge.source_location.line}:${edge.source_location.column}).</p>`);
  } else {
    const path = diagram.paths.find(item => item.id === id);
    showDiagramDetail(`<p><strong>${escapeHtml(id)}</strong> · ${escapeHtml(path.kind)}</p><p>Object traversal: ${escapeHtml(path.traversal.join(" → "))}.</p><p>Arrow sequence: ${escapeHtml((path.edges || []).join(" → ") || "node reading order; no arrow sequence")}.</p>`);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function renderDiagram(diagram) {
  state.diagram = diagram;
  state.selectedDiagram = null;
  $("#structure-empty").hidden = true;
  $("#structure-results").hidden = false;
  $("#semantic-state").textContent = diagram.semantic_status.toUpperCase();
  const counts = $("#structure-counts"); counts.replaceChildren();
  [[diagram.nodes.length, "OBJECTS"], [diagram.edges.length, "ARROWS"], [diagram.paths.length, "PATHS"]].forEach(([number, label]) => {
    const pill = document.createElement("span"); pill.className = "count-pill";
    const strong = document.createElement("strong"); strong.textContent = number;
    pill.append(strong, document.createTextNode(label)); counts.append(pill);
  });

  const objectList = $("#object-list"); objectList.replaceChildren();
  for (const node of diagram.nodes) {
    const button = document.createElement("button"); button.type = "button"; button.className = "entity-row";
    button.dataset.type = "object"; button.dataset.id = node.id;
    const id = document.createElement("span"); id.className = "entity-id"; id.textContent = node.id;
    const label = document.createElement("span"); label.className = "entity-label"; label.textContent = labelText(node.label);
    button.append(id, label); button.addEventListener("click", () => selectDiagramEntity("object", node.id)); objectList.append(button);
  }
  const arrowList = $("#arrow-list"); arrowList.replaceChildren();
  for (const edge of diagram.edges) {
    const button = document.createElement("button"); button.type = "button"; button.className = "entity-row";
    button.dataset.type = "arrow"; button.dataset.id = edge.id;
    const id = document.createElement("span"); id.className = "entity-id"; id.textContent = edge.id;
    const label = document.createElement("span"); label.className = "entity-label"; label.textContent = `${edge.from} → ${edge.to}${edge.label ? ` · ${labelText(edge.label)}` : ""}`;
    button.append(id, label); button.addEventListener("click", () => selectDiagramEntity("arrow", edge.id)); arrowList.append(button);
  }
  const pathList = $("#path-list"); pathList.replaceChildren();
  for (const path of diagram.paths) {
    const button = document.createElement("button"); button.type = "button"; button.className = "path-row";
    button.dataset.type = "path"; button.dataset.id = path.id;
    const id = document.createElement("span"); id.className = "entity-id"; id.textContent = path.id;
    const traversal = document.createElement("span"); traversal.className = "path-traversal"; traversal.textContent = path.traversal.join(" → ");
    button.append(id, traversal); button.addEventListener("click", () => selectDiagramEntity("path", path.id)); pathList.append(button);
  }
  renderDiagramPreview(diagram);
  if (diagram.nodes.length) selectDiagramEntity("object", diagram.nodes[0].id);
}

function renderDiagramPreview(diagram) {
  const svg = $("#diagram-preview"); svg.replaceChildren();
  const rows = Math.max(...diagram.nodes.map(node => node.row)) + 1;
  const cols = Math.max(...diagram.nodes.map(node => node.col)) + 1;
  const width = 620, height = 300, left = 60, right = 60, top = 55, bottom = 55;
  const x = col => cols === 1 ? width / 2 : left + col * (width - left - right) / (cols - 1);
  const y = row => rows === 1 ? height / 2 : top + row * (height - top - bottom) / (rows - 1);
  const positions = new Map(diagram.nodes.map(node => [node.id, { x: x(node.col), y: y(node.row) }]));
  const marker = svgElement("marker", { id: "arrowhead", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "5", markerHeight: "5", orient: "auto-start-reverse" });
  marker.append(svgElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#c0a8b6" }));
  const defs = svgElement("defs"); defs.append(marker); svg.append(defs);
  for (const edge of diagram.edges) {
    const from = positions.get(edge.from), to = positions.get(edge.to);
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1;
    const ux = dx / length, uy = dy / length;
    const line = svgElement("line", { x1: from.x + ux * 25, y1: from.y + uy * 25, x2: to.x - ux * 28, y2: to.y - uy * 28, class: "diagram-edge", "marker-end": "url(#arrowhead)", role: "button", tabindex: "0", "aria-label": `${edge.id}, ${edge.from} to ${edge.to}` });
    line.addEventListener("click", () => selectDiagramEntity("arrow", edge.id));
    line.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectDiagramEntity("arrow", edge.id); }
    });
    svg.append(line);
    if (edge.label) svg.append(svgElement("text", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 9, class: "diagram-edge-label", "text-anchor": "middle" }, labelText(edge.label)));
  }
  for (const node of diagram.nodes) {
    const point = positions.get(node.id);
    const group = svgElement("g", { role: "button", tabindex: "0", "aria-label": `${node.id}, ${labelText(node.label)}`, "data-id": node.id });
    group.append(svgElement("rect", { x: point.x - 24, y: point.y - 18, width: 48, height: 36, rx: 1, class: "diagram-node", "data-id": node.id }));
    group.append(svgElement("text", { x: point.x, y: point.y + 5, class: "diagram-node-label", "text-anchor": "middle" }, labelText(node.label)));
    group.addEventListener("click", () => selectDiagramEntity("object", node.id));
    group.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectDiagramEntity("object", node.id); } });
    svg.append(group);
  }
}

async function parseSource() {
  const source = $("#source-input").value;
  const fixtureId = $("#example-select").value;
  const status = $("#parse-status");
  status.className = "parse-status"; status.textContent = "Parsing source…";
  $("#structure-results").hidden = true;
  $("#structure-empty").hidden = false;
  state.diagram = null;
  $("#parse-source").disabled = true;
  try {
    const response = await fetch("/api/diagram", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, fixture_id: fixtureId === "custom" ? undefined : fixtureId }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || `Parse failed (${response.status})`);
    renderDiagram(payload.diagram);
    if (payload.comparison) {
      const comparison = payload.comparison;
      status.classList.add(comparison.passed ? "is-pass" : "is-error");
      status.textContent = comparison.passed ? `PASS · ${comparison.fixture_id} exact structural match` : `MISMATCH · ${comparison.fixture_id}: ${comparison.problems.join("; ")}`;
    } else {
      status.classList.add("is-pass"); status.textContent = `PARSED · ${payload.diagram.nodes.length} objects · ${payload.diagram.edges.length} arrows · custom source`;
    }
    if (payload.diagram.diagnostics.length) status.textContent += ` · ${payload.diagram.diagnostics.join("; ")}`;
  } catch (error) {
    status.classList.add("is-error"); status.textContent = error.message;
  } finally {
    $("#parse-source").disabled = false;
  }
}

async function loadExample(fixtureId) {
  const response = await fetch(`/fixtures/${fixtureId}.tex`);
  if (!response.ok) throw new Error(`Unable to load ${fixtureId}`);
  $("#source-input").value = await response.text();
  $("#example-select").value = fixtureId;
  $("#parse-status").className = "parse-status";
  $("#parse-status").textContent = `${fixtureId} source loaded.`;
}

function bindDiagramControls() {
  $("#example-select").addEventListener("change", event => { state.fixtureId = event.target.value; });
  $("#load-example").addEventListener("click", async () => {
    const fixture = $("#example-select").value;
    if (fixture === "custom") { $("#source-input").value = ""; return; }
    try { await loadExample(fixture); } catch (error) { $("#parse-status").textContent = error.message; }
  });
  $("#parse-source").addEventListener("click", parseSource);
  $("#source-input").addEventListener("input", () => {
    $("#example-select").value = "custom";
    state.fixtureId = "custom";
  });
  $("#source-file").addEventListener("change", async event => {
    const file = event.target.files[0]; if (!file) return;
    if (file.size > 100_000) { $("#parse-status").textContent = "Source file exceeds the 100 KB limit."; $("#parse-status").className = "parse-status is-error"; return; }
    $("#source-input").value = await file.text(); $("#example-select").value = "custom";
    $("#parse-status").textContent = `${file.name} loaded.`; $("#parse-status").className = "parse-status";
  });
}


let lessonManifest = null;
let a2Lesson = null;
let a2SelectedBasis = 0;
let lessonTime = 0;
let lessonPlaying = false;
let lessonFrame = 0;
let lessonLastFrame = 0;
let lessonUiInterval = 0;
let lessonRenderSignature = null;
let lessonRenderedStepId = null;
let lessonControlSignature = null;
const LESSON_UI_SYNC_INTERVAL_MS = 100;
let lessonMovingDot = null;
let manimRenderer = null;
let manimRendererModule = null;
let manimMountGeneration = 0;
let lessonBackwardScrubPending = false;
let manimSceneHasPlayed = false;

function formatLessonTime(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function lessonStepAt(milliseconds) {
  if (!lessonManifest) return null;
  let selected = lessonManifest.steps[0];
  for (const step of lessonManifest.steps) {
    if (step.at_ms > milliseconds) break;
    selected = step;
  }
  return selected;
}

function lessonStepIndex(step) {
  return lessonManifest.steps.findIndex(item => item.id === step.id);
}

function updateLessonProgressUI() {
  if (!lessonManifest) return;
  const progress = $("#lesson-progress");
  if (progress) {
    progress.value = String(Math.round(lessonTime));
    progress.setAttribute("aria-valuetext", `${formatLessonTime(lessonTime)} of ${formatLessonTime(lessonManifest.duration_ms)}`);
  }
  const time = $("#lesson-time");
  if (time) time.textContent = `${formatLessonTime(lessonTime)} / ${formatLessonTime(lessonManifest.duration_ms)}`;
}

function stopLessonUiSync() {
  if (lessonUiInterval) window.clearInterval(lessonUiInterval);
  lessonUiInterval = 0;
}

async function setLessonTime(milliseconds, { forceFreshScene = false } = {}) {
  if (!lessonManifest) return;
  const previousTime = manimRenderer?.player?.timeline?.getCurrentTime?.();
  if (lessonPlaying) pauseLesson();
  lessonTime = Math.max(0, Math.min(lessonManifest.duration_ms, Number(milliseconds) || 0));

  const requestedTime = lessonTime / 1000;
  const isBackwardSeek = Number.isFinite(previousTime) && requestedTime < previousTime - 0.0001;
  if (manimRenderer && (forceFreshScene || isBackwardSeek)) {
    // Manim-Web animation instances retain mobject snapshots and in-place
    // colour/geometry mutations. Rewind by rebuilding the player/scene, not
    // by seeking the already-mutated objects back through the timeline.
    await mountManimRenderer({ initialTime: requestedTime });
  } else {
    // Seeking is an explicit user action. Never use seek() as the playback clock.
    manimRenderer?.player?.seek?.(requestedTime);
  }
  updateLessonProgressUI();
  renderLessonScene(lessonTime);
}

function updateLessonReading(step) {
  if (!step || lessonRenderedStepId === step.id) return;
  const label = $("#lesson-step-label"), title = $("#lesson-step-title");
  const description = $("#lesson-step-description"), expression = $("#lesson-expression");
  const takeaway = $("#lesson-step-takeaway");
  if (label) label.textContent = step.label;
  if (title) title.textContent = step.title;
  if (description) description.textContent = step.description;
  if (expression) expression.textContent = step.expression;
  if (takeaway) takeaway.textContent = step.footnote || step.expression;
  lessonRenderedStepId = step.id;
}

function updateLessonControls(stepIndex, isReducedMotion) {
  if (!lessonManifest) return;
  const isComplete = lessonTime >= lessonManifest.duration_ms ||
    hasTimelineFinished(manimRenderer?.player?.timeline);
  const signature = `${lessonPlaying}:${isComplete}:${isReducedMotion}:${lessonTime > 0}`;
  if (signature === lessonControlSignature) return;
  lessonControlSignature = signature;

  const stateLabel = $("#lesson-scene-state");
  if (stateLabel) stateLabel.textContent = lessonPlaying ? "PLAYING" : isComplete ? "COMPLETE" : "READY";
  const play = $("#lesson-play");
  const playLabel = $("#lesson-play-label");
  const playIcon = $("#lesson-play-icon");
  if (play) {
    const label = lessonPlaying ? "PAUSE" : isReducedMotion ? "NEXT STAGE" : isComplete ? "PLAY AGAIN" : lessonTime > 0 ? "RESUME" : "START ANIMATION";
    const aria = lessonPlaying ? "Pause guided animation"
      : isReducedMotion ? "Show the next completed stage without animation"
      : isComplete ? "Play the guided animation again"
      : lessonTime > 0 ? "Resume guided animation" : "Start guided animation";
    if (playLabel) playLabel.textContent = label;
    if (playIcon) playIcon.textContent = lessonPlaying ? "Ⅱ" : isReducedMotion ? "↦" : "▶";
    play.setAttribute("aria-label", aria);
  }
}

function renderLessonScene(milliseconds) {
  if (!lessonManifest || !state.data) return;
  const svg = $("#lesson-stage");
  if (!svg) return;
  const step = lessonStepAt(milliseconds);
  const stepIndex = lessonStepIndex(step);
  const nextStep = lessonManifest.steps[stepIndex + 1] || null;
  const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  updateLessonControls(stepIndex, isReducedMotion);
  updateLessonReading(step);
  if (manimRenderer) {
    if (!svg.hidden) {
      svg.hidden = true;
      svg.replaceChildren();
    }
    return;
  }
  if (lessonManifest.kind === "construction") {
    svg.hidden = false;
    renderConstructionFallback(step, stepIndex);
    return;
  }
  svg.hidden = false;
  const edge = state.data.edges.find(item => item.id === lessonManifest.edge_id);
  if (!edge) return;

  const points = new Map(state.data.vertices.map(vertex => [vertex.id, projectVertex(vertex)]));
  const source = points.get(edge.source), target = points.get(edge.target);
  const signature = `${step.id}:${state.selectedVertex}:${state.yaw.toFixed(3)}:${state.pitch.toFixed(3)}:${state.zoom.toFixed(3)}`;

  // Rebuild the SVG only when the mathematical state or selected object changes.
  // The moving point is updated in place so keyboard focus is not destroyed by playback.
  if (signature !== lessonRenderSignature) {
    svg.replaceChildren();
    lessonMovingDot = null;
    const edgeLayer = svgElement("g", { "aria-hidden": "true" });
    for (const item of state.data.edges) {
      const a = points.get(item.source), b = points.get(item.target);
      const isTargetEdge = item.id === edge.id;
      edgeLayer.append(svgElement("line", {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        class: `lesson-edge${isTargetEdge && step.focus !== "all" ? " is-focus" : ""}`,
      }));
    }
    svg.append(edgeLayer);

    const vertexLayer = svgElement("g");
    for (const vertex of state.data.vertices) {
      const point = points.get(vertex.id);
      const isEndpoint = vertex.id === edge.source || vertex.id === edge.target;
      const isFocused = step.focus === "source" ? vertex.id === edge.source
        : step.focus === "target" ? vertex.id === edge.target
        : isEndpoint;
      const isSelected = vertex.id === state.selectedVertex;
      const group = svgElement("g", {
        role: "button", tabindex: "0", "data-vertex": vertex.id,
        "aria-label": `${vertex.id}, ${vertex.parenthesization}${isFocused ? ", lesson focus" : ""}${isSelected ? ", selected in inspector" : ""}`,
        "aria-pressed": String(isSelected),
      });
      // A larger transparent target makes the small mathematical marker practical to select.
      // The minimum projected separation in this view exceeds the target diameter.
      group.append(svgElement("circle", {
        cx: point.x, cy: point.y, r: 15,
        class: "lesson-vertex-hitarea", "aria-hidden": "true",
      }));
      group.append(svgElement("circle", {
        cx: point.x, cy: point.y,
        r: isFocused ? 9 : 5.5,
        class: `lesson-vertex${isFocused ? " is-focus" : ""}${isSelected ? " is-selected" : ""}`,
      }));
      group.append(svgElement("text", {
        x: point.x + 12, y: point.y - 9,
        class: `lesson-vertex-label${isFocused ? " is-focus" : ""}`,
      }, vertex.id.toUpperCase()));
      group.addEventListener("click", () => selectVertex(vertex.id));
      group.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault(); selectVertex(vertex.id);
        }
      });
      vertexLayer.append(group);
    }
    svg.append(vertexLayer);
    lessonRenderSignature = signature;

    if (lessonRenderedStepId !== step.id) {
      const stepLabel = $("#lesson-step-label");
      const stepTitle = $("#lesson-step-title");
      const description = $("#lesson-step-description");
      const expression = $("#lesson-expression");
      const takeaway = $("#lesson-step-takeaway");
      if (stepLabel) stepLabel.textContent = step.label;
      if (stepTitle) stepTitle.textContent = step.title;
      if (description) description.textContent = step.description;
      if (expression) expression.textContent = step.expression;
      if (takeaway) takeaway.textContent = step.footnote || step.expression;
      lessonRenderedStepId = step.id;
    }
  }

  if (step.focus === "transition" && nextStep) {
    // Normalized lesson parameter t ∈ [0, 1], shared conceptually with Manim's ValueTracker.
    const t = isReducedMotion ? 1 : Math.max(0, Math.min(1, (milliseconds - step.at_ms) / Math.max(1, step.hold_ms)));
    const x = source.x + (target.x - source.x) * t;
    const y = source.y + (target.y - source.y) * t;
    if (!lessonMovingDot) {
      lessonMovingDot = svgElement("circle", { r: 12, class: "lesson-moving-point", "aria-hidden": "true" });
      svg.append(lessonMovingDot);
    }
    lessonMovingDot.setAttribute("cx", String(x));
    lessonMovingDot.setAttribute("cy", String(y));
  } else if (lessonMovingDot) {
    lessonMovingDot.remove();
    lessonMovingDot = null;
  }


}
function renderConstructionFallback(step, stepIndex) {
  const svg = $("#lesson-stage");
  if (!svg) return;
  const signature = `construction:${step.id}:${state.selectedVertex}`;
  if (signature === lessonRenderSignature) return;
  const priorSteps = lessonManifest.steps.slice(0, stepIndex + 1);
  const vertexIds = new Set(priorSteps.flatMap(item => item.vertices));
  const edgeIds = new Set(priorSteps.flatMap(item => item.edges));
  const facetIds = new Set(priorSteps.flatMap(item => item.facets));
  const points = new Map(state.data.vertices.map(vertex => [vertex.id, projectVertex(vertex)]));
  svg.replaceChildren();
  const facetLayer = svgElement("g", { "aria-hidden": "true" });
  for (const facet of state.data.facets.filter(item => facetIds.has(item.id))) {
    facetLayer.append(svgElement("polygon", {
      points: facet.boundary.map(id => points.get(id)).map(point => `${point.x},${point.y}`).join(" "),
      class: "lesson-construction-facet",
    }));
  }
  svg.append(facetLayer);
  const edgeLayer = svgElement("g", { "aria-hidden": "true" });
  for (const edge of state.data.edges.filter(item => edgeIds.has(item.id))) {
    const a = points.get(edge.source), b = points.get(edge.target);
    edgeLayer.append(svgElement("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "lesson-edge" }));
  }
  svg.append(edgeLayer);
  const vertexLayer = svgElement("g");
  for (const vertex of state.data.vertices.filter(item => vertexIds.has(item.id))) {
    const point = points.get(vertex.id);
    const selected = vertex.id === state.selectedVertex;
    const group = svgElement("g", {
      role: "button", tabindex: "0", "data-vertex": vertex.id,
      "aria-label": `${vertex.id}, ${vertex.parenthesization}`,
      "aria-pressed": String(selected),
    });
    group.append(svgElement("circle", { cx: point.x, cy: point.y, r: 15, class: "lesson-vertex-hitarea", "aria-hidden": "true" }));
    group.append(svgElement("circle", { cx: point.x, cy: point.y, r: selected ? 9 : 6, class: `lesson-vertex${selected ? " is-selected" : ""}` }));
    group.append(svgElement("text", { x: point.x + 12, y: point.y - 9, class: "lesson-vertex-label" }, vertex.id.toUpperCase()));
    group.addEventListener("click", () => selectVertex(vertex.id));
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectVertex(vertex.id); }
    });
    vertexLayer.append(group);
  }
  svg.append(vertexLayer);
  updateLessonReading(step);
  lessonRenderSignature = signature;
}

function pauseLesson() {
  const player = manimRenderer?.player;
  const currentTime = player?.timeline?.getCurrentTime?.();
  if (Number.isFinite(currentTime) && lessonManifest) {
    lessonTime = Math.max(0, Math.min(lessonManifest.duration_ms, currentTime * 1000));
  }
  lessonPlaying = false;
  player?.pause?.();
  stopLessonUiSync();
  if (lessonFrame) cancelAnimationFrame(lessonFrame);
  lessonFrame = 0;
  lessonLastFrame = 0;
  updateLessonProgressUI();
  renderLessonScene(lessonTime);
}

function syncManimLessonUI() {
  if (!lessonManifest || !manimRenderer?.player) return;
  const player = manimRenderer.player;
  const currentTime = player.timeline?.getCurrentTime?.();
  if (hasTimelineFinished(player.timeline)) {
    // The Player owns the authoritative completion boundary; snap the UI
    // clock to the manifest endpoint before exposing Play Again.
    lessonTime = lessonManifest.duration_ms;
  } else if (Number.isFinite(currentTime)) {
    lessonTime = Math.max(0, Math.min(lessonManifest.duration_ms, currentTime * 1000));
  }
  updateLessonProgressUI();
  const step = lessonStepAt(lessonTime);
  updateLessonReading(step);
  updateLessonControls(lessonStepIndex(step), window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!player.isPlaying) {
    lessonPlaying = false;
    stopLessonUiSync();
    updateLessonControls(lessonStepIndex(step), window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
}

function advanceLessonFrame(timestamp) {
  if (!lessonPlaying || !lessonManifest || manimRenderer) return;
  if (!lessonLastFrame) lessonLastFrame = timestamp;
  const delta = timestamp - lessonLastFrame;
  lessonLastFrame = timestamp;
  const nextTime = lessonTime + delta;
  if (nextTime >= lessonManifest.duration_ms) {
    lessonTime = lessonManifest.duration_ms;
    pauseLesson();
    updateLessonProgressUI();
    return;
  }
  lessonTime = nextTime;
  updateLessonProgressUI();
  renderLessonScene(lessonTime);
  lessonFrame = requestAnimationFrame(advanceLessonFrame);
}

function toggleLessonPlayback() {
  const playerState = manimRenderer?.player?.isPlaying;
  const isPlaying = typeof playerState === "boolean" ? playerState : lessonPlaying;
  if (isPlaying) pauseLesson();
  else void playLesson();
}

async function playLesson() {
  if (!lessonManifest) return;
  const isAtBeginningAfterPlayback = Boolean(manimRenderer && manimSceneHasPlayed && lessonTime <= 0);
  const timelineCompleted = hasTimelineFinished(manimRenderer?.player?.timeline);
  if (lessonTime >= lessonManifest.duration_ms || timelineCompleted || isAtBeginningAfterPlayback) {
    // A completed or externally rewound Manim scene may still contain visual
    // mutations from later stages. Rebuild explicitly even when its clock is
    // already zero, then start from canonical mobjects.
    await setLessonTime(0, { forceFreshScene: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const current = lessonStepAt(lessonTime);
    const next = lessonManifest.steps[lessonStepIndex(current) + 1];
    if (next) setLessonTime(Math.max(next.at_ms, next.at_ms + next.hold_ms - 1));
    else setLessonTime(0);
    return;
  }
  lessonPlaying = true;
  lessonLastFrame = 0;
  updateLessonControls(lessonStepIndex(lessonStepAt(lessonTime)), false);
  if (manimRenderer?.player?.play) {
    // Remember that a later return to time zero requires canonical replay.
    manimSceneHasPlayed = true;
    // Let Manim-Web own the animation clock and its single scene-render loop.
    manimRenderer.player.play();
    stopLessonUiSync();
    lessonUiInterval = window.setInterval(syncManimLessonUI, LESSON_UI_SYNC_INTERVAL_MS);
    syncManimLessonUI();
    return;
  }
  renderLessonScene(lessonTime);
  lessonFrame = requestAnimationFrame(advanceLessonFrame);
}

function matrixRank2(matrix) {
  const determinant = matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
  if (determinant !== 0) return 2;
  return matrix.some(row => row.some(value => value !== 0)) ? 1 : 0;
}

function formatVector(vector, basis) {
  const terms = vector.map((coefficient, index) => {
    if (coefficient === 0) return null;
    const magnitude = Math.abs(coefficient);
    const scale = magnitude === 1 ? "" : String(magnitude);
    return `${coefficient < 0 ? "−" : ""}${scale}${basis[index]}`;
  }).filter(Boolean);
  return terms.join(" + ").replaceAll("+ −", "−") || "0";
}

function formatSpan(basis) {
  return basis.length ? `span{${basis.join(", ")}}` : "{0}";
}

function renderA2Diagram() {
  if (!a2Lesson) return;
  const svg = $("#a2-quiver-svg");
  const arrow = a2Lesson.arrows[0];
  const sourceSpace = a2Lesson.vector_spaces.find(space => space.vertex_id === arrow.source);
  const targetSpace = a2Lesson.vector_spaces.find(space => space.vertex_id === arrow.target);
  if (!svg || !sourceSpace || !targetSpace) return;

  svg.replaceChildren();
  const title = svgElement("title", { id: "a2-svg-title" }, `${a2Lesson.name}: ${arrow.source} to ${arrow.target}`);
  const description = svgElement("desc", { id: "a2-svg-desc" }, `The representation assigns ${sourceSpace.symbol} = ${a2Lesson.field.symbol} squared to vertex ${arrow.source} and ${targetSpace.symbol} = ${a2Lesson.field.symbol} squared to vertex ${arrow.target}. Arrow ${arrow.symbol} is assigned the linear map ${arrow.map_symbol}.`);
  const defs = svgElement("defs");
  const marker = svgElement("marker", {
    id: "a2-arrowhead", markerWidth: 10, markerHeight: 8,
    refX: 9, refY: 4, orient: "auto", markerUnits: "strokeWidth",
  });
  marker.append(svgElement("path", { d: "M0,0 L10,4 L0,8 z", class: "a2-arrowhead" }));
  defs.append(marker);
  svg.append(title, description, defs);

  const edge = svgElement("line", {
    x1: 285, y1: 145, x2: 435, y2: 145,
    class: "a2-arrow", "marker-end": "url(#a2-arrowhead)",
  });
  svg.append(edge);
  svg.append(svgElement("text", { x: 360, y: 111, class: "a2-arrow-label", "text-anchor": "middle" }, arrow.symbol));
  svg.append(svgElement("text", { x: 360, y: 188, class: "a2-map-label", "text-anchor": "middle" }, `${arrow.map_symbol}: ${sourceSpace.symbol} → ${targetSpace.symbol}`));

  const positions = [{ x: 55, space: sourceSpace, vertex: arrow.source }, { x: 485, space: targetSpace, vertex: arrow.target }];
  for (const item of positions) {
    const group = svgElement("g", { class: "a2-vector-space" });
    group.append(svgElement("rect", { x: item.x, y: 73, width: 180, height: 144, rx: 4, class: "a2-space-box" }));
    group.append(svgElement("text", { x: item.x + 90, y: 108, class: "a2-vertex-label", "text-anchor": "middle" }, `VERTEX ${item.vertex}`));
    group.append(svgElement("text", { x: item.x + 90, y: 151, class: "a2-space-label", "text-anchor": "middle" }, `${item.space.symbol} = ${a2Lesson.field.symbol}²`));
    group.append(svgElement("text", { x: item.x + 90, y: 181, class: "a2-basis-label", "text-anchor": "middle" }, `basis: ${item.space.basis.join(", ")}`));
    svg.append(group);
  }
}

function renderA2Representation() {
  if (!a2Lesson) return;
  const selectedId = $("#a2-example")?.value || a2Lesson.examples[0].id;
  const example = a2Lesson.examples.find(item => item.id === selectedId);
  if (!example) return;

  const sourceSpace = a2Lesson.vector_spaces.find(space => space.vertex_id === a2Lesson.arrows[0].source);
  const targetSpace = a2Lesson.vector_spaces.find(space => space.vertex_id === a2Lesson.arrows[0].target);
  const rank = matrixRank2(example.matrix);
  const nullity = sourceSpace.dimension - rank;
  const body = $("#a2-matrix-body");
  body.replaceChildren();
  example.matrix.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = targetSpace.basis[rowIndex];
    tr.append(label);
    row.forEach((value, columnIndex) => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      if (columnIndex === a2SelectedBasis) cell.className = "is-selected";
      tr.append(cell);
    });
    body.append(tr);
  });

  const sourceVector = sourceSpace.basis[a2SelectedBasis];
  const targetCoordinates = example.matrix.map(row => row[a2SelectedBasis]);
  $("#a2-example-description").textContent = example.description;
  $("#a2-basis-image").textContent = `${a2Lesson.arrows[0].map_symbol}(${sourceVector}) = ${formatVector(targetCoordinates, targetSpace.basis)}`;
  $("#a2-rank").textContent = String(rank);
  $("#a2-nullity").textContent = String(nullity);
  $("#a2-kernel").textContent = formatSpan(example.kernel_basis);
  $("#a2-image").textContent = formatSpan(example.image_basis);
  $("#a2-rank-nullity").textContent = `rank + nullity = ${rank} + ${nullity} = ${sourceSpace.dimension}`;

  $$('[data-a2-basis]').forEach(button => {
    const selected = Number(button.dataset.a2Basis) === a2SelectedBasis;
    button.setAttribute("aria-pressed", String(selected));
  });
  const svgDescription = $("#a2-svg-desc");
  if (svgDescription) {
    svgDescription.textContent = `The A₂ quiver has arrow ${a2Lesson.arrows[0].symbol} from vertex 1 to vertex 2. Both assigned vector spaces are real two-dimensional spaces. The selected ${example.name.toLowerCase()} has matrix ${example.matrix.map(row => `[${row.join(", ")}]`).join(" ")}.`;
  }
}

async function loadA2Lesson() {
  const response = await fetch("/assets/quiver-a2.json");
  if (!response.ok) throw new Error(`A₂ lesson data request failed (${response.status})`);
  const data = await response.json();
  if (data.schema_version !== 1 || data.id !== "A2" || data.vertices?.length !== 2 || data.arrows?.length !== 1 || data.vector_spaces?.length !== 2 || data.examples?.length !== 3) {
    throw new Error("Unsupported or incomplete A₂ representation data");
  }
  const arrow = data.arrows[0];
  const sourceSpace = data.vector_spaces.find(space => space.vertex_id === arrow.source);
  const targetSpace = data.vector_spaces.find(space => space.vertex_id === arrow.target);
  if (arrow.source !== data.vertices[0].id || arrow.target !== data.vertices[1].id || arrow.map_symbol !== "f_α") {
    throw new Error("A₂ arrow direction or map label is inconsistent");
  }
  if (data.field?.symbol !== "ℝ" || sourceSpace?.dimension !== 2 || targetSpace?.dimension !== 2 || sourceSpace.basis?.length !== 2 || targetSpace.basis?.length !== 2) {
    throw new Error("A₂ vector-space dimensions or bases are inconsistent");
  }
  for (const example of data.examples) {
    if (example.matrix?.length !== 2 || example.matrix.some(row => row.length !== 2 || row.some(value => !Number.isInteger(value)))) {
      throw new Error(`Invalid matrix in A₂ example: ${example.id}`);
    }
  }
  a2Lesson = data;
  const selector = $("#a2-example");
  selector.replaceChildren();
  for (const example of data.examples) {
    const option = document.createElement("option");
    option.value = example.id;
    option.textContent = example.name;
    selector.append(option);
  }
  selector.value = data.examples[0].id;
  renderA2Diagram();
  renderA2Representation();
}

function setMathTopic(topic) {
  if (!["k5", "a2"].includes(topic)) return;
  if (topic !== "k5") pauseLesson();
  state.mathTopic = topic;
  $$('[data-topic-content]').forEach(element => {
    element.hidden = element.dataset.topicContent !== topic;
  });
  $$('[data-math-topic]').forEach(button => {
    const active = button.dataset.mathTopic === topic;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", String(active));
    if (active) button.scrollIntoView({ block: "nearest", inline: "center" });
  });
  if (topic === "a2") renderA2Representation();
}

function setMathMode(mode) {
  if (!['explore', 'lesson'].includes(mode)) return;
  if (mode === 'explore') pauseLesson();
  const exploreStage = $("#k5-stage-wrap");
  const lessonStage = $("#lesson-stage-view");
  const controls = $(".visual-controls");
  const representation = $("#representation-switch");
  const explorerGrid = $(".explorer-grid");
  if (explorerGrid) explorerGrid.classList.toggle("is-guided", mode === "lesson");
  if (exploreStage) exploreStage.hidden = mode !== "explore";
  if (lessonStage) lessonStage.hidden = mode !== "lesson";
  if (controls) controls.hidden = mode !== "explore";
  if (representation) representation.hidden = mode !== "explore";
  $$('[data-math-mode]').forEach(button => {
    if (button.dataset.mathTopic) return;
    const active = button.dataset.mathMode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (mode === "lesson") {
    renderLessonScene(lessonTime);
    mountManimRenderer();
  }
}

function validateLessonManifest(manifest) {
  return validateK5Lesson(state.data, manifest);
}

async function loadLessonManifest(kind = "construction") {
  const path = kind === "associativity"
    ? "/animations/k5-associativity/lesson.json"
    : "/animations/k5-construction.lesson.json";
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Lesson manifest request failed (${response.status})`);
  const manifest = await response.json();
  validateLessonManifest(manifest);
  stopLessonUiSync();
  if (lessonFrame) cancelAnimationFrame(lessonFrame);
  manimRenderer?.player?.pause?.();
  manimRenderer?.dispose?.();
  manimRenderer = null;
  lessonManifest = manifest;
  state.selectedVertex = kind === "construction" ? manifest.root_vertex : manifest.source_vertex;
  if (lessonFrame) cancelAnimationFrame(lessonFrame);
  lessonFrame = 0;
  lessonLastFrame = 0;
  lessonTime = 0;
  lessonBackwardScrubPending = false;
  manimSceneHasPlayed = false;
  lessonPlaying = false;
  lessonRenderSignature = null;
  lessonRenderedStepId = null;
  lessonControlSignature = null;
  $("#lesson-progress").max = manifest.duration_ms;
  updateLessonProgressUI();
  $("#lesson-stage-meta").textContent = kind === "construction" ? "K₅ · FIVE INPUTS · COMPLETE CONSTRUCTION" : "K₅ · FIVE INPUTS · EDGE E14";
  $("#lesson-stage-instructions").textContent = kind === "construction"
    ? "The construction begins at v14 and progressively reveals all canonical vertices, rotation edges, polygonal facets and the complete solid."
    : "Follow edge e14 from v08 to v09. The local rewrite changes a(bc) into (ab)c while preserving the order of all five inputs.";
  $("#lesson-transcript-link").href = kind === "construction" ? "/animations/k5-construction.transcript.md" : "/animations/k5-associativity/transcript.md";
  $("#lesson-select").value = kind;
  renderK5();
  renderLessonScene(0);
  if (!$("#lesson-stage-view").hidden) mountManimRenderer();
}

async function mountManimRenderer({ initialTime } = {}) {
  const generation = ++manimMountGeneration;
  const previousTime = manimRenderer?.player?.timeline?.getCurrentTime?.();
  const mountTime = resolveSceneStartTime({
    requestedTime: initialTime,
    previousTime,
    fallbackTime: lessonTime / 1000,
  });
  if (lessonManifest) {
    lessonTime = Math.max(0, Math.min(lessonManifest.duration_ms, mountTime * 1000));
  }
  stopLessonUiSync();
  lessonPlaying = false;
  manimRenderer?.dispose?.();
  manimRenderer = null;
  const container = $("#manim-stage");
  const fallback = $("#lesson-stage");
  const status = $("#manim-status");
  container.hidden = false;
  fallback.hidden = true;
  fallback.replaceChildren();
  status.hidden = true;
  lessonRenderSignature = null;

  try {
    if (!manimRendererModule) manimRendererModule = await import("./animations/manim-web/k5-renderer.js");
    const mounted = await manimRendererModule.mountK5Manim(container, state.data, lessonManifest, {
      initialTime: mountTime,
    });
    if (generation !== manimMountGeneration) {
      mounted.dispose?.();
      return;
    }
    manimRenderer = mounted;
    manimSceneHasPlayed = false;
    fallback.hidden = true;
    fallback.replaceChildren();
    status.hidden = true;
    manimRenderer.selectVertex?.(state.selectedVertex);
    manimRenderer.player?.seek?.(lessonTime / 1000);
  } catch (error) {
    if (generation !== manimMountGeneration) return;
    console.warn("Manim-Web is unavailable; retaining the accessible structural lesson view.", error);
    container.hidden = true;
    fallback.hidden = false;
    status.hidden = false;
    status.textContent = "The 3D renderer is unavailable. The structural lesson remains available.";
    lessonRenderSignature = null;
    renderLessonScene(lessonTime);
  }
}

function bindLessonControls() {
  $$('[data-math-mode]').forEach(button => button.addEventListener("click", () => setMathMode(button.dataset.mathMode)));
  $$('[data-math-topic]').forEach(button => button.addEventListener("click", () => setMathTopic(button.dataset.mathTopic)));
  $("#a2-example").addEventListener("change", renderA2Representation);
  $$('[data-a2-basis]').forEach(button => button.addEventListener("click", () => {
    a2SelectedBasis = Number(button.dataset.a2Basis);
    renderA2Representation();
  }));
  $("#lesson-play").addEventListener("click", toggleLessonPlayback);
  $("#lesson-progress").addEventListener("input", event => {
    const requestedMilliseconds = Math.max(0, Math.min(
      lessonManifest?.duration_ms || 0,
      Number(event.target.value) || 0,
    ));
    const playerTime = manimRenderer?.player?.timeline?.getCurrentTime?.();
    const requestedTime = requestedMilliseconds / 1000;
    const isBackwardSeek = Number.isFinite(playerTime) && requestedTime < playerTime - 0.0001;

    if (lessonBackwardScrubPending || isBackwardSeek) {
      // Coalesce a drag that moves backwards: rebuilding on every input event
      // would churn WebGL contexts. The fresh scene is created once on change.
      if (lessonPlaying) pauseLesson();
      lessonBackwardScrubPending = true;
      lessonTime = requestedMilliseconds;
      updateLessonProgressUI();
      const step = lessonStepAt(lessonTime);
      updateLessonControls(lessonStepIndex(step), window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      updateLessonReading(step);
      return;
    }
    void setLessonTime(requestedMilliseconds);
  });
  $("#lesson-progress").addEventListener("change", event => {
    if (!lessonBackwardScrubPending) return;
    lessonBackwardScrubPending = false;
    void setLessonTime(Number(event.target.value), { forceFreshScene: true });
  });
  $("#lesson-select").addEventListener("change", event => { pauseLesson(); loadLessonManifest(event.target.value).catch(error => console.error("Unable to load selected K5 lesson.", error)); });
  $("#manim-stage").addEventListener("keydown", event => {
    const supported = [" ", "k", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (!supported.includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === " " || event.key.toLowerCase() === "k") {
      toggleLessonPlayback();
      return;
    }
    pauseLesson();
    if (event.key === "Home") { setLessonTime(0); return; }
    if (event.key === "End") { setLessonTime(lessonManifest.duration_ms); return; }
    const current = lessonStepAt(lessonTime);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const targetIndex = Math.max(0, Math.min(lessonManifest.steps.length - 1, lessonStepIndex(current) + direction));
    const targetStep = lessonManifest.steps[targetIndex];
    setLessonTime(targetIndex === 0 ? 0 : targetStep.at_ms + targetStep.hold_ms - 1);
  }, true);
  $("#lesson-stage").addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const step = lessonStepAt(lessonTime);
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = Math.max(0, Math.min(lessonManifest.steps.length - 1, lessonStepIndex(step) + direction));
      const next = lessonManifest?.steps[nextIndex];
      pauseLesson(); if (next) setLessonTime(nextIndex === 0 ? 0 : next.at_ms + next.hold_ms - 1);
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pauseLesson(); });
  window.addEventListener("pagehide", () => { pauseLesson(); manimRenderer?.dispose?.(); });
}

async function initialize() {
  bindK5Controls(); bindDiagramControls(); bindLessonControls();
  try {
    await loadK5();
    await loadLessonManifest("construction");
  } catch (error) {
    const stage = $("#k5-stage");
    if (stage) stage.replaceChildren(svgElement("text", { x: 30, y: 50, fill: "#c0a5b3" }, error.message));
  }
  try { await loadA2Lesson(); }
  catch (error) {
    const description = $("#a2-example-description");
    if (description) description.textContent = `Lesson data unavailable: ${error.message}`;
  }
  try { await loadExample("D-02"); await parseSource(); }
  catch (error) { $("#parse-status").textContent = error.message; $("#parse-status").className = "parse-status is-error"; }

  // Deep links make each workspace and Math Lab mode easy to review and share.
  const params = new URLSearchParams(window.location.search);
  const workspace = params.get("workspace");
  if (workspace && ["mathlab", "diagram", "help"].includes(workspace)) setWorkspace(workspace);
  if (workspace === "mathlab" && params.get("topic") === "a2") setMathTopic("a2");
  if (workspace === "mathlab" && params.get("view") === "lesson") setMathMode("lesson");
}

document.addEventListener("DOMContentLoaded", initialize);
