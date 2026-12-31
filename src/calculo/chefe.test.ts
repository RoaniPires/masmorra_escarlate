import { expect, test } from "vitest";
import { intervaloDoCuspe, intervaloDoGolpe, vezDoLorde } from "./chefe";

test("o Lorde vem nas voltas ímpares, revezando com o Guardião", () => {
  expect([0, 1, 2, 3, 4].map(vezDoLorde)).toEqual([false, true, false, true, false]);
});

test("a cada volta o Lorde golpeia mais vezes, até um limite", () => {
  expect(intervaloDoGolpe(3)).toBeLessThan(intervaloDoGolpe(1));
  expect(intervaloDoGolpe(1)).toBeGreaterThan(1.5);
  expect(intervaloDoGolpe(40)).toBeGreaterThanOrEqual(1.4);
});

test("nem contra o jogador mais forte o chefe ataca sem parar: o redemoinho e o eco têm de caber", () => {
  expect(intervaloDoCuspe(0, 0.6)).toBeLessThan(intervaloDoCuspe(0));
  expect(intervaloDoGolpe(1, 0.8)).toBeLessThan(intervaloDoGolpe(1));
  expect(intervaloDoCuspe(9, 0.6)).toBeGreaterThanOrEqual(1.2);
  expect(intervaloDoGolpe(9, 0.6)).toBeGreaterThanOrEqual(1.4);
});
