import { expect, test } from "vitest";
import { clamp, distanceBetween, isWithin, turnTowards, wrapAngle } from "./geometry";

test("measures the distance between two places", () => {
  expect(distanceBetween({ x: 1, z: 1 }, { x: 4, z: 5 })).toBe(5);
});

test("tells whether two places are within a distance, edge included", () => {
  expect(isWithin({ x: 0, z: 0 }, { x: 3, z: 4 }, 5)).toBe(true);
  expect(isWithin({ x: 0, z: 0 }, { x: 3, z: 4 }, 4.99)).toBe(false);
});

test("nothing is within a negative distance", () => {
  expect(isWithin({ x: 0, z: 0 }, { x: 0.1, z: 0 }, -1)).toBe(false);
});

test("keeps a value between two limits", () => {
  expect([-9, 2, 9].map((value) => clamp(value, -5, 5))).toEqual([-5, 2, 5]);
});

test("brings an angle to the range between -π and π", () => {
  expect(wrapAngle(Math.PI * 1.5)).toBeCloseTo(-Math.PI / 2);
  expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
});

test("turns the shorter way, never more than the limit", () => {
  expect(turnTowards(0, 1, 0.25)).toBeCloseTo(0.25);
  expect(turnTowards(0, 0.1, 0.25)).toBeCloseTo(0.1);
  expect(turnTowards(3, -3, 0.1)).toBeCloseTo(3.1);
});
