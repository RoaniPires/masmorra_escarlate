import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { countVictorySystem } from "./count-victory";

interface Situation { spawned: number; bossAlive: boolean; playerAlive: boolean }

function setUp({ spawned, bossAlive, playerAlive }: Situation) {
  const world = createWorld();
  const clock = { seconds: 130, bosses: spawned, defeated: 0, nextBossAt: Infinity };
  world.add({ clock });
  if (bossAlive) world.add({ boss: { total: 10 } });
  if (playerAlive) world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const advance = () => countVictorySystem(world);
  const events = () => [...world.with("event")].map((e) => e.event.kind);
  return { clock, advance, events };
}

test("killing the boss counts the victory and announces it", () => {
  const { clock, advance, events } = setUp({ spawned: 1, bossAlive: false, playerAlive: true });
  advance();
  expect(clock.defeated).toBe(1);
  expect(events()).toEqual(["victory"]);
});

test("the run goes on, and the next boss comes 2 minutes later", () => {
  const { clock, advance } = setUp({ spawned: 1, bossAlive: false, playerAlive: true });
  advance();
  expect(clock.nextBossAt).toBe(250);
});

test("each boss counts only once", () => {
  const { clock, advance } = setUp({ spawned: 1, bossAlive: false, playerAlive: true });
  advance();
  advance();
  expect(clock.defeated).toBe(1);
});

test("not yet, with the boss alive", () => {
  const { clock, advance } = setUp({ spawned: 1, bossAlive: true, playerAlive: true });
  advance();
  expect(clock.defeated).toBe(0);
});

test("not yet, before the boss comes", () => {
  const { clock, advance } = setUp({ spawned: 0, bossAlive: false, playerAlive: true });
  advance();
  expect(clock.defeated).toBe(0);
});

test("dying together with the boss does not count", () => {
  const { clock, advance } = setUp({ spawned: 1, bossAlive: false, playerAlive: false });
  advance();
  expect(clock.defeated).toBe(0);
});
