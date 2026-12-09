import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeK5Vertex, parseK5Parenthesization } from "../math-speech.js";
const data = JSON.parse(readFileSync(new URL("../assets/k5.json", import.meta.url), "utf8"));
test("all 14 canonical K5 vertices parse as ordered binary products", () => {
  assert.equal(data.vertices.length, 14);
  for (const vertex of data.vertices) assert.equal(parseK5Parenthesization(vertex.parenthesization).type, "product");
});
test("speech separates d and e and announces nested group boundaries", () => {
  const vertex = data.vertices.find(item => item.id === "v08");
  const speechText = describeK5Vertex(vertex, data.edges, { groupStyle: "groups", verbosity: "standard" });
  assert.match(speechText, /the letter D/);
  assert.match(speechText, /the letter E/);
  assert.match(speechText, /Begin group/);
  assert.match(speechText, /End group/);
  assert.doesNotMatch(speechText, /letter DE/i);
});
test("literal mode announces four opening and closing parentheses", () => {
  const vertex = data.vertices.find(item => item.id === "v08");
  const speechText = describeK5Vertex(vertex, data.edges, { groupStyle: "brackets", verbosity: "concise" });
  assert.equal((speechText.match(/open parenthesis/g) || []).length, 4);
  assert.equal((speechText.match(/close parenthesis/g) || []).length, 4);
});
test("verbosity levels change information density", () => {
  const vertex = data.vertices.find(item => item.id === "v08");
  const concise = describeK5Vertex(vertex, data.edges, { verbosity: "concise" });
  const standard = describeK5Vertex(vertex, data.edges, { verbosity: "standard" });
  const detailed = describeK5Vertex(vertex, data.edges, { verbosity: "detailed" });
  assert.ok(concise.length < standard.length);
  assert.ok(detailed.length > standard.length);
  assert.match(detailed, /Adjacent vertices by one rotation/);
});
test("malformed, duplicated and reordered inputs fail closed", () => {
  for (const source of ["(a(bc))", "((a(bc))(dd))", "((b(ac))(de))", "((a(bc))(de))trailing", "((a(bc))(de)"]) assert.throws(() => parseK5Parenthesization(source));
});
