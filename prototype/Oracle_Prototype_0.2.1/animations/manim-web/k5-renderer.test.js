import test from 'node:test';
import { validateK5Lesson } from './lesson-contract.js';
import { cameraInspectionView, facetFacingView, facetBoundaryEdgeIds } from './k5-renderer.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const model = JSON.parse(fs.readFileSync(path.join(root, 'assets/k5.json'), 'utf8'));
const construction = JSON.parse(fs.readFileSync(path.join(root, 'animations/k5-construction.lesson.json'), 'utf8'));
const associativity = JSON.parse(fs.readFileSync(path.join(root, 'animations/k5-associativity/lesson.json'), 'utf8'));
const renderer = fs.readFileSync(path.join(root, 'animations/manim-web/k5-renderer.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const devExportHtml = fs.readFileSync(path.join(root, 'devtools/manim-export.html'), 'utf8');
const devExport = fs.readFileSync(path.join(root, 'devtools/manim-export.js'), 'utf8');
const exportContract = fs.readFileSync(path.join(root, 'devtools/export-contract.js'), 'utf8');
const rendererModule = await import('./k5-renderer.js');

function cumulative(steps, key) {
  return steps.flatMap((step) => step[key]);
}

test('construction timeline is contiguous and totals 51.5 seconds', () => {
  assert.equal(construction.duration_ms, 51_500);
  assert.equal(construction.steps.reduce((sum, step) => sum + step.hold_ms, 0), 51_500);
  assert.deepEqual(
    construction.steps.filter((step) => ['quadrilateral-facets', 'pentagonal-facets'].includes(step.id)).map(({ id, at_ms, hold_ms }) => ({ id, at_ms, hold_ms })),
    [
      { id: 'quadrilateral-facets', at_ms: 25_500, hold_ms: 7_500 },
      { id: 'pentagonal-facets', at_ms: 33_000, hold_ms: 8_500 },
    ],
  );
  assert.equal(construction.steps[0].at_ms, 0);
  for (const [index, step] of construction.steps.entries()) {
    assert.equal(step.at_ms, construction.steps.slice(0, index).reduce((sum, prior) => sum + prior.hold_ms, 0));
    assert.ok(step.title && step.description && step.expression);
  }
});

test('construction video captions are concise while learner explanations retain the detail', () => {
  const square = construction.steps.find((step) => step.id === 'quadrilateral-facets');
  const pentagon = construction.steps.find((step) => step.id === 'pentagonal-facets');
  const final = construction.steps.find((step) => step.id === 'complete-object');
  assert.match(square.description, /v01.*v02.*v07.*v01.*v06.*v07/);
  assert.match(pentagon.description, /outer a fixed.*b, c, d and e/);
  assert.match(pentagon.footnote, /not a proof of categorical path equality/);
  assert.match(final.description, /without relying on vision alone/);
  assert.match(square.video_caption, /two-step paths lead from v01 to v07/i);
  assert.match(pentagon.video_caption, /five inner groupings/i);
  assert.match(final.video_caption, /shapes, groupings and rewrite relations/i);
  assert.ok(construction.steps.every((step) =>
    typeof step.video_title === 'string' && step.video_title.trim().length > 0 && step.video_title.length <= 32 &&
    typeof step.video_caption === 'string' && step.video_caption.trim().length > 0 && step.video_caption.length <= 66,
  ), 'each stage needs one short in-video title (32 characters) and sentence (66 characters maximum)');
});

test('construction caption overlay is unboxed, small and played exactly once per stage', () => {
  const caption = renderer.slice(renderer.indexOf('async function showStageCaption'), renderer.indexOf('function remainingStageTime'));
  const constructionBuilder = renderer.slice(renderer.indexOf('async function buildConstruction'), renderer.indexOf('async function buildAssociativity'));
  assert.match(constructionBuilder, /backing:\s*'none'/);
  assert.match(constructionBuilder, /maxWidth:\s*4\.2/);
  assert.match(constructionBuilder, /titleSize:\s*18/);
  assert.match(constructionBuilder, /bodySize:\s*12/);
  assert.match(caption, /title:\s*step\.video_title/);
  assert.match(caption, /body:\s*step\.video_caption/);
  assert.doesNotMatch(caption, /body:\s*step\.description|footnote:\s*step\.footnote/);
  const learnerReader = app.slice(app.indexOf('function updateLessonReading'), app.indexOf('function updateLessonControls'));
  assert.match(learnerReader, /description\.textContent = step\.description/);
  assert.match(learnerReader, /expression\.textContent = step\.expression/);
  assert.match(learnerReader, /takeaway\.textContent = step\.footnote \|\| step\.expression/);
  assert.equal((caption.match(/scene\.play\(animation\)/g) || []).length, 1,
    'a stage caption must not replay its reveal animation');
});

test('full-hull camera fit leaves a margin around the canonical K5 bounding sphere', () => {
  const extents = [0, 1, 2].map((axis) => {
    const values = model.vertices.map((vertex) => vertex.affine_3d_coordinates[axis]);
    return Math.max(...values) - Math.min(...values);
  });
  const halfExtents = extents.map((extent) => extent / 2);
  const cameraFocusRadius = Math.sqrt(extents.reduce((sum, extent) => sum + extent ** 2, 0) / 3) / 2;
  const enclosingRadius = Math.hypot(...halfExtents);
  const halfFov = (36 * Math.PI / 180) / 2;
  const fill = 0.44;
  const cameraDistance = cameraFocusRadius / Math.sin(Math.atan(fill * Math.tan(halfFov)));
  const projectedRadiusFraction = enclosingRadius / (cameraDistance * Math.tan(halfFov));
  assert.ok(projectedRadiusFraction < 0.85, `expected a visible margin, got ${projectedRadiusFraction}`);
});

test('square and pentagon face views are derived from canonical facet normals', () => {
  const square = facetFacingView(model, 'f01');
  const pentagon = facetFacingView(model, 'f04');
  assert.ok(Math.abs(square.phi - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(square.theta - Math.PI / 4) < 1e-9);
  assert.ok(Math.abs(pentagon.phi - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(pentagon.theta) < 1e-9);
  assert.deepEqual(facetBoundaryEdgeIds(model, 'f01'), ['e01', 'e05', 'e11', 'e03']);
  assert.deepEqual(facetBoundaryEdgeIds(model, 'f04'), ['e01', 'e02', 'e06', 'e08', 'e04']);
});

test('square face routes resolve from the canonical model to two distinct paths with one destination', () => {
  const edgeIdsForVertexPath = rendererModule.edgeIdsForVertexPath;
  assert.equal(typeof edgeIdsForVertexPath, 'function', 'renderer must expose canonical path-to-edge resolution');
  if (typeof edgeIdsForVertexPath !== 'function') return;

  const routeA = ['v01', 'v02', 'v07'];
  const routeB = ['v01', 'v06', 'v07'];
  assert.deepEqual(edgeIdsForVertexPath(model, routeA), ['e01', 'e05']);
  assert.deepEqual(edgeIdsForVertexPath(model, routeB), ['e03', 'e11']);
  assert.throws(() => edgeIdsForVertexPath(model, ['v01']), /at least two vertices/);
  assert.throws(() => edgeIdsForVertexPath(model, ['v01', 'v14']), /missing the edge/);
  assert.equal(routeA[0], routeB[0]);
  assert.equal(routeA.at(-1), routeB.at(-1));
  assert.notDeepEqual(routeA, routeB);
  assert.match(renderer, /traceSquareRoutes/);
  assert.match(renderer, /marker\.animate\.moveTo/);
});

test('camera inspection views make bounded, deliberate azimuth and elevation changes without mutating the source view', () => {
  const square = facetFacingView(model, 'f01');
  const inspected = cameraInspectionView(square, 0.34, -0.16);
  assert.ok(Math.abs(inspected.theta - (square.theta + 0.34)) < 1e-9);
  assert.ok(Math.abs(inspected.phi - (square.phi - 0.16)) < 1e-9);
  assert.equal(square.theta, Math.PI / 4);
  assert.equal(square.phi, Math.PI / 2);
  assert.throws(() => cameraInspectionView(square, Number.NaN, 0), /finite spherical angles/);
  assert.throws(() => cameraInspectionView(null, 0.2, 0), /finite spherical angles/);
  const bounded = cameraInspectionView({ phi: 2.05, theta: 0.1 }, 0.2, 1);
  assert.equal(bounded.phi, 2.1);
});

test('route markers are introduced by their reveal animations and never pre-added to the scene', () => {
  assert.doesNotMatch(renderer, /scene\.add\(marker\)/,
    'markers must not exist in the opening frames before GrowFromCenter reaches them');
  assert.match(renderer, /new ManimWeb\.GrowFromCenter\(marker/);
  assert.doesNotMatch(renderer, /glow:\s*true/,
    'the focused route indicators must not create large overlapping halos');
  assert.match(renderer, /radius: 0\.072/);
  assert.match(renderer, /new ManimWeb\.FadeOut\(marker/,
    'the pentagon traversal indicator must be removed after completing its path');
});

test('the renderer preserves the root vertex identity and appearance through focus changes', () => {
  assert.match(renderer, /geometry\.rootVertexId = lesson\.kind === 'construction' \? lesson\.root_vertex : null/);
  assert.match(renderer, /const isRoot = lesson\.kind === 'construction' && id === geometry\.rootVertexId/);
  assert.match(renderer, /isSelected \|\| isRoot \? COLORS\.accentStrong : COLORS\.vertex/);
  assert.match(renderer, /setRadius\(isRoot \? ROOT_VERTEX_RADIUS/);
});

test('facet vertex emphasis is temporary and restores the canonical vertex scale and colour', () => {
  const highlight = renderer.slice(renderer.indexOf('async function highlightFacet'), renderer.indexOf('async function traceSquareRoutes'));
  assert.match(highlight, /setRadius\(FOCUSED_VERTEX_RADIUS\)/);
  assert.match(highlight, /setColor\(isRoot \? COLORS\.accentStrong : COLORS\.vertex\)/);
  assert.match(highlight, /setRadius\(isRoot \? ROOT_VERTEX_RADIUS : BASE_VERTEX_RADIUS\)/);
  assert.match(renderer, /const BASE_VERTEX_RADIUS = 0\.095/);
  assert.match(renderer, /const FOCUSED_VERTEX_RADIUS = 0\.12/);
  assert.match(renderer, /geometry\.rootVertexId = lesson\.kind === 'construction' \? lesson\.root_vertex : null/);
});

test('construction introduces each canonical vertex, edge and facet exactly once', () => {
  assert.deepEqual([...cumulative(construction.steps, 'vertices')].sort(), model.vertices.map((item) => item.id).sort());
  assert.deepEqual([...cumulative(construction.steps, 'edges')].sort(), model.edges.map((item) => item.id).sort());
  assert.deepEqual([...cumulative(construction.steps, 'facets')].sort(), model.facets.map((item) => item.id).sort());
  assert.equal(new Set(cumulative(construction.steps, 'vertices')).size, 14);
  assert.equal(new Set(cumulative(construction.steps, 'edges')).size, 21);
  assert.equal(new Set(cumulative(construction.steps, 'facets')).size, 9);
});

test('vertex introduction edges form a connected spanning tree rooted at v14', () => {
  const known = new Set([construction.root_vertex]);
  const treeEdges = [];
  for (const step of construction.steps) {
    const introduced = step.edges.map((id) => model.edges.find((edge) => edge.id === id));
    for (const vertexId of step.vertices) {
      if (vertexId === construction.root_vertex) continue;
      const joining = introduced.find((edge) => edge.source === vertexId && known.has(edge.target) || edge.target === vertexId && known.has(edge.source));
      assert.ok(joining, `${vertexId} must join an already introduced vertex`);
      treeEdges.push(joining.id);
      known.add(vertexId);
    }
  }
  assert.equal(known.size, 14);
  assert.equal(new Set(treeEdges).size, 13);
});

test('facets are revealed only after all boundary vertices and edges exist', () => {
  const vertexIds = new Set();
  const edgeIds = new Set();
  for (const step of construction.steps) {
    step.vertices.forEach((id) => vertexIds.add(id));
    step.edges.forEach((id) => edgeIds.add(id));
    for (const facetId of step.facets) {
      const facet = model.facets.find((item) => item.id === facetId);
      assert.ok(facet);
      assert.ok(facet.boundary.every((id) => vertexIds.has(id)));
      for (const [index, source] of facet.boundary.entries()) {
        const target = facet.boundary[(index + 1) % facet.boundary.length];
        assert.ok(model.edges.some((edge) => edgeIds.has(edge.id) && (edge.source === source && edge.target === target || edge.source === target && edge.target === source)));
      }
    }
  }
});

test('the focused e14 associativity lesson remains unchanged and available', () => {
  assert.equal(associativity.edge_id, 'e14');
  assert.equal(associativity.source_vertex, 'v08');
  assert.equal(associativity.target_vertex, 'v09');
  assert.equal(associativity.duration_ms, 13_000);
});

test('renderer uses continuous Manim-Web construction animations and canonical coordinates', () => {
  assert.match(renderer, /\/node_modules\/manim-web\/dist\/manim-web\.browser\.js/);
  assert.doesNotMatch(renderer, /https?:\/\//);
  assert.match(renderer, /GrowAlongPath3D/);
  assert.match(renderer, /GrowFromCenter/);
  assert.match(renderer, /new ManimWeb\.Create\(/);
  assert.match(renderer, /new ManimWeb\.Create3D\(/);
  assert.match(renderer, /CameraFocus/);
  assert.match(renderer, /const FULL_MODEL_FILL = 0\.44/);
  assert.match(renderer, /target, \{[\s\S]*fill: FULL_MODEL_FILL/);
  assert.doesNotMatch(renderer.slice(renderer.indexOf('const CAMERA_VIEWS'), renderer.indexOf('const ASSOCIATIVITY_COMPLETE_VIEW')), /distance:/);
  const constructionBuilder = renderer.slice(renderer.indexOf('async function buildConstruction'), renderer.indexOf('async function buildAssociativity'));
  const associativityBuilder = renderer.slice(renderer.indexOf('async function buildAssociativity'), renderer.indexOf('export async function mountK5Manim'));
  assert.equal((constructionBuilder.match(/cameraMove\(/g) || []).length, 9,
    'the lesson should use staged face inspections and deliberate whole-solid camera turns');
  assert.match(constructionBuilder, /facetFacingView\(geometry\.model, 'f01'\)/);
  assert.match(constructionBuilder, /facetFacingView\(geometry\.model, 'f04'\)/);
  assert.match(constructionBuilder, /tracePentagonCycle/);
  assert.match(renderer, /new ManimWeb\.CaptionCard/);
  assert.match(renderer, /body: step\.video_caption/);
  assert.match(renderer, /backing: 'none'/);
  assert.match(renderer, /titleSize: 18/);
  assert.match(renderer, /bodySize: 12/);
  assert.match(renderer, /cameraInspectionView\(squareView, 0\.52, -0\.16\)/);
  assert.match(renderer, /cameraInspectionView\(pentagonView, 0\.58, 0\.14\)/);
  assert.match(renderer, /cameraInspectionView\(CAMERA_VIEWS\.final, 0\.64, 0\.11\)/);
  assert.doesNotMatch(constructionBuilder, /beginAmbientCameraRotation|Rotating\(/);
  assert.match(associativityBuilder, /ASSOCIATIVITY_COMPLETE_VIEW/);
  assert.match(renderer, /distance: 9\.6/);
  assert.match(renderer, /function stageSeconds\(step\)/);
  assert.match(renderer, /waitForStageEnd\(scene, step/);
  assert.match(renderer, /TubeFromPoints/);
  assert.match(renderer, /ConvexHull3D/);
  assert.match(renderer, /new ManimWeb\.Polygon/);
  assert.match(renderer, /affine_3d_coordinates/);
  assert.match(renderer, /new ManimWeb\.Player/);
  assert.match(renderer, /player\.scene\?\.renderer\?\.getThreeRenderer\?\.\(\)/);
  assert.match(renderer, /Math\.min\(window\.devicePixelRatio \|\| 1, renderPixelRatioCap\)/);
  assert.match(renderer, /webglRenderer\.setPixelRatio\(pixelRatio\)/);
  assert.match(renderer, /pixelRatioObserver\?\.observe\(container\)/);
  assert.match(renderer, /pixelRatioObserver\?\.disconnect\(\)/);
  assert.match(renderer, /new ManimWeb\.GrowFromCenter\(marker/);
  assert.match(renderer, /marker\.animate\.moveTo\(targetPoint\)\.withDuration\(stageSeconds\(transition\)\)/);
  assert.doesNotMatch(renderer, /new ManimWeb\.FadeIn/);
});

test('Oracle uses one minimalist Manim-Web surface and keeps the SVG as fallback only', () => {
  assert.match(app, /mountK5Manim/);
  assert.match(app, /renderConstructionFallback/);
  assert.match(app, /manimRenderer/);
  assert.match(html, /id="manim-stage"/);
  const manimStageTag = html.match(/<div(?=[^>]*\bid="manim-stage")([^>]*)>/)?.[0] || '';
  assert.match(manimStageTag, /role="group"/);
  assert.match(manimStageTag, /aria-labelledby="lesson-stage-meta"/);
  assert.match(manimStageTag, /aria-describedby="lesson-stage-instructions"/);
  assert.match(html, /id="lesson-select"/);
  assert.match(html, /id="lesson-stage"/);
  assert.match(html, /id="lesson-play"/);
  assert.match(html, /id="lesson-progress"/);
  assert.match(html, /lesson-reading-takeaway/);
  assert.match(html, /MATHEMATICAL RECORD/);
  assert.doesNotMatch(html, /id="lesson-previous"|id="lesson-next"|id="lesson-speed"/);
  assert.match(renderer, /event\.stopPropagation\(\)/);
  assert.match(app, /stopImmediatePropagation/);
  const styles = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(styles, /\[data-player-bar\][^}]*display:\s*none\s*!important/);
  assert.match(styles, /\.explorer-grid\.is-guided/);
  assert.match(styles, /\.lesson-start-button/);
  assert.match(styles, /height:\s*clamp\(460px,\s*52vw,\s*640px\)/);
  assert.match(html, /aria-live=\"polite\" aria-atomic=\"true\" class=\"lesson-reading\"/);
  assert.doesNotMatch(html, /<video\b|id=\"lesson-video\"|id=\"lesson-speed\"/i);
  const renderLoop = app.slice(app.indexOf('function advanceLessonFrame'), app.indexOf('function playLesson'));
  const sceneRender = app.slice(app.indexOf('function renderLessonScene'), app.indexOf('function renderConstructionFallback'));
  const userSeek = app.slice(app.indexOf('function setLessonTime'), app.indexOf('function updateLessonReading'));
  const playback = app.slice(app.indexOf('function playLesson'), app.indexOf('function matrixRank2'));
  assert.doesNotMatch(renderLoop, /player\?\.seek|\.seek\(/, 'the app RAF fallback must not seek a WebGL player');
  assert.doesNotMatch(sceneRender, /player\?\.seek|\.seek\(/, 'scene presentation must not seek the WebGL player every frame');
  assert.match(userSeek, /manimRenderer\?\.player\?\.seek\?\.\(requestedTime\)/, 'explicit user scrubbing should remain supported');
  assert.match(playback, /manimRenderer\.player\.play\(\)/, 'Manim-Web must own the 3D animation clock');
  assert.match(playback, /setInterval\(syncManimLessonUI, LESSON_UI_SYNC_INTERVAL_MS\)/, 'Oracle should sample lesson UI at a low fixed rate');
  assert.match(app, /player\.timeline\?\.getCurrentTime\?\.\(\)/, 'lesson time must come from the Manim-Web timeline');
  assert.match(app, /lessonTime > 0/, 'resume state must update after scrubbing');
  const manifestLoader = app.slice(app.indexOf('async function loadLessonManifest'), app.indexOf('async function mountManimRenderer'));
  assert.match(manifestLoader, /manimRenderer\?\.dispose\?\.\(\)/, 'changing lessons must dispose the prior renderer');
  assert.match(manifestLoader, /manimRenderer = null/);
  assert.match(html, /type="range"[^>]*id="lesson-progress"|id="lesson-progress"[^>]*type="range"/);
  assert.match(html, /class="lesson-explanation"/);
  assert.ok(html.indexOf('id="manim-stage"') < html.indexOf('class="lesson-playback"'));
  assert.ok(html.indexOf('class="lesson-playback"') < html.indexOf('class="lesson-explanation"'));
  assert.match(html, /id="lesson-stage-instructions"/);
  const lessonStyles = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(lessonStyles, /\.lesson-progress::-webkit-slider-thumb/);
  assert.match(lessonStyles, /\.lesson-reading \{/);
  assert.match(lessonStyles, /\.lesson-context > summary/);
});


test('application lesson validator accepts both canonical lessons', () => {
  assert.equal(validateK5Lesson(model, construction), true);
  assert.equal(validateK5Lesson(model, associativity), true);
});

test('application lesson validator rejects missing or oversized video captions', () => {
  const missing = structuredClone(construction);
  delete missing.steps[5].video_caption;
  assert.throws(() => validateK5Lesson(model, missing), /video caption/i);

  const missingTitle = structuredClone(construction);
  delete missingTitle.steps[5].video_title;
  assert.throws(() => validateK5Lesson(model, missingTitle), /video title/i);

  const oversized = structuredClone(construction);
  oversized.steps[5].video_caption = 'A'.repeat(67);
  assert.throws(() => validateK5Lesson(model, oversized), /video title.*caption/i);

  const longTitle = structuredClone(construction);
  longTitle.steps[5].video_title = 'A'.repeat(33);
  assert.throws(() => validateK5Lesson(model, longTitle), /video title.*caption/i);
});

test('application lesson validator rejects a disconnected vertex introduction', () => {
  const invalid = structuredClone(construction);
  invalid.steps[1].edges = ['e01', 'e20', 'e21'];
  assert.throws(() => validateK5Lesson(model, invalid), /disconnected edge|not connected/);
});

test('application lesson validator rejects a facet before its boundary is complete', () => {
  const invalid = structuredClone(construction);
  invalid.steps[1].facets = ['f01'];
  assert.throws(() => validateK5Lesson(model, invalid), /premature facet|boundary edge/);
});

test('ManimCE and the standalone experiment are absent from the normal prototype', () => {
  assert.equal(fs.existsSync(path.join(root, 'animations/k5-associativity/scene.py')), false);
  assert.equal(fs.existsSync(path.join(root, 'animations/k5-associativity/render.py')), false);
  assert.equal(fs.existsSync(path.join(root, 'experiments/manim-web-poc')), false);
  assert.doesNotMatch(app, /ManimCE|manim-web@0\.42/);
});


test('video export harness is isolated from the learner interface and uses frame-accurate WebCodecs export', () => {
  assert.match(devExportHtml, /Developer utility/);
  assert.match(devExportHtml, /lesson-kind/);
  assert.match(devExportHtml, /video-format/);
  assert.match(devExportHtml, /export-progress/);
  assert.match(devExportHtml, /href="\.\/manim-export\.css"/);
  assert.doesNotMatch(devExportHtml, /<style\b/i);
  assert.match(devExport, /mountK5Manim\(sceneContainer, model, lesson, \{\s*maxPixelRatio: 1,\s*initialTime,\s*\}\)/);
  assert.match(renderer, /maxPixelRatio = 1\.5/);
  assert.match(devExport, /new ManimWeb\.WebCodecsExporter\(player\.scene/);
  assert.match(devExport, /validateTimelineDuration\(/);
  assert.match(devExport, /WebCodecsExporter\.isSupported\(\)/);
  assert.match(devExport, /ManimWeb\.downloadBlob\(blob, filename\)/);
  assert.doesNotMatch(devExport, /player\.scene\.export|player\.exportAs/);
  assert.match(devExport, /fps: 30/);
  assert.match(devExport, /quality: 0\.9/);
  assert.match(devExport, /width: 1280/);
  assert.match(devExport, /height: 800/);
  assert.match(devExport, /onProgress\(value\)/);
  assert.match(exportContract, /declaredDurationMs \/ 1000/);
  assert.match(exportContract, /Export stopped rather than truncating or stretching the animation/);
  assert.match(devExport, /player\.timeline\.getCurrentTime\(\)/);
  assert.match(devExport, /player\.pause\(\)/);
  assert.match(devExport, /await ensureScene\(kind, \{ force: true, initialTime: previousTime \}\)/);
  assert.doesNotMatch(devExport, /restorePreviewState/);
  assert.match(devExport, /previewPlayButton\.addEventListener\(\"click\", togglePreview\)/);
  assert.match(devExport, /previewRestartButton\.addEventListener\(\"click\", restartPreview\)/);
  assert.match(devExportHtml, /id=\"preview-play\"/);
  assert.match(devExportHtml, /id=\"preview-restart\"/);
  assert.match(devExportHtml, /id=\"preview-state\"/);
  assert.doesNotMatch(devExport, /Preview is now playing from the beginning/);
  assert.doesNotMatch(devExport, /else if \(exportSucceeded\)/);
  assert.match(devExport, /oracle-k5-construction/);
  assert.match(devExport, /oracle-k5-e14/);
  assert.doesNotMatch(html, /devtools\/manim-export/);
  assert.doesNotMatch(app, /manim-export/);
});


test('developer preview is explicit, compact and cleans up its UI sampler', () => {
  assert.match(devExportHtml, /id=\"preview-play\"[^>]*disabled/);
  assert.match(devExportHtml, /id=\"preview-restart\"[^>]*disabled/);
  assert.match(devExportHtml, /Preview runs live at the player’s 30 FPS target in a reduced 760 px viewport/);
  assert.match(devExport, /window\.setInterval\(syncPreviewControls, 250\)/);
  assert.match(devExport, /window\.clearInterval\(previewUiInterval\)/);
  assert.match(devExport, /addEventListener\(\"pagehide\"/);
  assert.match(devExport, /await restartPreview\(\)/);
  const exportStyles = fs.readFileSync(path.join(root, 'devtools/manim-export.css'), 'utf8');
  assert.match(exportStyles, /#scene \{[^}]*width:min\(100%,760px\)/);
  assert.match(exportStyles, /width:min\(100%,760px\); margin:10px auto 16px/);
});

test('export completion restores preview position with a fresh stateful scene', () => {
  const exportRun = devExport.slice(devExport.indexOf('async function exportSelectedLesson'), devExport.indexOf('exportButton.addEventListener'));
  assert.match(exportRun, /await ensureScene\(kind,\s*\{\s*force:\s*true,\s*initialTime:\s*previousTime\s*\}\)/,
    'the exported timeline must not be reused to restore a prior preview position');
  assert.match(exportRun, /if \(wasPlaying\) mountedScene\.player\.play\(\)/,
    'the freshly restored scene should resume only when the preview was previously playing');
  assert.doesNotMatch(exportRun, /restorePreviewState/,
    'the old mutated Player must not be restored with a backward seek');
});

test('developer export preflight accepts the recorded 51.5-second timeline and rejects the shortened 9.664-second timeline', async () => {
  const { validateTimelineDuration } = await import('../../devtools/export-contract.js');
  assert.equal(validateTimelineDuration(51.5, 51_500), 51.5);
  assert.throws(
    () => validateTimelineDuration(9.6641, 51_500),
    /recorded animation is 9\.66s.*declares 51\.50s.*stopped rather than truncating or stretching/,
  );
  assert.throws(() => validateTimelineDuration(Number.NaN, 51_500), /invalid duration/);
});


test('replaying a completed learner lesson rebuilds a fresh Manim scene before playback', () => {
  const setLessonTime = app.slice(app.indexOf('function setLessonTime'), app.indexOf('function updateLessonReading'));
  const mountRenderer = app.slice(app.indexOf('async function mountManimRenderer'), app.indexOf('function bindLessonControls'));
  const playback = app.slice(app.indexOf('function playLesson'), app.indexOf('function matrixRank2'));
  assert.match(playback, /await setLessonTime\(0,\s*\{\s*forceFreshScene:\s*true\s*\}\)/,
    'replay must await a forced fresh-scene rewind before starting playback');
  assert.match(setLessonTime, /await mountManimRenderer\(\{\s*initialTime:\s*requestedTime\s*\}\)/,
    'backward seeks must replace the mutated scene instead of only calling Player.seek');
  assert.match(mountRenderer, /initialTime/,
    'scene mounting must accept an explicit start time, including zero');
  assert.match(mountRenderer, /mountK5Manim\(container, state\.data, lessonManifest, \{\s*initialTime:/,
    'the explicit start time must reach the newly created Manim-Web player');
});

test('developer preview restart replaces stateful Manim mobjects rather than seeking stale ones', () => {
  const ensureScene = devExport.slice(devExport.indexOf('async function ensureScene'), devExport.indexOf('function syncPreviewControls'));
  const restart = devExport.slice(devExport.indexOf('function restartPreview'), devExport.indexOf('function outputFilename'));
  assert.match(ensureScene, /force\s*=\s*false/,
    'ensureScene must support an explicit rebuild even when the lesson kind is unchanged');
  assert.match(ensureScene, /maxPixelRatio:\s*1,\s*initialTime/,
    'preview rebuild must mount the fresh player at the requested time');
  assert.match(restart, /await ensureScene\(kind,\s*\{\s*force:\s*true,\s*initialTime:\s*0\s*\}\)/,
    'restart must reconstruct the scene from time zero');
});


test('fresh scene mount time honours an explicit zero instead of restoring the completed timeline', async () => {
  const { resolveSceneStartTime } = await import('./playback-contract.js');
  assert.equal(resolveSceneStartTime({ requestedTime: 0, previousTime: 51.5, fallbackTime: 12 }), 0);
  assert.equal(resolveSceneStartTime({ requestedTime: undefined, previousTime: 22.25, fallbackTime: 12 }), 22.25);
  assert.equal(resolveSceneStartTime({ requestedTime: undefined, previousTime: Number.NaN, fallbackTime: 4 }), 4);
  assert.throws(() => resolveSceneStartTime({ requestedTime: -1, previousTime: 22.25, fallbackTime: 12 }), /non-negative finite/);
});

test('completed Manim timeline is recognized even when the learner clock has not reached the manifest endpoint', async () => {
  const { hasTimelineFinished } = await import('./playback-contract.js');
  const timeline = {
    isFinished: () => true,
    getCurrentTime: () => 51.5,
    getDuration: () => 51.5,
  };
  assert.equal(hasTimelineFinished(timeline), true);
});

test('running Manim timeline is not considered complete merely because it is close to the endpoint', async () => {
  const { hasTimelineFinished } = await import('./playback-contract.js');
  const timeline = {
    isFinished: () => false,
    getCurrentTime: () => 51.49,
    getDuration: () => 51.5,
  };
  assert.equal(hasTimelineFinished(timeline), false);
});

test('timeline completion fallback uses its recorded duration when isFinished is unavailable', async () => {
  const { hasTimelineFinished } = await import('./playback-contract.js');
  assert.equal(hasTimelineFinished({ getCurrentTime: () => 51.5, getDuration: () => 51.5 }), true);
  assert.equal(hasTimelineFinished({ getCurrentTime: () => 51.49, getDuration: () => 51.5 }), false);
});

test('developer preview Play after completion rebuilds the scene before replaying', () => {
  const toggle = devExport.slice(devExport.indexOf('async function togglePreview'), devExport.indexOf('async function restartPreview'));
  assert.match(toggle, /await restartPreview\(\)/,
    'the Play preview button must use the same fresh-scene reset as Restart preview');
  assert.doesNotMatch(toggle, /player\.seek\(0\)/,
    'replaying a completed preview must not seek the already-mutated scene');
  assert.match(toggle, /mountedScene\.player\.play\(\)/,
    'playback must begin on the newly mounted scene');
});


test('learner Play repairs a scene that has already played but is sitting at time zero', () => {
  const playback = app.slice(app.indexOf('async function playLesson'), app.indexOf('function matrixRank2'));
  assert.match(playback, /manimSceneHasPlayed\s*&&\s*lessonTime\s*<=\s*0/,
    'a player manually returned to zero must be rebuilt before playback resumes');
  assert.match(playback, /await setLessonTime\(0,\s*\{\s*forceFreshScene:\s*true\s*\}\)/,
    'the reset must be explicit even if the timeline already reports time zero');
});

test('learner play toggle trusts the Player playback state instead of a stale sampled flag', () => {
  const toggle = app.slice(app.indexOf('function toggleLessonPlayback'), app.indexOf('async function playLesson'));
  const bindings = app.slice(app.indexOf('function bindLessonControls'), app.indexOf('async function initialize'));
  assert.match(toggle, /manimRenderer\?\.player\?\.isPlaying/,
    'the actual Player state must decide whether a click pauses or resumes');
  assert.match(bindings, /addEventListener\("click", toggleLessonPlayback\)/,
    'the learner control must share the authoritative playback toggle');
  assert.match(bindings, /toggleLessonPlayback\(\);/,
    'the keyboard playback shortcut must use the same state-aware toggle');
});

test('learner replay uses the Player timeline completion signal instead of the sampled UI clock alone', () => {
  const playback = app.slice(app.indexOf('async function playLesson'), app.indexOf('function matrixRank2'));
  const sync = app.slice(app.indexOf('function syncManimLessonUI'), app.indexOf('function advanceLessonFrame'));
  const controls = app.slice(app.indexOf('function updateLessonControls'), app.indexOf('function renderLessonScene'));
  assert.match(playback, /hasTimelineFinished\(manimRenderer\?\.player\?\.timeline\)/,
    'replay must detect completion from the Manim timeline even if the UI clock is fractionally behind');
  assert.match(sync, /if \(hasTimelineFinished\(player\.timeline\)\)/,
    'the UI clock must snap to the exact manifest endpoint when the Player reports completion');
  assert.match(controls, /hasTimelineFinished\(manimRenderer\?\.player\?\.timeline\)/,
    'the play control must say Play Again when the Player has completed');
});

test('video export always renders from a fresh canonical scene at time zero', () => {
  const exportRun = devExport.slice(devExport.indexOf('async function exportSelectedLesson'), devExport.indexOf('exportButton.addEventListener'));
  assert.match(exportRun, /const \[previewScene,[\s\S]*?ensureScene\(kind\)/,
    'the previous preview state must be captured before replacing it for export');
  assert.match(exportRun, /previousTime = previewScene\.player\.timeline\.getCurrentTime\(\)/,
    'export must remember the prior preview timestamp');
  assert.match(exportRun, /await ensureScene\(kind,\s*\{\s*force:\s*true,\s*initialTime:\s*0\s*\}\)/,
    'frame rendering must start from fresh canonical mobjects at time zero');
});
