import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { createPlayer } from "./player";

test("the player spawns standing still at the center of the arena", () => {
  const world = createWorld();
  createPlayer(world);

  const [player] = world.with("player", "position", "velocity", "appearance");
  expect(player?.position).toEqual({ x: 0, z: 0 });
  expect(player?.velocity).toEqual({ x: 0, z: 0 });
});

test("the arcanist shoots three times per second", () => {
  const world = createWorld();
  createPlayer(world);
  expect(world.with("weapon").first?.weapon.interval).toBeCloseTo(0.33);
});
