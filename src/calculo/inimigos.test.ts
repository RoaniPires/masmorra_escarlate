import { expect, test } from "vitest";
import { AGUA_VIVA, ESCARAVELHO, FICHAS, resistenciaDe, SEMEADOR, sortearTipo, tamanhoDaViva } from "./inimigos";

test("no começo só vem o comum", () => {
  expect([0, 0.2, 0.5, 0.99].map((s) => sortearTipo(0, s))).toEqual(["common", "common", "common", "common"]);
});

test("depois aparece o corredor, e só mais tarde o bruto", () => {
  const tipos = (chamados: number) => new Set([0, 0.2, 0.5, 0.99].map((s) => sortearTipo(chamados, s)));
  expect(tipos(20)).toEqual(new Set(["common", "runner"]));
  expect(tipos(60)).toEqual(new Set(["common", "runner", "brute"]));
});

test("o corredor é o mais rápido, e o bruto, o mais lento", () => {
  expect(FICHAS.runner.rapidez).toBeGreaterThan(FICHAS.common.rapidez);
  expect(FICHAS.brute.rapidez).toBeLessThan(FICHAS.common.rapidez);
});

test("o bruto aguenta mais, e o corredor sempre morre com um tiro", () => {
  expect(resistenciaDe("brute", 0)).toBeGreaterThan(resistenciaDe("common", 0));
  expect(resistenciaDe("runner", 1000)).toBe(1);
  expect(resistenciaDe("brute", 1000)).toBeGreaterThan(resistenciaDe("brute", 0));
});

test("antes do primeiro chefe cair, o semeador nunca aparece", () => {
  expect([0, 0.5, 0.95, 0.999].map((s) => sortearTipo(500, s, 0))).not.toContain("sower");
});

test("depois da primeira queda do chefe, aparece o semeador, raro", () => {
  expect(sortearTipo(500, 1 - SEMEADOR.chance / 2, 1)).toBe("sower");
  expect(sortearTipo(500, 0.5, 1)).not.toBe("sower");
});

test("o semeador é rápido e aguenta bem mais que o comum", () => {
  expect(FICHAS.sower.rapidez).toBeGreaterThan(FICHAS.runner.rapidez);
  expect(resistenciaDe("sower", 0)).toBeGreaterThanOrEqual(4 * resistenciaDe("common", 0));
});

test("depois da primeira queda do chefe, aparece a água-viva, rara", () => {
  const sorteio = 1 - SEMEADOR.chance - AGUA_VIVA.chance / 2;
  expect(sortearTipo(500, sorteio, 1)).toBe("jellyfish");
  expect(sortearTipo(500, sorteio, 0)).not.toBe("jellyfish");
  expect(sortearTipo(500, 0.5, 1)).not.toBe("jellyfish");
});

test("cada divisão deixa a água-viva menor e mais rápida", () => {
  expect(tamanhoDaViva(1).escala).toBeLessThan(tamanhoDaViva(0).escala);
  expect(tamanhoDaViva(2).rapidez).toBeGreaterThan(tamanhoDaViva(1).rapidez);
});

test("a água-viva aguenta bem mais que o comum", () => {
  expect(resistenciaDe("jellyfish", 0)).toBeGreaterThanOrEqual(3 * resistenciaDe("common", 0));
});

test("depois da primeira queda do chefe, aparece o escaravelho, raro", () => {
  const sorteio = 1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2;
  expect(sortearTipo(500, sorteio, 1)).toBe("scarab");
  expect(sortearTipo(500, sorteio, 0)).not.toBe("scarab");
});

test("o escaravelho aguenta muito mais que o comum", () => {
  expect(resistenciaDe("scarab", 0)).toBeGreaterThanOrEqual(6 * resistenciaDe("common", 0));
});
