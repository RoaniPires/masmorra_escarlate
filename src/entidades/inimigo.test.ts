import { expect, test } from "vitest";
import { ESCARAVELHO, SEMEADOR, resistenciaDe, tamanhoDaViva } from "../calculo/inimigos";
import { resistencia } from "../calculo/dificuldade";
import { criarMundo } from "../mundo/mundo";
import { criarAguaViva, criarInimigo } from "./inimigo";

test("o semeador nasce girando, cuspindo e com corpo sólido", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "semeador", 0);
  const semeador = mundo.with("orbita", "semeia", "solido").first;
  expect(semeador?.orbita.distancia).toBe(SEMEADOR.distancia);
  expect(semeador?.semeia.intervalo).toBe(SEMEADOR.intervalo);
});

test("os outros vêm direto, sem girar nem cuspir", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "comum", 0);
  expect(mundo.with("orbita").size + mundo.with("semeia").size).toBe(0);
});

test("a água-viva nasce grande, lenta e com a força guardada para as filhas", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "viva", 0);
  const viva = mundo.with("aguaViva", "persegue", "vida").first;
  expect(viva?.aguaViva).toEqual({ tamanho: 0, forca: resistenciaDe("viva", 0) });
  expect(viva?.persegue).toBe(tamanhoDaViva(0).rapidez);
  expect(viva?.vida.resta).toBe(resistenciaDe("viva", 0));
});

test("a filha menor é mais rápida, menor e aguenta menos", () => {
  const mundo = criarMundo();
  criarAguaViva(mundo, { x: 0, z: 0 }, 0, 12);
  criarAguaViva(mundo, { x: 5, z: 0 }, 2, 12);
  const [grande, pequena] = [...mundo.with("aguaViva", "persegue", "raio", "vida")];
  expect(pequena?.persegue).toBeGreaterThan(grande?.persegue ?? Infinity);
  expect(pequena?.raio).toBeLessThan(grande?.raio ?? 0);
  expect(pequena?.vida.resta).toBeLessThan(grande?.vida.resta ?? 0);
  expect(pequena?.vida.resta).toBeGreaterThanOrEqual(1);
  expect(pequena?.aparencia).toBe("viva");
});

test("o escaravelho nasce com a pá inteira e virado para algum lado", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "escaravelho", 0);
  const besouro = mundo.with("escaravelho", "pa").first;
  expect(besouro?.pa.resta).toBe(ESCARAVELHO.pa * resistencia(0));
  expect(besouro?.pa.total).toBe(besouro?.pa.resta);
  expect(typeof besouro?.escaravelho.rumo).toBe("number");
});
