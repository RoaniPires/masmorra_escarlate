import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { criarMundo } from "../mundo/mundo";
import { sistemaNascerInimigos } from "./nascer-inimigos";

function preparar(falta: number, jogador = { x: 0, z: 0 }) {
  const mundo = criarMundo();
  const ninho = { falta, intervalo: 1, nascidos: 0 };
  mundo.add({ ninho });
  mundo.add({ jogador: { rapidez: 6 }, posicao: jogador });
  const passar = (dt: number, sorteio = 0.5) =>
    sistemaNascerInimigos(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => sorteio });
  return { ninho, passar, inimigos: mundo.with("persegue", "posicao") };
}

test("antes da hora ninguém nasce", () => {
  const { passar, inimigos } = preparar(1);
  passar(0.5);
  expect(inimigos.size).toBe(0);
});

test("na hora certa nasce um", () => {
  const { passar, inimigos } = preparar(1);
  passar(0.5);
  passar(0.5);
  expect(inimigos.size).toBe(1);
});

test.each([0, 0.3, 0.6, 0.99])("nasce encostado numa parede (sorteio %d)", (sorteio) => {
  const { passar, inimigos } = preparar(0);
  passar(0.1, sorteio);
  const [inimigo] = inimigos;
  const { x, z } = inimigo?.posicao ?? { x: 0, z: 0 };
  expect(Math.max(Math.abs(x), Math.abs(z))).toBe(LIMITE);
});

test("não nasce em cima do jogador", () => {
  // Com sorteio 0 o lugar seria este canto, onde o jogador está.
  const canto = { x: -LIMITE, z: -LIMITE };
  const { passar, inimigos } = preparar(0, canto);
  passar(0.1, 0);
  const [inimigo] = inimigos;
  expect(inimigo?.posicao).toEqual({ x: LIMITE, z: LIMITE });
});

test("nasce cada vez mais rápido, até um mínimo", () => {
  const { ninho, passar } = preparar(0);
  passar(0.1);
  expect(ninho.intervalo).toBeLessThan(1);
  for (let i = 0; i < 500; i++) passar(1);
  expect(ninho.intervalo).toBe(0.15);
});

test("para de nascer com a arena cheia", () => {
  const { passar, inimigos } = preparar(0);
  for (let i = 0; i < 500; i++) passar(1);
  expect(inimigos.size).toBe(120);
});

test("quem nasce depois é mais rápido e mais resistente", () => {
  const { ninho, passar, inimigos } = preparar(0);
  passar(1);
  ninho.nascidos = 500;
  passar(1);
  const [a, b] = [...inimigos].sort((m, n) => m.persegue - n.persegue);
  expect(b?.persegue).toBeGreaterThan(a?.persegue ?? 0);
  expect(b?.vida?.resta).toBeGreaterThan(a?.vida?.resta ?? 0);
});
