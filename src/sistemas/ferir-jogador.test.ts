import { expect, test } from "vitest";
import { EMPURRAO } from "../calculo/chefe";
import { ESCARAVELHO } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaFerirJogador } from "./ferir-jogador";

function preparar(distancia: number, resta = 5) {
  const world = createWorld();
  const vida = { remaining: resta, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida });
  world.add({ chase: 2, radius: 0.4, position: { x: distancia, z: 0 } });
  const passar = (dt: number) =>
    sistemaFerirJogador(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { world, health: vida, passar };
}

test("o inimigo que encosta tira um de vida", () => {
  const { health, passar } = preparar(0.9);
  passar(0.1);
  expect(health.remaining).toBe(4);
});

test("o inimigo longe não fere", () => {
  const { health, passar } = preparar(1.5);
  passar(0.1);
  expect(health.remaining).toBe(5);
});

test("depois de um golpe, fica um segundo sem levar outro", () => {
  const { health, passar } = preparar(0.9);
  passar(0.1);
  passar(0.5);
  expect(health.remaining).toBe(4);
  passar(0.5);
  expect(health.remaining).toBe(3);
});

test("cercado por vários, leva um golpe por vez", () => {
  const { world, health, passar } = preparar(0.9);
  world.add({ chase: 2, radius: 0.4, position: { x: -0.9, z: 0 } });
  passar(0.1);
  expect(health.remaining).toBe(4);
});

test("sem vida, o jogador sai do jogo", () => {
  const { world, passar } = preparar(0.9, 1);
  passar(0.1);
  expect(world.with("player").size).toBe(0);
});

test("avisa a dor e o fim", () => {
  const avisos = (resta: number) => {
    const { world, passar } = preparar(0.9, resta);
    passar(0.1);
    return [...world.with("event")].map((e) => e.event.kind);
  };
  expect(avisos(5)).toEqual(["hurt"]);
  expect(avisos(1).sort()).toEqual(["gameOver", "hurt"]);
});

test("a bala do chefe fere e some", () => {
  const { world, health, passar } = preparar(5);
  world.add({ bullet: true, position: { x: 0.4, z: 0 } });
  world.add({ bullet: true, position: { x: 4, z: 0 } });
  passar(0.1);
  expect(health.remaining).toBe(4);
  expect(world.with("bullet").size).toBe(1);
});

function encostarNoChefe(protecao: number) {
  const world = createWorld();
  const vida = { remaining: 5, immunity: protecao };
  const empurrao = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida, knockback: empurrao });
  world.add({ chase: 2, radius: 1.5, position: { x: 1.5, z: 0 }, boss: { total: 10 } });
  sistemaFerirJogador(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return { health: vida, knockback: empurrao, avisos: [...world.with("event")].map((e) => e.event.kind) };
}

test("encostar no chefe joga o jogador para trás e fere", () => {
  const { health, knockback, avisos } = encostarNoChefe(0);
  expect(knockback.x).toBeCloseTo(-EMPURRAO);
  expect(knockback.z).toBeCloseTo(0);
  expect(health.remaining).toBe(4);
  expect(avisos).toContain("knockback");
});

test("mesmo protegido, o chefe empurra, mas não fere", () => {
  const { health, knockback } = encostarNoChefe(0.5);
  expect(knockback.x).toBeCloseTo(-EMPURRAO);
  expect(health.remaining).toBe(5);
});

function pisar(distancia: number) {
  const world = createWorld();
  const vida = { remaining: 5, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida });
  world.add({ puddle: { radius: 1.3, remaining: 2 }, position: { x: distancia, z: 0 } });
  sistemaFerirJogador(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return vida.remaining;
}

test("pisar numa poça fere", () => expect(pisar(1)).toBe(4));
test("fora da poça, nada", () => expect(pisar(2)).toBe(5));

test("encostar na água-viva não fere: o perigo dela é o veneno", () => {
  const world = createWorld();
  const vida = { remaining: 5, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida });
  world.add({ chase: 2, radius: 0.8, position: { x: 0.5, z: 0 }, jellyfish: { size: 0, strength: 9 } });
  sistemaFerirJogador(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(vida.remaining).toBe(5);
});

function encostarNoEscaravelho(comPa: boolean) {
  const world = createWorld();
  const vida = { remaining: 5, immunity: 0 };
  const empurrao = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida, knockback: empurrao });
  const besouro = world.add({ chase: 1.8, radius: 1.1, position: { x: 1.5, z: 0 }, scarab: { heading: 0 } });
  if (comPa) world.addComponent(besouro, "shovel", { remaining: 5, total: 5 });
  sistemaFerirJogador(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return { health: vida, knockback: empurrao };
}

test("o escaravelho com a pá empurra para longe dele, sem ferir", () => {
  const { health, knockback } = encostarNoEscaravelho(true);
  expect(health.remaining).toBe(5);
  expect(knockback.x).toBeCloseTo(-ESCARAVELHO.empurrao);
});

test("sem a pá, o escaravelho fere ao encostar e não empurra", () => {
  const { health, knockback } = encostarNoEscaravelho(false);
  expect(health.remaining).toBe(4);
  expect(knockback.x).toBe(0);
});

test("o monstro paralisado ou congelado não fere ao encostar", () => {
  const { world, health, passar } = preparar(0.9);
  for (const inimigo of [...world.with("chase")]) world.addComponent(inimigo, "paralyzed", { remaining: 1 });
  passar(0.1);
  expect(health.remaining).toBe(5);
});

test("o chefe paralisado continua ferindo quem encosta", () => {
  const { world, health, passar } = preparar(0.9);
  for (const inimigo of [...world.with("chase")]) {
    world.addComponent(inimigo, "boss", { total: 9 });
    world.addComponent(inimigo, "paralyzed", { remaining: 1 });
  }
  passar(0.1);
  expect(health.remaining).toBe(4);
});
