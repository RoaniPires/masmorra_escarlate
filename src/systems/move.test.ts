import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { moveSystem } from "./move";

function moveFor(frames: number, dt: number) {
  const world = createWorld();
  const position = { x: 0, z: 0 };
  world.add({ position, velocity: { x: 6, z: -3 } });
  for (let i = 0; i < frames; i++) {
    moveSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  }
  return position;
}

test("in half a second it moves half of the velocity", () => {
  expect(moveFor(1, 0.5)).toEqual({ x: 3, z: -1.5 });
});

test("it moves the same at 60 or 144 frames per second", () => {
  expect(moveFor(60, 1 / 60).x).toBeCloseTo(6);
  expect(moveFor(144, 1 / 144).x).toBeCloseTo(6);
});
