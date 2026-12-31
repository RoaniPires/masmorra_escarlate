import { expect, test } from "vitest";
import { CORACAO } from "../calculo/chefe";
import { createWorld } from "../mundo/world";
import { sistemaPerseguirJogador } from "./perseguir-jogador";

function velocidadeDoInimigo(posicao: { x: number; z: number }, player?: { x: number; z: number }) {
  const world = createWorld();
  const velocidade = { x: 9, z: 9 };
  world.add({ position: posicao, velocity: velocidade, chase: 2, radius: 0.4 });
  if (player) world.add({ player: { speed: 6 }, position: player });
  sistemaPerseguirJogador(world);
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
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, velocity: velocidade, chase: 2, radius: 0.4 });
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  sistemaPerseguirJogador(world);
  expect(velocidade.x).toBeGreaterThan(2);
});

function velocidadeDoChefe(distancia: number) {
  const world = createWorld();
  const velocidade = { x: 9, z: 9 };
  world.add({ position: { x: distancia, z: 0 }, velocity: velocidade, chase: 2, radius: 1.5, boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  sistemaPerseguirJogador(world);
  return velocidade;
}

test.each([20, 6, 3])("o chefe vem para cima sem parar (a %d casas)", (distancia) => {
  expect(velocidadeDoChefe(distancia).x).toBeLessThan(0);
});

test("o chefe anda sempre no ritmo dele, por mais que a partida tenha avançado", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ spawner: { timeLeft: 1, interval: 1, spawned: 2000 } });
  world.add({ position: { x: 20, z: 0 }, velocity: velocidade, chase: 1.6, radius: 1.5, boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  sistemaPerseguirJogador(world);
  expect(Math.hypot(velocidade.x, velocidade.z)).toBeCloseTo(1.6);
});

function velocidadeDeQuemGira(x: number, z: number) {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ position: { x, z }, velocity: velocidade, chase: 5, radius: 0.85, orbit: { distance: 7 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  sistemaPerseguirJogador(world);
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
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const inimigo = world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 }, velocity: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  sistemaPerseguirJogador(world);
  expect(inimigo.velocity).toEqual({ x: 0, z: 0 });
});

test("enquanto o Coração da Tormenta bate, os monstros comuns correm mais", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, velocity: velocidade, chase: 2, radius: 0.4 });
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const coracao = world.add({ stormHeart: { remaining: 5, total: 100, lap: 0 } });
  sistemaPerseguirJogador(world);
  expect(velocidade.x).toBeCloseTo(2 * CORACAO.pressa);
  world.remove(coracao);
  sistemaPerseguirJogador(world);
  expect(velocidade.x).toBeCloseTo(2);
});
