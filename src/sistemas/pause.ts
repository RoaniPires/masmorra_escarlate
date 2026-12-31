import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Pauses and resumes the run as the input asks. The mark stays on the clock. */
export function pauseSystem(world: GameWorld, { input }: Frame): void {
  const [clock] = world.with("clock");
  if (!clock || !input.pause) return;
  const shouldPause = input.pause === "pause" || (input.pause === "toggle" && !clock.paused);
  if (shouldPause && !clock.paused) world.addComponent(clock, "paused", true);
  if (!shouldPause && clock.paused) world.removeComponent(clock, "paused");
}
