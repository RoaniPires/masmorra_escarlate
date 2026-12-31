import { expect, test } from "vitest";
import { PLAYABLE_LIMIT } from "../formulas/arena";
import { createWorld } from "../world/world";
import { removeShotsSystem } from "./remove-shots";

function shotsAt(x: number, z: number) {
  const world = createWorld();
  world.add({ shot: true, position: { x, z } });
  removeShotsSystem(world);
  return world.with("shot").size;
}

test("a shot disappears when it hits the wall", () => {
  expect(shotsAt(PLAYABLE_LIMIT + 0.1, 0)).toBe(0);
  expect(shotsAt(0, -PLAYABLE_LIMIT - 0.1)).toBe(0);
});

test("inside the arena the shot goes on", () => {
  expect(shotsAt(PLAYABLE_LIMIT, 0)).toBe(1);
});

test("only shots disappear", () => {
  const world = createWorld();
  world.add({ chase: 2, radius: 0.4, position: { x: 999, z: 0 } });
  removeShotsSystem(world);
  expect(world.with("chase").size).toBe(1);
});

test("a boss bullet also disappears at the wall", () => {
  const world = createWorld();
  world.add({ bullet: true, position: { x: PLAYABLE_LIMIT + 0.1, z: 0 } });
  removeShotsSystem(world);
  expect(world.with("bullet").size).toBe(0);
});
