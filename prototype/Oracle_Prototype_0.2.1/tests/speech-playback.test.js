import test from "node:test";
import assert from "node:assert/strict";
import { createSpeechPlaybackController } from "../speech-playback.js";

function makeHarness() {
  const calls = [];
  const utterances = [];
  const states = [];
  const synth = {
    speak(utterance) { calls.push(["speak", utterance]); this.speaking = true; this.paused = false; },
    pause() { calls.push(["pause"]); this.paused = true; },
    resume() { calls.push(["resume"]); this.paused = false; },
    cancel() { calls.push(["cancel"]); this.speaking = false; this.paused = false; },
  };
  const controller = createSpeechPlaybackController(
    synth,
    text => { const utterance = { text }; utterances.push(utterance); return utterance; },
    state => states.push(state),
  );
  const voice = { name: "Local English", lang: "en-US", localService: true };
  return { calls, utterances, states, synth, controller, voice };
}

test("Play starts the selected vertex with the chosen local voice and rate", () => {
  const h = makeHarness();
  assert.equal(h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1.1 }), "started");
  assert.equal(h.utterances.length, 1);
  assert.equal(h.utterances[0].text, "Vertex v08");
  assert.equal(h.utterances[0].voice, h.voice);
  assert.equal(h.utterances[0].lang, "en-US");
  assert.equal(h.utterances[0].rate, 1.1);
  assert.deepEqual(h.controller.getState(), { state: "speaking", key: "v08" });
  assert.equal(h.calls.filter(([name]) => name === "speak").length, 1);
});

test("Pause suspends the current utterance and Play resumes that same utterance", () => {
  const h = makeHarness();
  h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 });
  assert.equal(h.controller.pause(), true);
  assert.deepEqual(h.controller.getState(), { state: "paused", key: "v08" });
  assert.equal(h.controller.play({ key: "v08", text: "new text is ignored on resume", voice: h.voice, rate: 1 }), "resumed");
  assert.deepEqual(h.controller.getState(), { state: "speaking", key: "v08" });
  assert.equal(h.utterances.length, 1);
  assert.equal(h.calls.filter(([name]) => name === "pause").length, 1);
  assert.equal(h.calls.filter(([name]) => name === "resume").length, 1);
  assert.equal(h.calls.filter(([name]) => name === "cancel").length, 0);
});

test("Play on a different vertex replaces a paused utterance", () => {
  const h = makeHarness();
  h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 });
  h.controller.pause();
  assert.equal(h.controller.play({ key: "v09", text: "Vertex v09", voice: h.voice, rate: 1 }), "started");
  assert.deepEqual(h.controller.getState(), { state: "speaking", key: "v09" });
  assert.equal(h.utterances.length, 2);
  assert.equal(h.calls.filter(([name]) => name === "cancel").length, 1);
  assert.equal(h.utterances[1].text, "Vertex v09");
});

test("completed speech returns to idle and can be played again", () => {
  const h = makeHarness();
  h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 });
  h.utterances[0].onend();
  assert.deepEqual(h.controller.getState(), { state: "idle", key: null });
  assert.equal(h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 }), "started");
  assert.equal(h.utterances.length, 2);
});

test("Pause has no effect while idle or already paused", () => {
  const h = makeHarness();
  assert.equal(h.controller.pause(), false);
  h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 });
  assert.equal(h.controller.pause(), true);
  assert.equal(h.controller.pause(), false);
  assert.equal(h.calls.filter(([name]) => name === "pause").length, 1);
});

test("an utterance error clears the playback state", () => {
  const h = makeHarness();
  h.controller.play({ key: "v08", text: "Vertex v08", voice: h.voice, rate: 1 });
  h.utterances[0].onerror({ error: "synthesis-failed" });
  assert.deepEqual(h.controller.getState(), { state: "idle", key: null });
  assert.equal(h.states.at(-1).state, "error");
  assert.equal(h.states.at(-1).error, "synthesis-failed");
});
