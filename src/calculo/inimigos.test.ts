import { expect, test } from "vitest";
import { FICHAS, resistenciaDe, sortearTipo } from "./inimigos";

test("no começo só vem o comum", () => {
  expect([0, 0.2, 0.5, 0.99].map((s) => sortearTipo(0, s))).toEqual(["comum", "comum", "comum", "comum"]);
});

test("depois aparece o corredor, e só mais tarde o bruto", () => {
  const tipos = (chamados: number) => new Set([0, 0.2, 0.5, 0.99].map((s) => sortearTipo(chamados, s)));
  expect(tipos(20)).toEqual(new Set(["comum", "corredor"]));
  expect(tipos(60)).toEqual(new Set(["comum", "corredor", "bruto"]));
});

test("o corredor é o mais rápido, e o bruto, o mais lento", () => {
  expect(FICHAS.corredor.rapidez).toBeGreaterThan(FICHAS.comum.rapidez);
  expect(FICHAS.bruto.rapidez).toBeLessThan(FICHAS.comum.rapidez);
});

test("o bruto aguenta mais, e o corredor sempre morre com um tiro", () => {
  expect(resistenciaDe("bruto", 0)).toBeGreaterThan(resistenciaDe("comum", 0));
  expect(resistenciaDe("corredor", 1000)).toBe(1);
  expect(resistenciaDe("bruto", 1000)).toBeGreaterThan(resistenciaDe("bruto", 0));
});
