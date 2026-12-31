import { expect, test } from "vitest";
import type { Weapon } from "../componentes/components";
import { CORACAO } from "./chefe";
import { danoPorSegundo, forcaDe, INTERVALO_INICIAL, intervaloDaHorda, ritmoDoChefe, vidaDoChefe, vidaDoCoracao } from "./forca";

const inicial: Weapon = { timeLeft: 0, interval: INTERVALO_INICIAL, shots: 1 };
const forte: Weapon = { ...inicial, shots: 4, damage: 3, interval: INTERVALO_INICIAL / 2 };
const monstruosa: Weapon = { ...inicial, shots: 12, damage: 8, interval: INTERVALO_INICIAL / 10 };
const nevasca: Weapon = { ...inicial, pulse: true };

/** Quantos segundos de ataque sem errar o chefe aguenta. */
const duracao = (arma: Weapon, volta = 0) => vidaDoChefe(arma, volta) / danoPorSegundo(arma);

test("a força junta tiros, dano e cadência, e é 1 no começo", () => {
  expect(forcaDe(inicial)).toBeCloseTo(1);
  expect(forcaDe(undefined)).toBeCloseTo(1);
  expect(forcaDe(forte)).toBeCloseTo(24);
});

test("na nevasca, a força é o dano dela, e a cadência e os tiros não contam", () => {
  expect(danoPorSegundo(nevasca)).toBeCloseTo(1.5);
  expect(danoPorSegundo({ ...nevasca, damage: 2, shots: 5, interval: 0.1 })).toBeCloseTo(3);
});

test("quanto mais forte o jogador, mais vida tem o chefe, mas ele ainda cai mais depressa", () => {
  expect(vidaDoChefe(forte, 0)).toBeGreaterThan(5 * vidaDoChefe(inicial, 0));
  expect(duracao(forte)).toBeLessThan(duracao(inicial));
});

test("nem o jogador mais forte derruba o chefe num instante", () => {
  expect(duracao(monstruosa)).toBeGreaterThanOrEqual(19);
});

test("quem está mais fraco que no começo não luta por mais tempo", () => {
  expect(duracao(nevasca)).toBeCloseTo(duracao(inicial), 0);
});

test("a cada volta o chefe dura mais, até um limite", () => {
  expect(duracao(inicial, 1)).toBeGreaterThan(duracao(inicial, 0));
  expect(duracao(inicial, 40)).toBeLessThanOrEqual(2 * duracao(inicial, 0));
});

test.each([inicial, forte, monstruosa, nevasca])("o Coração da Tormenta sempre dá tempo de destruir (%o)", (arma) => {
  const segundos = vidaDoCoracao(arma) / danoPorSegundo(arma);
  expect(segundos).toBeGreaterThan(CORACAO.dura / 4);
  expect(segundos).toBeLessThanOrEqual(CORACAO.dura / 2);
});

test("contra o jogador forte o chefe ataca mais vezes, até um limite; contra o fraco, no ritmo normal", () => {
  expect(ritmoDoChefe(inicial)).toBeCloseTo(1);
  expect(ritmoDoChefe(nevasca)).toBe(1);
  expect(ritmoDoChefe(forte)).toBeLessThan(0.8);
  expect(ritmoDoChefe(monstruosa)).toBeGreaterThanOrEqual(0.6);
});

test("quanto mais forte o jogador, mais monstros traz a horda, até um limite", () => {
  expect(intervaloDaHorda(inicial)).toBeCloseTo(CORACAO.horda.fraco);
  expect(intervaloDaHorda(nevasca)).toBeCloseTo(CORACAO.horda.fraco);
  expect(intervaloDaHorda(forte)).toBeLessThan(CORACAO.horda.fraco);
  expect(intervaloDaHorda(monstruosa)).toBe(CORACAO.horda.forte);
});
