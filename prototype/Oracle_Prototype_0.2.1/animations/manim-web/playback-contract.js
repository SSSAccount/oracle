/**
 * Resolve the start position for a freshly constructed Manim-Web scene.
 * An explicit request wins even when it is zero; otherwise preserve the
 * previous player position, then fall back to the application lesson clock.
 */
export function resolveSceneStartTime({ requestedTime, previousTime, fallbackTime }) {
  const startTime = requestedTime !== undefined
    ? requestedTime
    : Number.isFinite(previousTime) ? previousTime : fallbackTime;
  if (!Number.isFinite(startTime) || startTime < 0) {
    throw new RangeError('A Manim scene start time must be a non-negative finite number');
  }
  return startTime;
}

/**
 * Use the animation engine's completion state as the authoritative end signal.
 * The learner UI clock is sampled asynchronously and can lag the Player by a
 * fraction of a frame, so it must not decide whether replay resets are needed.
 */
export function hasTimelineFinished(timeline) {
  if (!timeline) return false;
  if (typeof timeline.isFinished === 'function') {
    return timeline.isFinished() === true;
  }
  const currentTime = timeline.getCurrentTime?.();
  const duration = timeline.getDuration?.();
  return Number.isFinite(currentTime) && Number.isFinite(duration) &&
    duration >= 0 && currentTime >= duration;
}
