import { expect, test } from "vitest";
import { DISTANCIA_DE_LUTA } from "../calculo/chefe";
import { criarMundo } from "../mundo/mundo";
import { sistemaPerseguirJogador } from "./perseguir-jogador";

function velocidadeDoInimigo(posicao: { x: number; z: number }, jogador?: { x: number; z: number }) {
  const mundo = criarMundo();
  const velocidade = { x: 9, z: 9 };
  mundo.add({ posicao, velocidade, persegue: 2, raio: 0.4 });
  if (jogador) mundo.add({ jogador: { rapidez: 6 }, posicao: jogador });
  sistemaPerseguirJogador(mundo);
  return velocidade;
}

test("anda na direção do jogador, na própria rapidez", () => {
  const { x, z } = velocidadeDoInimigo({ x: 0, z: 0 }, { x: 3, z: 4 });
  expect(x).toBeCloseTo(1.2);
  expect(z).toBeCloseTo(1.6);
});

test("para quando encosta", () => {
  expect(velocidadeDoInimigo({ x: 0, z: 0 }, { x: 0.5, z: 0 })).toEqual({ x: 0, z: 0 });
});

test("sem jogador, fica parado", () => {
  expect(velocidadeDoInimigo({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
});

test("todos ficam mais rápidos conforme a partida avança", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ posicao: { x: 0, z: 0 }, velocidade, persegue: 2, raio: 0.4 });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 5, z: 0 } });
  mundo.add({ ninho: { falta: 0, intervalo: 1, chamados: 500 } });
  sistemaPerseguirJogador(mundo);
  expect(velocidade.x).toBeGreaterThan(2);
});

function velocidadeDoChefe(distancia: number) {
  const mundo = criarMundo();
  const velocidade = { x: 9, z: 9 };
  mundo.add({ posicao: { x: distancia, z: 0 }, velocidade, persegue: 2, raio: 1.5, chefe: { total: 10 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  sistemaPerseguirJogador(mundo);
  return velocidade;
}

test("o chefe vem até a distância de luta", () => {
  expect(velocidadeDoChefe(DISTANCIA_DE_LUTA.longe + 5).x).toBeLessThan(0);
});

test("na distância de luta, o chefe para", () => {
  expect(velocidadeDoChefe((DISTANCIA_DE_LUTA.perto + DISTANCIA_DE_LUTA.longe) / 2)).toEqual({ x: 0, z: 0 });
});

test("com o jogador perto demais, o chefe recua", () => {
  expect(velocidadeDoChefe(DISTANCIA_DE_LUTA.perto - 2).x).toBeGreaterThan(0);
});
