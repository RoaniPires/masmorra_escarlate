import { expect, test } from "vitest";
import { PLAYABLE_LIMIT } from "../formulas/arena";
import { createWorld } from "../world/world";
import { keepInArenaSystem } from "./keep-in-arena";

function keep(x: number, z: number) {
  const world = createWorld();
  const position = { x, z };
  world.add({ position, player: { speed: 6 } });
  keepInArenaSystem(world);
  return position;
}

test("the player does not go through the walls", () => {
  expect(keep(999, -999)).toEqual({ x: PLAYABLE_LIMIT, z: -PLAYABLE_LIMIT });
});

test("inside the arena nothing changes", () => {
  expect(keep(2, 3)).toEqual({ x: 2, z: 3 });
});

test("enemies do not go through them either", () => {
  const world = createWorld();
  const position = { x: 999, z: 0 };
  world.add({ position, chase: 2, radius: 0.4 });
  keepInArenaSystem(world);
  expect(position.x).toBe(PLAYABLE_LIMIT);
});
