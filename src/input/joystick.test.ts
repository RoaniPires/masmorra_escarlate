import { expect, test } from "vitest";
import { pull } from "./joystick";

test("a short drag already walks at full speed", () => {
  expect(pull({ x: 100, y: 100 }, { x: 110, y: 100 }).direction).toEqual({ x: 1, z: 0 });
});

test("a trembling finger does not walk", () => {
  expect(pull({ x: 100, y: 100 }, { x: 103, y: 100 }).direction).toEqual({ x: 0, z: 0 });
});

test("after dragging far, coming back a little already reverses the direction", () => {
  const { center } = pull({ x: 100, y: 100 }, { x: 300, y: 100 });
  expect(pull(center, { x: 265, y: 100 }).direction).toEqual({ x: -1, z: 0 });
});

test("dragging down walks down", () => {
  expect(pull({ x: 100, y: 100 }, { x: 100, y: 150 }).direction).toEqual({ x: 0, z: 1 });
});
