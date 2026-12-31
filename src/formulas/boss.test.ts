import { expect, test } from "vitest";
import { spitInterval, strikeInterval, isLordTurn } from "./boss";

test("the Lord comes on odd laps, alternating with the Guardian", () => {
  expect([0, 1, 2, 3, 4].map(isLordTurn)).toEqual([false, true, false, true, false]);
});

test("the Lord strikes more often each lap, up to a limit", () => {
  expect(strikeInterval(3)).toBeLessThan(strikeInterval(1));
  expect(strikeInterval(1)).toBeGreaterThan(1.5);
  expect(strikeInterval(40)).toBeGreaterThanOrEqual(1.4);
});

test("even against the strongest player the boss does not attack nonstop: the whirlwind and the echo have to fit", () => {
  expect(spitInterval(0, 0.6)).toBeLessThan(spitInterval(0));
  expect(strikeInterval(1, 0.8)).toBeLessThan(strikeInterval(1));
  expect(spitInterval(9, 0.6)).toBeGreaterThanOrEqual(1.2);
  expect(strikeInterval(9, 0.6)).toBeGreaterThanOrEqual(1.4);
});
