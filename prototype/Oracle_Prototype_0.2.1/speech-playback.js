export function createSpeechPlaybackController(speechSynth, createUtterance, onStateChange = () => {}) {
  let activeUtterance = null;
  let activeKey = null;
  let paused = false;

  function notify(state, key = activeKey, error = undefined) {
    const update = { state, key };
    if (error !== undefined) update.error = error;
    onStateChange(update);
  }

  function clearActive() {
    activeUtterance = null;
    activeKey = null;
    paused = false;
  }

  function play({ key, text, voice, rate }) {
    if (!speechSynth || typeof createUtterance !== "function") return "unavailable";
    if (activeUtterance && paused && activeKey === key) {
      speechSynth.resume();
      paused = false;
      notify("speaking", activeKey);
      return "resumed";
    }
    if (activeUtterance && !paused && activeKey === key) return "already-speaking";

    if (activeUtterance) {
      clearActive();
      speechSynth.cancel();
    }

    const utterance = createUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    activeUtterance = utterance;
    activeKey = key;
    utterance.onend = () => {
      if (activeUtterance === utterance) {
        const completedKey = activeKey;
        clearActive();
        notify("idle", completedKey);
      }
    };
    utterance.onerror = event => {
      if (activeUtterance === utterance) {
        const failedKey = activeKey;
        clearActive();
        notify("error", failedKey, event.error);
      }
    };

    try {
      speechSynth.speak(utterance);
    } catch (error) {
      const failedKey = activeKey;
      clearActive();
      notify("error", failedKey, error instanceof Error ? error.message : String(error));
      return "error";
    }
    notify("speaking", activeKey);
    return "started";
  }

  function pause() {
    if (!activeUtterance || paused || !speechSynth) return false;
    speechSynth.pause();
    paused = true;
    notify("paused");
    return true;
  }

  function getState() {
    return {
      state: !activeUtterance ? "idle" : paused ? "paused" : "speaking",
      key: activeKey,
    };
  }

  return { play, pause, getState };
}
