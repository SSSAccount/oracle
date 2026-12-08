const DEFAULT_DURATION_TOLERANCE_SECONDS = 0.05;

export function validateTimelineDuration(
  timelineDuration,
  declaredDurationMs,
  toleranceSeconds = DEFAULT_DURATION_TOLERANCE_SECONDS,
) {
  if (!Number.isFinite(timelineDuration) || timelineDuration <= 0) {
    throw new Error(`The recorded Manim-Web timeline has an invalid duration: ${timelineDuration}`);
  }
  if (!Number.isFinite(declaredDurationMs) || declaredDurationMs <= 0) {
    throw new Error(`The lesson manifest has an invalid duration_ms value: ${declaredDurationMs}`);
  }

  const declaredDuration = declaredDurationMs / 1000;
  if (Math.abs(timelineDuration - declaredDuration) > toleranceSeconds) {
    throw new Error(
      `The recorded animation is ${timelineDuration.toFixed(2)}s, but the lesson manifest declares ${declaredDuration.toFixed(2)}s. Export stopped rather than truncating or stretching the animation.`,
    );
  }
  return timelineDuration;
}
