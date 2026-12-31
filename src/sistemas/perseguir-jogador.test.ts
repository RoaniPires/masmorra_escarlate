import { expect, test } from "vitest";
import { CORACAO } from "../calculo/chefe";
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

test.each([20, 6, 3])("o chefe vem para cima sem parar (a %d casas)", (distancia) => {
  expect(velocidadeDoChefe(distancia).x).toBeLessThan(0);
});

test("o chefe anda sempre no ritmo dele, por mais que a partida tenha avançado", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ ninho: { falta: 1, intervalo: 1, chamados: 2000 } });
  mundo.add({ posicao: { x: 20, z: 0 }, velocidade, persegue: 1.6, raio: 1.5, chefe: { total: 10 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  sistemaPerseguirJogador(mundo);
  expect(Math.hypot(velocidade.x, velocidade.z)).toBeCloseTo(1.6);
});

function velocidadeDeQuemGira(x: number, z: number) {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ posicao: { x, z }, velocidade, persegue: 5, raio: 0.85, orbita: { distancia: 7 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  sistemaPerseguirJogador(mundo);
  return velocidade;
}

test("quem gira, longe, se aproxima do jogador", () => {
  expect(velocidadeDeQuemGira(20, 0).x).toBeLessThan(0);
});

test("quem gira, na distância dele, anda de lado em volta do jogador, sem parar", () => {
  const { x, z } = velocidadeDeQuemGira(7, 0);
  expect(Math.hypot(x, z)).toBeCloseTo(5);
  expect(Math.abs(z)).toBeGreaterThan(Math.abs(x) * 2);
});

test("quem gira, perto demais, se afasta", () => {
  expect(velocidadeDeQuemGira(2, 0).x).toBeGreaterThan(0);
});

test("o paralisado não corre atrás do jogador", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  const inimigo = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 }, velocidade: { x: 0, z: 0 }, paralisado: { resta: 0.5 } });
  sistemaPerseguirJogador(mundo);
  expect(inimigo.velocidade).toEqual({ x: 0, z: 0 });
});

test("enquanto o Coração da Tormenta bate, os monstros comuns correm mais", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ posicao: { x: 0, z: 0 }, velocidade, persegue: 2, raio: 0.4 });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 5, z: 0 } });
  const coracao = mundo.add({ coracaoTormenta: { resta: 5, total: 100, volta: 0 } });
  sistemaPerseguirJogador(mundo);
  expect(velocidade.x).toBeCloseTo(2 * CORACAO.pressa);
  mundo.remove(coracao);
  sistemaPerseguirJogador(mundo);
  expect(velocidade.x).toBeCloseTo(2);
});
