const EXPECTED_ATOMS = Object.freeze(["a", "b", "c", "d", "e"]);
/** Parse Oracle's narrow, fully-parenthesized K5 product syntax. */
export function parseK5Parenthesization(source) {
  if (typeof source !== "string" || source.length === 0 || source.length > 64) throw new TypeError("A non-empty K5 parenthesization string is required.");
  let index = 0;
  function parseExpression(depth) {
    if (depth > 8) throw new SyntaxError("K5 parenthesization is nested too deeply.");
    if (source[index] === "(") {
      index += 1;
      const left = parseExpression(depth + 1);
      const right = parseExpression(depth + 1);
      if (source[index] !== ")") throw new SyntaxError("Expected ')' at position " + index + ".");
      index += 1;
      return { type: "product", left, right };
    }
    const atom = source[index];
    if (!EXPECTED_ATOMS.includes(atom)) throw new SyntaxError("Expected one of a, b, c, d, e at position " + index + ".");
    index += 1;
    return { type: "atom", value: atom };
  }
  const tree = parseExpression(0);
  if (index !== source.length) throw new SyntaxError("Unexpected character at position " + index + ".");
  const atoms = [];
  (function collect(node) { if (node.type === "atom") atoms.push(node.value); else { collect(node.left); collect(node.right); } })(tree);
  if (atoms.length !== EXPECTED_ATOMS.length || atoms.some((atom, i) => atom !== EXPECTED_ATOMS[i])) {
    throw new SyntaxError("A K5 vertex must contain the ordered inputs a, b, c, d and e exactly once.");
  }
  return tree;
}
function speakAtom(node) { return "the letter " + node.value.toUpperCase(); }
function speakGrouped(node, verbosity) {
  if (node.type === "atom") return speakAtom(node);
  const left = speakGrouped(node.left, verbosity);
  const right = speakGrouped(node.right, verbosity);
  if (verbosity === "concise") return "group begins; first factor, " + left + "; second factor, " + right + "; group ends";
  if (verbosity === "detailed") return "Begin a grouped product. Its first factor is " + left + ". Its second factor is " + right + ". This closes the current group.";
  return "Begin group. First factor: " + left + ". Second factor: " + right + ". End group.";
}
function speakBrackets(node, verbosity) {
  if (node.type === "atom") return speakAtom(node);
  const left = speakBrackets(node.left, verbosity);
  const right = speakBrackets(node.right, verbosity);
  const pause = verbosity === "detailed" ? ". " : ", ";
  return "open parenthesis" + pause + left + pause + "product with" + pause + right + pause + "close parenthesis";
}
/** Generate deterministic K5 structural speech; the local OS/browser voice renders it. */
export function describeK5Vertex(vertex, edges = [], options = {}) {
  if (!vertex || typeof vertex.id !== "string" || typeof vertex.parenthesization !== "string") throw new TypeError("A K5 vertex with id and parenthesization is required.");
  const verbosity = ["concise", "standard", "detailed"].includes(options.verbosity) ? options.verbosity : "standard";
  const groupStyle = options.groupStyle === "brackets" ? "brackets" : "groups";
  const tree = parseK5Parenthesization(vertex.parenthesization);
  const expression = groupStyle === "brackets" ? speakBrackets(tree, verbosity) : speakGrouped(tree, verbosity);
  const opening = verbosity === "concise" ? vertex.id + ". " : "Vertex " + vertex.id + ". Fully parenthesized product. ";
  if (verbosity === "concise") return opening + expression + ".";
  const coordinates = Array.isArray(vertex.loday_coordinates) ? vertex.loday_coordinates.join(", ") : "not available";
  let result = opening + expression + ". Loday coordinates: " + coordinates + ".";
  if (verbosity === "detailed") {
    const neighbours = edges.filter(edge => edge.source === vertex.id || edge.target === vertex.id)
      .map(edge => edge.source === vertex.id ? edge.target : edge.source);
    result += neighbours.length ? " Adjacent vertices by one rotation: " + neighbours.join(", ") + "." : " No adjacent vertices are recorded.";
  }
  return result;
}
