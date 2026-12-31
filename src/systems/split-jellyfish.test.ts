import { expect, test } from "vitest";
import { JELLYFISH, jellyfishShape } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { splitJellyfishSystem } from "./split-jellyfish";

const frame = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0.5 });

function splitting(remaining: number) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ position: { x: 4, z: 0 }, radius: 0.8, jellyfish: { size: 0, strength: 9 }, mitosis: { remaining } });
  return world;
}

test("until the mitosis ends, there is still only one", () => {
  const world = splitting(JELLYFISH.mitosis);
  splitJellyfishSystem(world, frame(0.1));
  expect(world.with("jellyfish").size).toBe(1);
});

test("when the mitosis ends, it becomes two of the next size, one on each side", () => {
  const world = splitting(0.05);
  splitJellyfishSystem(world, frame(0.1));
  const daughters = [...world.with("jellyfish", "position", "chase")];
  expect(daughters).toHaveLength(2);
  expect(world.with("mitosis").size).toBe(0);
  for (const { jellyfish, position } of daughters) {
    expect(jellyfish.size).toBe(1);
    expect(Math.hypot(position.x - 4, position.z)).toBeCloseTo(JELLYFISH.daughterOffset * jellyfishShape(0).scale);
  }
  const [a, b] = daughters;
  expect(((a?.position.x ?? 0) + (b?.position.x ?? 0)) / 2).toBeCloseTo(4);
  expect(((a?.position.z ?? 0) + (b?.position.z ?? 0)) / 2).toBeCloseTo(0);
});
