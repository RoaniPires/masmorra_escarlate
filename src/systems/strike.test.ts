import { expect, test } from "vitest";
import { LORD } from "../formulas/boss";
import { createWorld } from "../world/world";
import { strikeSystem } from "./strike";

function setUp(timeLeft: number) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 5 } });
  const strike = { timeLeft, interval: 2 };
  world.add({ lord: { lap: 1 }, position: { x: 0, z: 0 }, strike });
  const advance = (dt: number) => strikeSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, strike, advance };
}

test("does not strike before its time", () => {
  const { world, advance } = setUp(1);
  advance(0.5);
  expect(world.with("slash").size).toBe(0);
});

test("when its time comes, releases a slash at the player and its echo, a moment later, from the same place", () => {
  const { world, strike, advance } = setUp(0.05);
  advance(0.1);
  const slashes = [...world.with("slash", "position")];
  expect(slashes).toHaveLength(2);
  const [now, echoDelay] = [slashes.find((c) => !c.slash.echo), slashes.find((c) => c.slash.echo)];
  expect(now?.slash.timeLeft).toBeCloseTo(LORD.slash.windup);
  expect(echoDelay?.slash.timeLeft).toBeCloseTo(LORD.slash.windup + LORD.echoDelay);
  expect(now?.slash.angle).toBeCloseTo(Math.PI / 2);
  expect(echoDelay?.position).toEqual({ x: 0, z: 0 });
  expect(strike.timeLeft).toBeCloseTo(2 - 0.05);
});

test("a paralyzed Lord does not strike, and the strike timer waits", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const lord = world.add({ strike: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  strikeSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("slash").size).toBe(0);
  expect(lord.strike.timeLeft).toBe(0.05);
});
