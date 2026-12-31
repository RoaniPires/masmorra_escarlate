import type { Scene, Texture } from "three";
import { createDust } from "../dust";
import type { Burst } from "../shards";
import { createBody } from "./body";
import { createCrater } from "./crater";
import { createShockWave } from "./shock-wave";

/** What the Guardian causes around it. */
export interface Effects {
  release: (burst: Burst) => void;
  shake: (seconds: number) => void;
  /** From 0 (normal light) to 1 (arena in the gloom). */
  darken: (amount: number) => void;
}

export type Stage = ReturnType<typeof createStage>;

/** Everything the phases of the Guardian move. */
export function createStage(scene: Scene, environment: Texture, effects: Effects) {
  const body = createBody(scene, environment);
  const wave = createShockWave(scene);
  const crater = createCrater(scene);
  return { body, wave, crater, dust: createDust(scene), effects };
}

/** An instant of a phase: seconds since it started, length of this frame and seconds since the game started. */
export interface Moment {
  t: number;
  dt: number;
  now: number;
}
