import type { Upgrade } from "../componentes/components";
import type { GameWorld } from "./world";

/** Direction asked for by the player, from -1 to 1 on each axis. */
export interface PlayerInput {
  x: number;
  z: number;
  /** Pause request for this frame: Esc toggles, losing focus pauses and tapping the screen resumes. */
  pause?: "toggle" | "pause" | "resume" | undefined;
}

/** What a system receives from outside on every frame. */
export interface Frame {
  /** Seconds since the last frame. */
  dt: number;
  input: PlayerInput;
  /** The upgrade the player has just chosen, if any. */
  choice?: Upgrade | undefined;
  /** A number from 0 to 1. Math.random in the game; a fixed value in tests. */
  random: () => number;
}

export type System = (world: GameWorld, frame: Frame) => void;
