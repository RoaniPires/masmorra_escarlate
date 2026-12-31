/** An instant, in seconds, and the value wanted at it. */
export type Keyframe = readonly [time: number, value: number];

/** Value at instant t, passing smoothly from one keyframe to the next. */
export function interpolate(t: number, keyframes: readonly Keyframe[]): number {
  let previous: Keyframe | undefined;
  for (const keyframe of keyframes) {
    if (t < keyframe[0]) {
      if (!previous) return keyframe[1];
      const progress = (t - previous[0]) / (keyframe[0] - previous[0]);
      const smooth = progress * progress * (3 - 2 * progress);
      return previous[1] + (keyframe[1] - previous[1]) * smooth;
    }
    previous = keyframe;
  }
  return previous?.[1] ?? 0;
}
