const COLORS = Object.freeze({
  background: '#09090D',
  face: '#8F7180',
  edge: '#A99BA8',
  vertex: '#E4DFE5',
  accent: '#D7AFBF',
  accentStrong: '#F0C9D8',
  squareFace: '#71C6D6',
  squareRouteA: '#E7A8C7',
  squareRouteB: '#E7C46C',
  pentagonFace: '#D5A968',
  pentagonRoute: '#F0C98A',
});

const POINT_SCALE = 1.0;
const BASE_VERTEX_RADIUS = 0.095;
const FOCUSED_VERTEX_RADIUS = 0.12;
const ROOT_VERTEX_RADIUS = 0.16;
const FULL_MODEL_FILL = 0.44;
const CAMERA_VIEWS = Object.freeze({
  overview: { phi: 1.1, theta: -0.84 },
  network: { phi: 1.28, theta: -0.24 },
  final: { phi: 1.12, theta: -0.68 },
});
const ASSOCIATIVITY_COMPLETE_VIEW = Object.freeze({
  ...CAMERA_VIEWS.overview,
  distance: 9.6,
});

function coordinateCenter(model) {
  return [0, 1, 2].map((axis) => {
    const values = model.vertices.map((vertex) => vertex.affine_3d_coordinates[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
}

function pointFor(vertex, center) {
  return vertex.affine_3d_coordinates.map((coordinate, axis) =>
    (coordinate - center[axis]) * POINT_SCALE,
  );
}

function makeGeometry(ManimWeb, model) {
  const center = coordinateCenter(model);
  const points = new Map(model.vertices.map((vertex) => [vertex.id, pointFor(vertex, center)]));
  const vertices = new Map(model.vertices.map((vertex) => [
    vertex.id,
    new ManimWeb.Dot3D({
      point: points.get(vertex.id),
      radius: BASE_VERTEX_RADIUS,
      color: COLORS.vertex,
      glow: false,
      resolution: 20,
    }),
  ]));
  const edges = new Map(model.edges.map((edge) => [
    edge.id,
    new ManimWeb.TubeFromPoints({
      points: [points.get(edge.source), points.get(edge.target)],
      radius: 0.024,
      color: COLORS.edge,
      opacity: 0.96,
      tubularSegments: 8,
      radialSegments: 6,
      capped: true,
    }),
  ]));
  const facets = new Map(model.facets.map((facet) => [
    facet.id,
    new ManimWeb.Polygon({
      vertices: facet.boundary.map((vertexId) => points.get(vertexId)),
      color: COLORS.face,
      fillOpacity: 0.19,
      strokeWidth: 1.8,
    }),
  ]));
  const hull = new ManimWeb.ConvexHull3D({
    points: [...points.values()],
    color: COLORS.face,
    opacity: 0.17,
    wireframe: false,
  });
  return { points, vertices, edges, facets, hull, model };
}

/**
 * Direction from the solid's centre through a facet centre, expressed as
 * Manim-Web's spherical camera angles. This makes a face-view intentional:
 * the camera looks along that facet's outward normal.
 */
export function facetFacingView(model, facetId) {
  const facet = model.facets.find((item) => item.id === facetId);
  if (!facet) throw new Error(`Unknown K₅ facet: ${facetId}`);

  const vertexById = new Map(model.vertices.map((vertex) => [vertex.id, vertex]));
  const points = facet.boundary.map((id) => vertexById.get(id)?.affine_3d_coordinates);
  if (points.some((point) => !point) || points.length < 3) {
    throw new Error(`Facet ${facetId} has an incomplete boundary`);
  }

  const subtract = (a, b) => a.map((value, index) => value - b[index]);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
  const norm = (a) => Math.hypot(...a);
  const center = coordinateCenter(model);
  const facetCenter = [0, 1, 2].map((axis) =>
    points.reduce((sum, point) => sum + point[axis], 0) / points.length,
  );

  let normal = cross(subtract(points[1], points[0]), subtract(points[2], points[0]));
  const normalLength = norm(normal);
  if (normalLength < 1e-9) throw new Error(`Facet ${facetId} has a degenerate boundary`);
  normal = normal.map((value) => value / normalLength);
  if (dot(normal, subtract(facetCenter, center)) < 0) {
    normal = normal.map((value) => -value);
  }

  return {
    phi: Math.acos(Math.max(-1, Math.min(1, normal[2]))),
    theta: Math.atan2(normal[1], normal[0]),
  };
}

export function facetBoundaryEdgeIds(model, facetId) {
  const facet = model.facets.find((item) => item.id === facetId);
  if (!facet) throw new Error(`Unknown K₅ facet: ${facetId}`);
  return facet.boundary.map((source, index) => {
    const target = facet.boundary[(index + 1) % facet.boundary.length];
    const edge = model.edges.find((item) =>
      item.source === source && item.target === target ||
      item.source === target && item.target === source,
    );
    if (!edge) throw new Error(`Facet ${facetId} is missing boundary edge ${source}–${target}`);
    return edge.id;
  });
}

export function edgeIdsForVertexPath(model, vertexPath) {
  if (!Array.isArray(vertexPath) || vertexPath.length < 2) {
    throw new Error('A K₅ rewrite path must contain at least two vertices');
  }

  return vertexPath.slice(1).map((target, index) => {
    const source = vertexPath[index];
    const edge = model.edges.find((item) =>
      item.source === source && item.target === target ||
      item.source === target && item.target === source,
    );
    if (!edge) throw new Error(`K₅ path is missing the edge ${source}–${target}`);
    return edge.id;
  });
}

export function cameraInspectionView(view, thetaOffset, phiOffset = 0) {
  if (!view || !Number.isFinite(view.phi) || !Number.isFinite(view.theta) ||
      !Number.isFinite(thetaOffset) || !Number.isFinite(phiOffset)) {
    throw new Error('A camera inspection view requires finite spherical angles and offsets');
  }
  return {
    ...view,
    phi: Math.max(0.8, Math.min(2.1, view.phi + phiOffset)),
    theta: view.theta + thetaOffset,
  };
}

function cameraMove(ManimWeb, player, view, duration, target = [0, 0, 0]) {
  return new ManimWeb.CameraFocus(player.scene, target, {
    ...(Array.isArray(target) ? {} : { fill: FULL_MODEL_FILL }),
    ...view,
    duration,
  });
}

function connectingEdgeFor(vertexId, knownVertices, pendingEdges, model) {
  return model.edges.find((edge) => {
    if (!pendingEdges.has(edge.id)) return false;
    return (edge.source === vertexId && knownVertices.has(edge.target)) ||
      (edge.target === vertexId && knownVertices.has(edge.source));
  });
}

async function revealNewVertices(ManimWeb, scene, geometry, step, knownVertices, totalDuration) {
  const pendingEdges = new Set(step.edges);
  const edgeDuration = totalDuration / step.vertices.length;
  for (const vertexId of step.vertices) {
    const edge = connectingEdgeFor(vertexId, knownVertices, pendingEdges, geometry.model);
    if (!edge) throw new Error(`No introduction edge connects ${vertexId} to an earlier K₅ vertex`);
    await scene.play(
      new ManimWeb.GrowAlongPath3D(geometry.edges.get(edge.id), { duration: edgeDuration }),
      new ManimWeb.GrowFromCenter(geometry.vertices.get(vertexId), { duration: edgeDuration * 0.62 }),
    );
    knownVertices.add(vertexId);
    pendingEdges.delete(edge.id);
  }
  if (pendingEdges.size) throw new Error(`Unexpected non-tree edges in vertex-introduction stage: ${[...pendingEdges].join(', ')}`);
  return totalDuration;
}

async function revealEdges(ManimWeb, scene, geometry, edgeIds, totalDuration) {
  const duration = totalDuration / edgeIds.length;
  for (const edgeId of edgeIds) {
    await scene.play(new ManimWeb.GrowAlongPath3D(geometry.edges.get(edgeId), { duration }));
  }
  return totalDuration;
}

async function revealFacets(ManimWeb, scene, geometry, facetIds, totalDuration) {
  const duration = totalDuration / facetIds.length;
  for (const facetId of facetIds) {
    await scene.play(new ManimWeb.Create(geometry.facets.get(facetId), { duration }));
  }
  return totalDuration;
}

function stageSeconds(step) {
  return step.hold_ms / 1000;
}

async function showStageCaption(scene, card, step) {
  const animation = card.show({
    title: step.video_title,
    body: step.video_caption,
  }, { reveal: 'all' });
  const duration = animation.duration;
  await scene.play(animation);
  return duration;
}

function remainingStageTime(step, elapsed) {
  const remaining = stageSeconds(step) - elapsed;
  if (remaining < -0.001) throw new Error(`The animation sequence overruns lesson stage ${step.id}`);
  return Math.max(0, remaining);
}

async function waitForStageEnd(scene, step, elapsedSeconds) {
  const remaining = remainingStageTime(step, elapsedSeconds);
  if (remaining > 0.001) await scene.wait(remaining);
}

async function highlightFacet(scene, geometry, facetId, faceColor, edgeColor, duration) {
  const facet = geometry.model.facets.find((item) => item.id === facetId);
  const edgeIds = facetBoundaryEdgeIds(geometry.model, facetId);
  const pulseDuration = duration * 0.36;
  const restoreDuration = duration - pulseDuration;
  await scene.play(
    geometry.facets.get(facetId).animate.setColor(faceColor).withDuration(pulseDuration),
    ...edgeIds.map((id) => geometry.edges.get(id).animate.setColor(edgeColor).withDuration(pulseDuration)),
    ...facet.boundary.map((id) =>
      geometry.vertices.get(id).animate.setColor(COLORS.accentStrong)
        .setRadius(FOCUSED_VERTEX_RADIUS).withDuration(pulseDuration),
    ),
  );
  await scene.play(...facet.boundary.map((id) => {
    const isRoot = id === geometry.rootVertexId;
    return geometry.vertices.get(id).animate
      .setColor(isRoot ? COLORS.accentStrong : COLORS.vertex)
      .setRadius(isRoot ? ROOT_VERTEX_RADIUS : BASE_VERTEX_RADIUS)
      .withDuration(restoreDuration);
  }));
}

async function traceSquareRoutes(ManimWeb, scene, geometry, duration) {
  const routeSpecs = [
    { vertices: ['v01', 'v02', 'v07'], color: COLORS.squareRouteA },
    { vertices: ['v01', 'v06', 'v07'], color: COLORS.squareRouteB },
  ];
  const routes = routeSpecs.map(({ vertices, color }) => ({
    vertices,
    edgeIds: edgeIdsForVertexPath(geometry.model, vertices),
    color,
    marker: new ManimWeb.Dot3D({
      point: geometry.points.get(vertices[0]),
      radius: 0.072,
      color,
      glow: false,
      resolution: 22,
    }),
  }));

  // GrowFromCenter introduces each route marker at the square stage's start;
  // do not scene.add() it earlier or it leaks into the opening construction.
  const markerRevealDuration = duration * 0.12;
  await scene.play(...routes.map(({ marker }) =>
    new ManimWeb.GrowFromCenter(marker, { duration: markerRevealDuration }),
  ));

  const segmentDuration = (duration - markerRevealDuration) / 2;
  for (let index = 0; index < 2; index += 1) {
    await scene.play(...routes.flatMap((route) => [
      route.marker.animate.moveTo(geometry.points.get(route.vertices[index + 1])).withDuration(segmentDuration),
      geometry.edges.get(route.edgeIds[index]).animate.setColor(route.color).withDuration(segmentDuration),
    ]));
  }
  return routes.map(({ marker }) => marker);
}

async function tracePentagonCycle(ManimWeb, scene, geometry, facetId, duration) {
  const facet = geometry.model.facets.find((item) => item.id === facetId);
  const edgeIds = facetBoundaryEdgeIds(geometry.model, facetId);
  const marker = new ManimWeb.Dot3D({
    point: geometry.points.get(facet.boundary[0]),
    radius: 0.072,
    color: COLORS.accentStrong,
    glow: false,
    resolution: 22,
  });
  const revealDuration = duration * 0.08;
  const fadeDuration = duration * 0.1;
  const segmentDuration = (duration - revealDuration - fadeDuration) / facet.boundary.length;
  await scene.play(new ManimWeb.GrowFromCenter(marker, { duration: revealDuration }));

  for (let index = 0; index < facet.boundary.length; index += 1) {
    const nextVertex = facet.boundary[(index + 1) % facet.boundary.length];
    await scene.play(
      marker.animate.moveTo(geometry.points.get(nextVertex)).withDuration(segmentDuration),
      geometry.edges.get(edgeIds[index]).animate.setColor(COLORS.pentagonRoute).withDuration(segmentDuration),
    );
  }
  await scene.play(new ManimWeb.FadeOut(marker, { duration: fadeDuration }));
  return null;
}

async function buildConstruction(ManimWeb, player, scene, geometry, lesson) {
  const [opening, first, second, third, completeEdges, quadrilaterals, pentagons, solid, final] = lesson.steps;
  const card = new ManimWeb.CaptionCard({
    scene: player.scene,
    corner: 'top-left',
    maxWidth: 4.2,
    backing: 'none',
    titleSize: 18,
    bodySize: 12,
  });
  const knownVertices = new Set([lesson.root_vertex]);
  const root = geometry.vertices.get(lesson.root_vertex);

  let elapsed = await showStageCaption(scene, card, opening);
  const openingDuration = Math.min(stageSeconds(opening) * 0.42, remainingStageTime(opening, elapsed) * 0.72);
  await scene.play(
    new ManimWeb.GrowFromCenter(root, { duration: openingDuration }),
    cameraMove(ManimWeb, player, CAMERA_VIEWS.overview, openingDuration, geometry.hull),
  );
  elapsed += openingDuration;
  await waitForStageEnd(scene, opening, elapsed);

  const introductionStages = [
    { step: first, view: cameraInspectionView(CAMERA_VIEWS.overview, 0.28, 0.06) },
    { step: second, view: null },
    { step: third, view: cameraInspectionView(CAMERA_VIEWS.network, 0.32, -0.1) },
  ];
  for (const { step, view } of introductionStages) {
    elapsed = await showStageCaption(scene, card, step);
    const available = remainingStageTime(step, elapsed);
    const edgeBudget = available * (view ? 0.68 : 0.82);
    const cameraDuration = view ? available * 0.18 : 0;
    await revealNewVertices(ManimWeb, scene, geometry, step, knownVertices, edgeBudget);
    elapsed += edgeBudget;
    if (view) {
      await scene.play(cameraMove(ManimWeb, player, view, cameraDuration, geometry.hull));
      elapsed += cameraDuration;
    }
    await waitForStageEnd(scene, step, elapsed);
  }

  elapsed = await showStageCaption(scene, card, completeEdges);
  const edgeAvailable = remainingStageTime(completeEdges, elapsed);
  const edgeBudget = edgeAvailable * 0.68;
  await revealEdges(ManimWeb, scene, geometry, completeEdges.edges, edgeBudget);
  elapsed += edgeBudget;
  const networkOrbitDuration = edgeAvailable * 0.18;
  await scene.play(cameraMove(
    ManimWeb, player, cameraInspectionView(CAMERA_VIEWS.network, 0.36, 0.07),
    networkOrbitDuration, geometry.hull,
  ));
  elapsed += networkOrbitDuration;
  await waitForStageEnd(scene, completeEdges, elapsed);

  elapsed = await showStageCaption(scene, card, quadrilaterals);
  const squareAvailable = remainingStageTime(quadrilaterals, elapsed);
  const squareFacetBudget = squareAvailable * 0.17;
  await revealFacets(ManimWeb, scene, geometry, quadrilaterals.facets, squareFacetBudget);
  elapsed += squareFacetBudget;

  const squareView = facetFacingView(geometry.model, 'f01');
  const squareCameraDuration = squareAvailable * 0.16;
  await scene.play(cameraMove(ManimWeb, player, squareView, squareCameraDuration, geometry.hull));
  elapsed += squareCameraDuration;
  const squareInspectionDuration = squareAvailable * 0.1;
  await scene.play(cameraMove(
    ManimWeb, player, cameraInspectionView(squareView, 0.52, -0.16),
    squareInspectionDuration, geometry.hull,
  ));
  elapsed += squareInspectionDuration;

  const squareHighlightDuration = squareAvailable * 0.14;
  await highlightFacet(scene, geometry, 'f01', COLORS.squareFace, COLORS.accent, squareHighlightDuration);
  elapsed += squareHighlightDuration;

  const squareRoutesDuration = squareAvailable * 0.3;
  const squareMarkers = await traceSquareRoutes(ManimWeb, scene, geometry, squareRoutesDuration);
  elapsed += squareRoutesDuration;

  const squareMarkerFadeDuration = Math.min(0.32, squareAvailable * 0.06);
  await scene.play(...squareMarkers.map((marker) =>
    new ManimWeb.FadeOut(marker, { duration: squareMarkerFadeDuration }),
  ));
  elapsed += squareMarkerFadeDuration;
  await waitForStageEnd(scene, quadrilaterals, elapsed);

  elapsed = await showStageCaption(scene, card, pentagons);
  const pentagonAvailable = remainingStageTime(pentagons, elapsed);
  const pentagonFacetBudget = pentagonAvailable * 0.15;
  await revealFacets(ManimWeb, scene, geometry, pentagons.facets, pentagonFacetBudget);
  elapsed += pentagonFacetBudget;

  const pentagonView = facetFacingView(geometry.model, 'f04');
  const pentagonCameraDuration = pentagonAvailable * 0.17;
  await scene.play(cameraMove(ManimWeb, player, pentagonView, pentagonCameraDuration, geometry.hull));
  elapsed += pentagonCameraDuration;
  const pentagonInspectionDuration = pentagonAvailable * 0.12;
  await scene.play(cameraMove(
    ManimWeb, player, cameraInspectionView(pentagonView, 0.58, 0.14),
    pentagonInspectionDuration, geometry.hull,
  ));
  elapsed += pentagonInspectionDuration;

  const pentagonHighlightDuration = pentagonAvailable * 0.12;
  await highlightFacet(scene, geometry, 'f04', COLORS.pentagonFace, COLORS.pentagonRoute, pentagonHighlightDuration);
  elapsed += pentagonHighlightDuration;

  const cycleDuration = pentagonAvailable * 0.37;
  await tracePentagonCycle(ManimWeb, scene, geometry, 'f04', cycleDuration);
  elapsed += cycleDuration;
  await waitForStageEnd(scene, pentagons, elapsed);

  elapsed = await showStageCaption(scene, card, solid);
  const solidAvailable = remainingStageTime(solid, elapsed);
  const hullDuration = solidAvailable * 0.58;
  await scene.play(
    new ManimWeb.Create3D(geometry.hull, { duration: hullDuration }),
    cameraMove(ManimWeb, player, CAMERA_VIEWS.final, hullDuration, geometry.hull),
  );
  elapsed += hullDuration;
  await waitForStageEnd(scene, solid, elapsed);

  elapsed = await showStageCaption(scene, card, final);
  const finalOrbitDuration = remainingStageTime(final, elapsed) * 0.48;
  if (finalOrbitDuration > 0.05) {
    await scene.play(cameraMove(
      ManimWeb, player, cameraInspectionView(CAMERA_VIEWS.final, 0.64, 0.11),
      finalOrbitDuration, geometry.hull,
    ));
    elapsed += finalOrbitDuration;
  }
  await waitForStageEnd(scene, final, elapsed);
}

async function buildAssociativity(ManimWeb, player, scene, geometry, lesson) {
  const [wholeObject, edgeFocus, sourceFocus, transition, targetFocus] = lesson.steps;
  const wholeDuration = stageSeconds(wholeObject);
  const hullDuration = wholeDuration * 0.54;
  await scene.play(
    new ManimWeb.Create3D(geometry.hull, { duration: hullDuration }),
    cameraMove(ManimWeb, player, ASSOCIATIVITY_COMPLETE_VIEW, hullDuration),
  );
  const vertexDuration = wholeDuration * 0.16;
  await scene.play(...[...geometry.vertices.values()].map((vertex) =>
    new ManimWeb.GrowFromCenter(vertex, { duration: vertexDuration }),
  ));
  const edgeDuration = wholeDuration * 0.29;
  await scene.play(...[...geometry.edges.values()].map((edge) =>
    new ManimWeb.GrowAlongPath3D(edge, { duration: edgeDuration }),
  ));
  await waitForStageEnd(scene, wholeObject, hullDuration + vertexDuration + edgeDuration);

  const edge = geometry.edges.get(lesson.edge_id);
  const source = geometry.vertices.get(lesson.source_vertex);
  const target = geometry.vertices.get(lesson.target_vertex);
  const sourcePoint = geometry.points.get(lesson.source_vertex);
  const targetPoint = geometry.points.get(lesson.target_vertex);
  const marker = new ManimWeb.Dot3D({
    point: sourcePoint,
    radius: 0.074,
    color: COLORS.accentStrong,
    glow: false,
    resolution: 18,
  });

  const edgeFocusDuration = stageSeconds(edgeFocus);
  await scene.play(
    new ManimWeb.GrowFromCenter(marker, { duration: edgeFocusDuration * 0.32 }),
    edge.animate.setColor(COLORS.accent).withDuration(edgeFocusDuration),
    source.animate.setColor(COLORS.accentStrong).setRadius(0.14).withDuration(edgeFocusDuration),
    target.animate.setColor(COLORS.accentStrong).setRadius(0.14).withDuration(edgeFocusDuration),
    cameraMove(ManimWeb, player, { phi: 1.02, theta: -0.48, distance: 8.4 }, edgeFocusDuration),
  );

  const sourceFocusDuration = stageSeconds(sourceFocus);
  await scene.play(
    source.animate.setRadius(0.17).withDuration(sourceFocusDuration),
    cameraMove(ManimWeb, player, { phi: 1.04, theta: -0.78, distance: 8.1 }, sourceFocusDuration),
  );
  await scene.play(marker.animate.moveTo(targetPoint).withDuration(stageSeconds(transition)));

  const targetFocusDuration = stageSeconds(targetFocus);
  const focusMoveDuration = targetFocusDuration * 0.72;
  await scene.play(
    target.animate.setRadius(FOCUSED_VERTEX_RADIUS).withDuration(focusMoveDuration),
    cameraMove(ManimWeb, player, { phi: 1.02, theta: 1.45, distance: 8.1 }, focusMoveDuration),
  );
  const cleanupDuration = Math.min(0.45, targetFocusDuration * 0.18);
  await scene.play(
    source.animate.setColor(COLORS.vertex).setRadius(BASE_VERTEX_RADIUS).withDuration(cleanupDuration),
    target.animate.setColor(COLORS.vertex).setRadius(BASE_VERTEX_RADIUS).withDuration(cleanupDuration),
    new ManimWeb.FadeOut(marker, { duration: cleanupDuration }),
  );
  await waitForStageEnd(scene, targetFocus, focusMoveDuration + cleanupDuration);
}

export async function mountK5Manim(container, model, lesson, { maxPixelRatio = 1.5, initialTime = 0 } = {}) {
  if (!Number.isFinite(initialTime) || initialTime < 0 || initialTime > lesson.duration_ms / 1000) {
    throw new RangeError('A Manim-Web scene initialTime must fall within the lesson duration');
  }
  const renderPixelRatioCap = Number.isFinite(maxPixelRatio)
    ? Math.max(1, Math.min(1.5, maxPixelRatio))
    : 1.5;
  const moduleUrl = new URL('/node_modules/manim-web/dist/manim-web.browser.js', window.location.origin);
  const ManimWeb = await import(moduleUrl.href);
  const geometry = makeGeometry(ManimWeb, model);
  geometry.rootVertexId = lesson.kind === 'construction' ? lesson.root_vertex : null;
  if (geometry.rootVertexId) {
    geometry.vertices.get(geometry.rootVertexId).setColor(COLORS.accentStrong).setRadius(ROOT_VERTEX_RADIUS);
  }

  const player = new ManimWeb.Player(container, {
    threeD: true,
    enableOrbitControls: true,
    targetFps: 30,
    phi: 1.1,
    theta: -0.84,
    distance: 10.1,
    fov: 36,
    backgroundColor: COLORS.background,
    autoPlay: false,
    autoHideMs: 0,
    allowFullscreen: false,
    allowExport: false,
    antialias: true,
  });

  // Player.scene.renderer exposes the underlying WebGLRenderer. Apply the
  // intended high-DPI cap here instead of passing pixelRatio through Player's
  // SceneOptions, where it is not a declared Scene option.
  const webglRenderer = player.scene?.renderer?.getThreeRenderer?.();
  const applyPixelRatioCap = () => {
    if (!webglRenderer) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, renderPixelRatioCap);
    if (Math.abs(webglRenderer.getPixelRatio() - pixelRatio) > 0.001) {
      webglRenderer.setPixelRatio(pixelRatio);
    }
  };
  let pixelRatioRaf = 0;
  const pixelRatioObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
      if (pixelRatioRaf) return;
      pixelRatioRaf = requestAnimationFrame(() => {
        pixelRatioRaf = 0;
        applyPixelRatioCap();
      });
    })
    : null;
  pixelRatioObserver?.observe(container);
  applyPixelRatioCap();

  const canvas = container.querySelector('canvas');
  const stopCanvasPlaybackToggle = (event) => event.stopPropagation();
  canvas?.addEventListener('click', stopCanvasPlaybackToggle);

  try {
    await player.sequence(async (scene) => {
      if (lesson.kind === 'construction') {
        await buildConstruction(ManimWeb, player, scene, geometry, lesson);
      } else {
        await buildAssociativity(ManimWeb, player, scene, geometry, lesson);
      }
    });
    player.pause();
    player.seek(initialTime);
  } catch (error) {
    pixelRatioObserver?.disconnect();
    if (pixelRatioRaf) cancelAnimationFrame(pixelRatioRaf);
    canvas?.removeEventListener('click', stopCanvasPlaybackToggle);
    player.dispose();
    throw error;
  }

  return {
    player,
    selectVertex(vertexId) {
      for (const [id, vertex] of geometry.vertices) {
        const isRoot = lesson.kind === 'construction' && id === geometry.rootVertexId;
        const isSelected = id === vertexId;
        vertex.setColor(isSelected || isRoot ? COLORS.accentStrong : COLORS.vertex);
        vertex.setRadius(isRoot ? ROOT_VERTEX_RADIUS :
          (isSelected ? FOCUSED_VERTEX_RADIUS : BASE_VERTEX_RADIUS));
      }
      player.scene?.render?.();
    },
    dispose() {
      pixelRatioObserver?.disconnect();
      if (pixelRatioRaf) cancelAnimationFrame(pixelRatioRaf);
      canvas?.removeEventListener('click', stopCanvasPlaybackToggle);
      player.pause();
      player.dispose();
      container.replaceChildren();
    },
  };
}
