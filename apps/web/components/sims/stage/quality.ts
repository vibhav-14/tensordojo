/** What the stage gives up, in order, to keep the frame rate. */
export const QUALITY_LEVELS = [
  { maxDpr: 2, shadows: true },
  { maxDpr: 1, shadows: true },
  { maxDpr: 0.6, shadows: false },
] as const;

/** Frames per judgement: long enough to ride out one slow frame. */
const WINDOW = 45;
/** Under about 25 frames a second a level counts as too expensive. */
const SLOW_FRAME_SECONDS = 0.04;
/** Longer gaps are a paused sim or a hidden tab, not a slow frame. */
const GAP_SECONDS = 1;

/**
 * Watches frame times and steps the quality down while they stay slow. It never steps back up:
 * a level that was too slow once would only be again, and the picture would flicker between two.
 * A frame is drawn per sample, so samples that come slowly (slow motion) say nothing about it.
 */
export function createQualityGovernor(onLower: () => void) {
  let frames = 0;
  let total = 0;
  return (deltaSeconds: number, secondsPerSample: number) => {
    if (deltaSeconds > GAP_SECONDS || secondsPerSample >= SLOW_FRAME_SECONDS) return;
    frames += 1;
    total += deltaSeconds;
    if (frames < WINDOW) return;
    if (total / frames > SLOW_FRAME_SECONDS) onLower();
    frames = 0;
    total = 0;
  };
}
