import { expect, test } from "vitest";
import { createRun } from "../entidades/run";
import type { GameWorld } from "../mundo/world";
import type { PlayerInput } from "../mundo/frame";
import { pauseSystem } from "./pause";

const ask = (world: GameWorld, pause: PlayerInput["pause"]) =>
  pauseSystem(world, { dt: 0.016, input: { x: 0, z: 0, pause }, random: () => 0 });
const isPaused = (world: GameWorld) => world.with("paused").size > 0;

test("Esc pauses and, pressed again, resumes", () => {
  const world = createRun();
  ask(world, "toggle");
  expect(isPaused(world)).toBe(true);
  ask(world, "toggle");
  expect(isPaused(world)).toBe(false);
});

test("losing focus pauses, and losing it again does not resume", () => {
  const world = createRun();
  ask(world, "pause");
  ask(world, "pause");
  expect(isPaused(world)).toBe(true);
});

test("tapping the screen resumes but does not pause", () => {
  const world = createRun();
  ask(world, "resume");
  expect(isPaused(world)).toBe(false);
  ask(world, "pause");
  ask(world, "resume");
  expect(isPaused(world)).toBe(false);
});

test("without a request, nothing changes", () => {
  const world = createRun();
  ask(world, "pause");
  ask(world, undefined);
  expect(isPaused(world)).toBe(true);
});
