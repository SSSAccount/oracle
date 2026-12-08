import { mountK5Manim } from "../animations/manim-web/k5-renderer.js";
import { validateTimelineDuration } from "./export-contract.js";

const EXPORT_SETTINGS = Object.freeze({
  fps: 30,
  quality: 0.9,
  width: 1280,
  height: 800,
});

const $ = (selector) => document.querySelector(selector);
const sceneContainer = $("#scene");
const lessonSelect = $("#lesson-kind");
const formatSelect = $("#video-format");
const exportButton = $("#export-video");
const previewPlayButton = $("#preview-play");
const previewRestartButton = $("#preview-restart");
const previewState = $("#preview-state");
const progress = $("#export-progress");
const status = $("#status");

let modelPromise;
let manimWebPromise;
let mountedScene = null;
let mountedLessonKind = null;
let exporting = false;
let previewResetting = false;
let previewUiInterval = 0;

async function loadManimWeb() {
  if (!manimWebPromise) {
    const moduleUrl = new URL("/node_modules/manim-web/dist/manim-web.browser.js", window.location.origin);
    manimWebPromise = import(moduleUrl.href);
  }
  return manimWebPromise;
}

async function loadModel() {
  if (!modelPromise) {
    modelPromise = fetch("/assets/k5.json").then((response) => {
      if (!response.ok) throw new Error(`K₅ model request failed (${response.status})`);
      return response.json();
    });
  }
  return modelPromise;
}

async function loadLesson(kind) {
  const path = kind === "associativity"
    ? "/animations/k5-associativity/lesson.json"
    : "/animations/k5-construction.lesson.json";
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Lesson manifest request failed (${response.status})`);
  return response.json();
}

async function ensureScene(kind, { force = false, initialTime = 0 } = {}) {
  if (!force && mountedScene && mountedLessonKind === kind) return mountedScene;
  mountedScene?.dispose?.();
  mountedScene = null;
  mountedLessonKind = null;

  status.textContent = "Preparing the selected scene…";
  const [model, lesson] = await Promise.all([loadModel(), loadLesson(kind)]);
  // The developer preview is for inspecting motion, not pixel-perfect output.
  // Render it at 1x device pixels to reduce GPU work; export still requests
  // its explicit 1280×800 frame size from WebCodecsExporter below.
  const nextScene = await mountK5Manim(sceneContainer, model, lesson, {
    maxPixelRatio: 1,
    initialTime,
  });
  if (typeof nextScene.player?.timeline?.getDuration !== "function" ||
      typeof nextScene.player?.scene?.seek !== "function") {
    nextScene.dispose?.();
    throw new Error("This Manim-Web build does not expose the recorded player timeline API.");
  }
  mountedScene = nextScene;
  mountedLessonKind = kind;
  syncPreviewControls();
  return mountedScene;
}

function syncPreviewControls() {
  const player = mountedScene?.player;
  const playing = Boolean(player?.isPlaying);
  const currentTime = Number(player?.timeline?.getCurrentTime?.() || 0);
  const seconds = Math.max(0, Math.floor(currentTime));
  const timeLabel = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  previewPlayButton.disabled = !player || exporting || previewResetting;
  previewRestartButton.disabled = !player || exporting || previewResetting;
  previewPlayButton.textContent = playing ? "Pause preview" : "Play preview";
  previewPlayButton.setAttribute("aria-pressed", String(playing));
  previewState.textContent = `${playing ? "Playing" : "Paused"} · ${timeLabel}`;
  if (playing && !previewUiInterval) {
    previewUiInterval = window.setInterval(syncPreviewControls, 250);
  } else if (!playing && previewUiInterval) {
    window.clearInterval(previewUiInterval);
    previewUiInterval = 0;
  }
}

async function togglePreview() {
  if (!mountedScene || exporting || previewResetting) return;
  const player = mountedScene.player;
  if (player.isPlaying) {
    player.pause();
  } else {
    const duration = player.timeline.getDuration();
    if (player.timeline.getCurrentTime() >= duration - 0.02) {
      // Play-after-completion is also a replay. Do not bypass the fresh-scene
      // reset by seeking the same stateful mobjects back to zero.
      await restartPreview();
      if (!mountedScene || exporting || previewResetting) return;
    }
    mountedScene.player.play();
  }
  syncPreviewControls();
}

async function restartPreview() {
  if (!mountedScene || exporting || previewResetting) return;
  const kind = mountedLessonKind;
  previewResetting = true;
  syncPreviewControls();
  try {
    // Manim-Web mobjects are mutated by highlight animations. Reconstruct the
    // whole scene so replay starts from canonical geometry and base colours.
    await ensureScene(kind, { force: true, initialTime: 0 });
    status.textContent = 'Preview restarted from a fresh scene.';
  } catch (error) {
    status.textContent = `Unable to restart preview: ${error instanceof Error ? error.message : String(error)}`;
    console.error('Oracle Manim-Web preview restart failed.', error);
  } finally {
    previewResetting = false;
    syncPreviewControls();
  }
}

function outputFilename(kind, format) {
  const stem = kind === "associativity" ? "oracle-k5-e14" : "oracle-k5-construction";
  return `${stem}.${format}`;
}

async function exportSelectedLesson() {
  if (exporting || previewResetting) return;
  exporting = true;
  exportButton.disabled = true;
  lessonSelect.disabled = true;
  formatSelect.disabled = true;
  progress.value = 0;
  syncPreviewControls();

  const kind = lessonSelect.value;
  const format = formatSelect.value;
  let player = null;
  let previousTime = 0;
  let wasPlaying = false;

  try {
    const [previewScene, lesson, ManimWeb] = await Promise.all([
      ensureScene(kind),
      loadLesson(kind),
      loadManimWeb(),
    ]);
    previousTime = previewScene.player.timeline.getCurrentTime();
    wasPlaying = previewScene.player.isPlaying;
    previewScene.player.pause();

    // Export from canonical scene state, never from a preview that may already
    // have traversed and mutated its route/facet mobjects.
    const result = await ensureScene(kind, { force: true, initialTime: 0 });
    player = result.player;

    const duration = validateTimelineDuration(
      player.timeline.getDuration(),
      lesson.duration_ms,
    );
    if (typeof ManimWeb.WebCodecsExporter?.isSupported !== "function" ||
        !ManimWeb.WebCodecsExporter.isSupported()) {
      throw new Error("Frame-accurate export requires browser WebCodecs. This browser cannot provide it, so the harness stopped instead of creating a refresh-rate-dependent, shortened video.");
    }

    const filename = outputFilename(kind, format);
    const totalFrames = Math.ceil(duration * EXPORT_SETTINGS.fps);
    status.textContent = `Rendering ${filename}: ${duration.toFixed(2)}s · ${totalFrames} frames…`;
    const exporter = new ManimWeb.WebCodecsExporter(player.scene, {
      format,
      fps: EXPORT_SETTINGS.fps,
      bitrate: Math.round(EXPORT_SETTINGS.quality * 10_000_000),
      width: EXPORT_SETTINGS.width,
      height: EXPORT_SETTINGS.height,
      duration,
      includeAudio: false,
      onProgress(value) {
        const nextProgress = Math.max(0, Math.min(1, Number(value) || 0));
        if (Math.abs(nextProgress - progress.value) >= 0.005 || nextProgress === 1) {
          progress.value = nextProgress;
          status.textContent = `Rendering ${filename}: ${Math.round(nextProgress * 100)}%`;
        }
      },
    });
    const blob = await exporter.export();

    if (!(blob instanceof Blob) || blob.size === 0) {
      throw new Error("The frame-accurate renderer returned an empty video file.");
    }
    ManimWeb.downloadBlob(blob, filename);
    progress.value = 1;
    status.textContent = `Export complete: ${filename} · ${duration.toFixed(2)}s · ${totalFrames} frames · ${(blob.size / 1_048_576).toFixed(1)} MB. Preview restored to its previous position.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const hint = message.includes("requires browser WebCodecs")
      ? "Use a WebCodecs-capable browser."
      : "Try WebM if MP4 encoding is unavailable in this browser.";
    status.textContent = `Export failed: ${message}. ${hint}`;
    console.error("Oracle Manim-Web export failed.", error);
  } finally {
    if (player) {
      try {
        // Export walks the whole recorded timeline. Restore the old preview
        // position on fresh mobjects rather than seeking the export-mutated
        // scene backwards to its previous time.
        await ensureScene(kind, { force: true, initialTime: previousTime });
        if (wasPlaying) mountedScene.player.play();
      } catch (restoreError) {
        mountedScene?.player?.pause?.();
        console.error("Could not restore the Manim-Web preview scene.", restoreError);
        status.textContent += " Preview restoration failed; it has been paused.";
      }
    }
    exporting = false;
    exportButton.disabled = false;
    lessonSelect.disabled = false;
    formatSelect.disabled = false;
    syncPreviewControls();
  }
}

exportButton.addEventListener("click", exportSelectedLesson);
previewPlayButton.addEventListener("click", togglePreview);
previewRestartButton.addEventListener("click", restartPreview);
lessonSelect.addEventListener("change", async () => {
  if (exporting || previewResetting) return;
  try {
    await ensureScene(lessonSelect.value);
    status.textContent = "Scene ready. Preview is paused; start it separately or generate the video.";
  } catch (error) {
    status.textContent = `Unable to load scene: ${error instanceof Error ? error.message : String(error)}`;
    console.error("Oracle Manim-Web scene setup failed.", error);
  }
});

try {
  await ensureScene(lessonSelect.value);
  status.textContent = "Scene ready. Preview is paused; start it separately or generate the video.";
  syncPreviewControls();
} catch (error) {
  status.textContent = `Unable to load scene: ${error instanceof Error ? error.message : String(error)}`;
  exportButton.disabled = true;
  console.error("Oracle Manim-Web scene setup failed.", error);
}

window.addEventListener("pagehide", () => {
  if (previewUiInterval) window.clearInterval(previewUiInterval);
  previewUiInterval = 0;
  mountedScene?.dispose?.();
}, { once: true });
