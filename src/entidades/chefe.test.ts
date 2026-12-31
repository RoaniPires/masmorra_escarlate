import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { CHEGADA, LORDE } from "../calculo/chefe";
import { criarChefe, criarLorde } from "./chefe";

function chefe(volta: number) {
  const mundo = criarMundo();
  criarChefe(mundo, { x: 0, z: 0 }, volta);
  return mundo.with("chefe", "cuspe").first?.cuspe;
}

test("na primeira volta, o chefe só tem a roda", () => {
  expect(chefe(0)?.ataques).toEqual(["roda"]);
  expect(chefe(0)?.intervalo).toBeCloseTo(2.2);
});

test("a partir da segunda volta, ganha o redemoinho", () => {
  expect(chefe(1)?.ataques).toContain("redemoinho");
});

test("a cada volta ataca mais vezes, até um limite", () => {
  expect(chefe(1)?.intervalo ?? 0).toBeLessThan(chefe(0)?.intervalo ?? 0);
  expect(chefe(2)?.intervalo ?? 0).toBeLessThan(chefe(1)?.intervalo ?? 0);
  expect(chefe(20)?.intervalo).toBeCloseTo(1.2);
});

test("o Lorde chega como chefe, sem cuspir, e golpeia", () => {
  const mundo = criarMundo();
  criarLorde(mundo, { x: 0, z: 0 }, 1);
  const lorde = mundo.with("lorde", "chefe", "vida", "golpe", "chegando", "persegue").first;
  expect(lorde?.chegando.falta).toBe(CHEGADA);
  expect(lorde?.vida.resta).toBe(lorde?.chefe.total);
  expect(lorde?.cuspe).toBeUndefined();
  expect(lorde?.aparencia).toBe("lorde");
  expect(LORDE.eco).toBeGreaterThan(0);
});

test("o Lorde que volta do coração chega com a vida que lhe deram, sem cerimônia", () => {
  const mundo = criarMundo();
  criarLorde(mundo, { x: 0, z: 0 }, 1, 50);
  const lorde = mundo.with("lorde", "vida").first;
  expect(lorde?.vida.resta).toBe(50);
  expect(lorde?.chegando).toBeUndefined();
});

test.each([criarChefe, criarLorde])("o chefe chega com vida e ritmo à altura da arma do jogador", (criar) => {
  const chegar = (tiros: number) => {
    const mundo = criarMundo();
    mundo.add({ jogador: { rapidez: 6 }, arma: { falta: 0, intervalo: 0.33, tiros } });
    criar(mundo, { x: 0, z: 0 }, 0);
    const quem = mundo.with("chefe", "vida").first;
    return { total: quem?.chefe.total ?? 0, resta: quem?.vida.resta, intervalo: (quem?.cuspe ?? quem?.golpe)?.intervalo ?? 0 };
  };
  const fraco = chegar(1);
  const forte = chegar(8);
  expect(forte.total).toBeGreaterThan(3 * fraco.total);
  expect(forte.resta).toBe(forte.total);
  expect(forte.intervalo).toBeLessThan(fraco.intervalo);
});
