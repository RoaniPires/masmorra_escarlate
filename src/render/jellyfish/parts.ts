import type { BufferGeometry, Vector3 } from "three";
import { mark } from "../creatures/sculpt";

/** Each part has a number, so that the graphics card knows how to move it. */
export const PART = { bell: 0, tentacle: 1, arm: 2, eye: 3, young: 4 };

/** Height of the middle of the bell. */
export const HEIGHT = 1.3;

/** Says how much each point follows the ripple, from 0 to 1, and when: "phase" sets each piece at its own time. */
export function ripple(geometry: BufferGeometry, phase: number, waveAt: (point: Vector3, index: number) => number): BufferGeometry {
  mark(geometry, "aWave", waveAt);
  return mark(geometry, "aSide", () => phase);
}
