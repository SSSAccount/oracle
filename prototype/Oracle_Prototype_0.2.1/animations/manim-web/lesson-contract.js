function requireArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value;
}

function requireTimeline(lesson) {
  const steps = requireArray(lesson.steps, 'Lesson steps');
  if (steps.length < 2) throw new Error('A lesson must contain at least two stages');
  let cursor = 0;
  for (const step of steps) {
    if (!step.id || !Number.isFinite(step.at_ms) || !Number.isFinite(step.hold_ms) || step.hold_ms <= 0 || step.at_ms !== cursor) {
      throw new Error('Lesson steps must form a contiguous, positive-duration timeline');
    }
    if (![step.label, step.title, step.description, step.expression].every((value) => typeof value === 'string' && value.trim())) {
      throw new Error(`Lesson step ${step.id} is missing its text content`);
    }
    cursor += step.hold_ms;
  }
  if (cursor !== lesson.duration_ms) throw new Error('Lesson timeline does not equal duration_ms');
}

export function validateK5Lesson(model, lesson) {
  if (!model || !lesson || lesson.schema_version !== 1 || lesson.model !== 'assets/k5.json') {
    throw new Error('Unsupported K5 model or lesson manifest');
  }
  for (const [key, expected] of Object.entries({ vertices: 14, edges: 21, facets: 9 })) {
    if (!Array.isArray(model[key]) || model[key].length !== expected) throw new Error(`Canonical K5 ${key} must contain ${expected} records`);
  }
  requireTimeline(lesson);

  const vertexById = new Map(model.vertices.map((item) => [item.id, item]));
  const edgeById = new Map(model.edges.map((item) => [item.id, item]));
  const facetById = new Map(model.facets.map((item) => [item.id, item]));
  if (lesson.kind !== 'construction') {
    const edge = edgeById.get(lesson.edge_id);
    if (!edge || edge.source !== lesson.source_vertex || edge.target !== lesson.target_vertex) {
      throw new Error('Associativity lesson edge and endpoints do not match canonical K5 data');
    }
    const parameter = lesson.parameter;
    if (!parameter || parameter.id !== 't' || parameter.minimum !== 0 || parameter.maximum !== 1 ||
        parameter.step_id !== 'local-rewrite') {
      throw new Error('Associativity lesson requires the normalized local transition parameter');
    }
    return true;
  }

  for (const step of lesson.steps) {
    if (typeof step.video_title !== 'string' || !step.video_title.trim() || step.video_title.length > 32 ||
        typeof step.video_caption !== 'string' || !step.video_caption.trim() || step.video_caption.length > 66) {
      throw new Error(`Lesson step ${step.id} requires a compact video title (1–32 characters) and video caption (1–66 characters)`);
    }
  }

  if (lesson.root_vertex !== lesson.steps[0].vertices[0] || lesson.steps[0].vertices.length !== 1 || lesson.steps[0].edges.length || lesson.steps[0].facets.length) {
    throw new Error('Construction must begin with exactly one root vertex and no edges or facets');
  }
  const knownVertices = new Set();
  const introducedEdges = new Set();
  const introducedFacets = new Set();
  for (const [index, step] of lesson.steps.entries()) {
    const vertices = requireArray(step.vertices, `Step ${step.id} vertices`);
    const edges = requireArray(step.edges, `Step ${step.id} edges`);
    const facets = requireArray(step.facets, `Step ${step.id} facets`);
    for (const edgeId of edges) {
      const edge = edgeById.get(edgeId);
      if (!edge || introducedEdges.has(edgeId) || (!knownVertices.has(edge.source) && !knownVertices.has(edge.target))) {
        throw new Error(`Invalid or disconnected edge introduction: ${edgeId}`);
      }
      introducedEdges.add(edgeId);
    }
    for (const vertexId of vertices) {
      if (!vertexById.has(vertexId) || knownVertices.has(vertexId)) throw new Error(`Invalid or repeated vertex introduction: ${vertexId}`);
      if (vertexId !== lesson.root_vertex) {
        const connected = edges.some((edgeId) => {
          const edge = edgeById.get(edgeId);
          return (edge.source === vertexId && knownVertices.has(edge.target)) ||
            (edge.target === vertexId && knownVertices.has(edge.source));
        });
        if (!connected) throw new Error(`New vertex ${vertexId} is not connected to an earlier vertex`);
      }
      knownVertices.add(vertexId);
    }
    for (const facetId of facets) {
      const facet = facetById.get(facetId);
      if (!facet || introducedFacets.has(facetId) || facet.boundary.some((id) => !knownVertices.has(id))) {
        throw new Error(`Invalid or premature facet introduction: ${facetId}`);
      }
      for (let i = 0; i < facet.boundary.length; i += 1) {
        const source = facet.boundary[i];
        const target = facet.boundary[(i + 1) % facet.boundary.length];
        const boundaryEdgeExists = model.edges.some((edge) => introducedEdges.has(edge.id) &&
          ((edge.source === source && edge.target === target) || (edge.source === target && edge.target === source)));
        if (!boundaryEdgeExists) throw new Error(`Facet ${facetId} is revealed before boundary edge ${source}–${target}`);
      }
      introducedFacets.add(facetId);
    }
    if (index === 0 && step.solid) throw new Error('The convex hull cannot be revealed before its construction');
  }
  if (knownVertices.size !== 14 || introducedEdges.size !== 21 || introducedFacets.size !== 9) {
    throw new Error('Construction must introduce all 14 vertices, 21 edges and 9 facets exactly once');
  }
  if (!lesson.steps.at(-2).solid || !lesson.steps.at(-1).solid) throw new Error('The final stages must reveal and hold the completed solid');
  return true;
}
