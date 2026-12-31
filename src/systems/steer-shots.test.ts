import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { steerShotsSystem } from "./steer-shots";

const frame = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0 });

function setUp() {
  const world = createWorld();
  const enemy = world.add({ chase: 2, radius: 0.4, position: { x: 6, z: 0 } });
  // Leaves sideways, at 90° from the target.
  const shot = world.add({ shot: true, position: { x: 0, z: 0 }, velocity: { x: 0, z: -16 }, homing: { target: enemy, age: 0 } });
  return { world, enemy, shot };
}

function fly(world: ReturnType<typeof createWorld>, shot: { position: { x: number; z: number }; velocity: { x: number; z: number } }, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    steerShotsSystem(world, frame(1 / 60));
    shot.position.x += shot.velocity.x / 60;
    shot.position.z += shot.velocity.z / 60;
  }
}

test("a homing shot turns towards the target without changing speed", () => {
  const { world, shot } = setUp();
  steerShotsSystem(world, frame(0.05));
  expect(shot.velocity.x).toBeGreaterThan(0);
  expect(Math.hypot(shot.velocity.x, shot.velocity.z)).toBeCloseTo(16);
});

test("it curves little by little, not all at once", () => {
  const { world, shot } = setUp();
  steerShotsSystem(world, frame(1 / 60));
  expect(shot.velocity.z).toBeLessThan(-10);
});

test("it reaches the target even when leaving sideways and even with the target moving", () => {
  const { world, enemy, shot } = setUp();
  let smallest = Infinity;
  for (let t = 0; t < 1.5; t += 1 / 60) {
    enemy.position.z += 2 / 60;
    fly(world, shot, 1 / 60);
    smallest = Math.min(smallest, Math.hypot(enemy.position.x - shot.position.x, enemy.position.z - shot.position.z));
  }
  expect(smallest).toBeLessThan(0.5);
});

test("if the target is gone, the shot flies straight on", () => {
  const { world, enemy, shot } = setUp();
  world.remove(enemy);
  steerShotsSystem(world, frame(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
  expect(shot.homing).toBeUndefined();
});

test("if the target stops being one (a splitting jellyfish), the shot flies straight on", () => {
  const { world, enemy, shot } = setUp();
  world.removeComponent(enemy, "chase");
  steerShotsSystem(world, frame(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
});

test("a shot returned by the shovel is no longer homing", () => {
  const { world, shot } = setUp();
  world.addComponent(shot, "reflected", true);
  steerShotsSystem(world, frame(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
});

test("it also follows a target that stands still, like the Storm Heart", () => {
  const { world, enemy, shot } = setUp();
  enemy.chase = 0;
  steerShotsSystem(world, frame(0.05));
  expect(shot.homing).toBeDefined();
  expect(shot.velocity.x).toBeGreaterThan(0);
});
