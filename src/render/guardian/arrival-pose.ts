import { ARRIVAL_SECONDS } from "../../formulas/boss";
import { interpolate, type Keyframe } from "../keyframes";
import type { TentacleMotion } from "./tentacles";

/* The moments of the arrival, in seconds, and the pose at each one. */

/** Three blows from under the floor, each one cracking it more. */
export const BLOWS = [0.25, 0.6, 0.9] as const;
/** When the floor bursts open. */
export const BREAKOUT = 1.1;
/** The three pulls with which it drags itself out. */
export const PULLS = [2.4, 3.05, 3.65] as const;
/** When it roars. */
export const ROAR = 5.12;

/** When each tentacle comes out. Out of order, so that it does not look like choreography. */
const EXITS = [1.12, 1.5, 1.25, 1.78, 1.34, 1.98, 1.16, 1.64, 1.88, 1.42] as const;
const GROW_TIME = 0.26;
const PAUSE_TIME = 0.3;
const FALL_TIME = 0.34;

/** How much each tentacle has come out. */
const RAISES = EXITS.map((exit): Keyframe[] => [[exit, 0], [exit + GROW_TIME, 1.06], [exit + GROW_TIME + PAUSE_TIME, 1]]);
/** When each tentacle starts to fall, and when it hits the floor. */
const FALLS = EXITS.map((exit) => exit + GROW_TIME + PAUSE_TIME);
export const SLAMS: readonly number[] = FALLS.map((fall) => fall + FALL_TIME * 0.8);

const CRACK: Keyframe[] = [[0.2, 0], [0.26, 0.3], [0.55, 0.33], [0.61, 0.6], [0.85, 0.63], [0.91, 0.86], [BREAKOUT, 1]];
const HOLE: Keyframe[] = [[BREAKOUT, 0], [BREAKOUT + 0.1, 1.15], [BREAKOUT + 0.22, 1]];
const EMBERS: Keyframe[] = [[0.1, 0], [0.26, 1], [0.5, 0.5], [0.62, 1.4], [0.8, 0.8], [BREAKOUT, 3], [1.8, 1.3], [ROAR, 0.9], [ROAR + 0.1, 2.2], [ARRIVAL_SECONDS, 0.45]];
const DARKNESS: Keyframe[] = [[0, 0], [0.7, 1], [4.5, 1], [5.3, 0]];
const HEIGHT: Keyframe[] = [[2.35, -4], [2.72, -2.15], [2.98, -2.45], [3.36, -1], [3.6, -1.28], [4.02, 0.3], [4.32, 0]];
const LEAN: Keyframe[] = [[2.35, 0], [2.72, 0.17], [2.98, 0.1], [3.36, -0.2], [3.6, -0.11], [4.02, 0.1], [4.35, 0]];
const STRETCH: Keyframe[] = [[2.35, 1], [2.55, 1.13], [2.85, 0.92], [3.2, 1.13], [3.48, 0.92], [3.88, 1.15], [4.16, 0.86], [4.45, 1], [4.95, 1], [ROAR, 0.84], [ROAR + 0.12, 1.13], [ARRIVAL_SECONDS, 1]];
const EYELIDS: Keyframe[] = [[4.3, 0], [4.42, 0.16], [4.54, 0.03], [4.62, 1.2], [4.95, 1], [ROAR, 0.55], [ROAR + 0.1, 1.55], [ARRIVAL_SECONDS, 1]];
/** The eye looks for the player on one side and the other before staring. */
const GAZE: Keyframe[] = [[4.62, 0], [4.7, -1], [4.84, -1], [4.91, 1], [5.02, 1], [ROAR, 0]];
const GLOW: Keyframe[] = [[4.5, 0.2], [4.64, 2.2], [4.9, 1], [ROAR, 1], [ROAR + 0.1, 4], [ARRIVAL_SECONDS, 0.9]];

/** The pose of the Guardian at instant t of the arrival. */
export function poseAt(t: number) {
  return {
    crack: interpolate(t, CRACK),
    hole: interpolate(t, HOLE),
    embers: interpolate(t, EMBERS),
    darkness: interpolate(t, DARKNESS),
    height: interpolate(t, HEIGHT),
    lean: interpolate(t, LEAN),
    stretch: interpolate(t, STRETCH),
    eyelids: interpolate(t, EYELIDS),
    gaze: interpolate(t, GAZE),
    glow: interpolate(t, GLOW),
  };
}

/** Puts each tentacle at its moment: it comes out standing, hesitates and falls to the floor. */
export function poseTentacles(t: number, { raised, lying }: TentacleMotion): void {
  for (const [i, keyframes] of RAISES.entries()) raised.value[i] = interpolate(t, keyframes);
  // It falls speeding up.
  for (const [i, fall] of FALLS.entries()) lying.value[i] = Math.min(1, Math.max(0, (t - fall) / FALL_TIME)) ** 2;
}
