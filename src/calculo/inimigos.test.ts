import { expect, test } from "vitest";
import { AGUA_VIVA, ESCARAVELHO, FICHAS, resistenciaDe, SEMEADOR, sortearTipo, tamanhoDaViva } from "./inimigos";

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

test("antes do primeiro chefe cair, o semeador nunca aparece", () => {
  expect([0, 0.5, 0.95, 0.999].map((s) => sortearTipo(500, s, 0))).not.toContain("semeador");
});

test("depois da primeira queda do chefe, aparece o semeador, raro", () => {
  expect(sortearTipo(500, 1 - SEMEADOR.chance / 2, 1)).toBe("semeador");
  expect(sortearTipo(500, 0.5, 1)).not.toBe("semeador");
});

test("o semeador é rápido e aguenta bem mais que o comum", () => {
  expect(FICHAS.semeador.rapidez).toBeGreaterThan(FICHAS.corredor.rapidez);
  expect(resistenciaDe("semeador", 0)).toBeGreaterThanOrEqual(4 * resistenciaDe("comum", 0));
});

test("depois da primeira queda do chefe, aparece a água-viva, rara", () => {
  const sorteio = 1 - SEMEADOR.chance - AGUA_VIVA.chance / 2;
  expect(sortearTipo(500, sorteio, 1)).toBe("viva");
  expect(sortearTipo(500, sorteio, 0)).not.toBe("viva");
  expect(sortearTipo(500, 0.5, 1)).not.toBe("viva");
});

test("cada divisão deixa a água-viva menor e mais rápida", () => {
  expect(tamanhoDaViva(1).escala).toBeLessThan(tamanhoDaViva(0).escala);
  expect(tamanhoDaViva(2).rapidez).toBeGreaterThan(tamanhoDaViva(1).rapidez);
});

test("a água-viva aguenta bem mais que o comum", () => {
  expect(resistenciaDe("viva", 0)).toBeGreaterThanOrEqual(3 * resistenciaDe("comum", 0));
});

test("depois da primeira queda do chefe, aparece o escaravelho, raro", () => {
  const sorteio = 1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2;
  expect(sortearTipo(500, sorteio, 1)).toBe("escaravelho");
  expect(sortearTipo(500, sorteio, 0)).not.toBe("escaravelho");
});

test("o escaravelho aguenta muito mais que o comum", () => {
  expect(resistenciaDe("escaravelho", 0)).toBeGreaterThanOrEqual(6 * resistenciaDe("comum", 0));
});
